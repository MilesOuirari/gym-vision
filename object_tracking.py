"""Small RGB-D tracker for the colored cubes used in hand-to-hand demos.

This is intentionally separate from the hand landmark estimator.  The cube is
identified by its colour, its depth is taken from the aligned D435i depth
frame, and the resulting camera-frame point is passed to MuJoCo in metres.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np


@dataclass
class CubeObservation:
    color: str
    bbox: tuple[int, int, int, int]
    center_uv: tuple[int, int]
    position_m: np.ndarray
    confidence: float

    def as_dict(self) -> dict[str, Any]:
        return {
            "color": self.color,
            "bbox": self.bbox,
            "center_uv": self.center_uv,
            "position_m": self.position_m.copy(),
            "confidence": float(self.confidence),
            "valid": True,
        }


class CubeTracker:
    """Detect red and blue cubes and smooth their aligned RGB-D positions."""

    def __init__(self, min_area: int = 350, smoothing: float = 0.35):
        self.min_area = int(min_area)
        self.smoothing = float(np.clip(smoothing, 0.05, 1.0))
        self._filtered: dict[str, np.ndarray] = {}
        self._last_seen: dict[str, float] = {}

    @staticmethod
    def _masks(hsv: np.ndarray) -> dict[str, np.ndarray]:
        red = cv2.inRange(hsv, (0, 90, 55), (12, 255, 255))
        red |= cv2.inRange(hsv, (168, 90, 55), (179, 255, 255))
        blue = cv2.inRange(hsv, (92, 70, 45), (135, 255, 255))
        kernel = np.ones((5, 5), np.uint8)
        return {
            "red": cv2.morphologyEx(red, cv2.MORPH_OPEN, kernel),
            "blue": cv2.morphologyEx(blue, cv2.MORPH_OPEN, kernel),
        }

    @staticmethod
    def _depth_point(frame: dict[str, Any], uv: tuple[int, int]) -> np.ndarray | None:
        depth = np.asarray(frame.get("depth"))
        intrinsics = frame.get("intrinsics")
        scale = float(frame.get("depth_scale", 0.001))
        if depth.ndim != 2 or intrinsics is None:
            return None
        x, y = uv
        h, w = depth.shape
        if not (3 <= x < w - 3 and 3 <= y < h - 3):
            return None
        patch = depth[y - 3:y + 4, x - 3:x + 4].astype(float) * scale
        values = patch[(patch >= 0.15) & (patch <= 1.5)]
        if values.size < 8:
            return None
        z = float(np.median(values))
        try:
            import pyrealsense2 as rs
            point = rs.rs2_deproject_pixel_to_point(intrinsics, [float(x), float(y)], z)
        except (ImportError, RuntimeError, TypeError, ValueError):
            fx, fy = float(intrinsics.fx), float(intrinsics.fy)
            ppx, ppy = float(intrinsics.ppx), float(intrinsics.ppy)
            point = [(x - ppx) * z / fx, (y - ppy) * z / fy, z]
        return np.asarray(point, dtype=float)

    def update(self, frame: dict[str, Any], sample: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        rgb = np.asarray(frame.get("rgb"))
        if rgb.ndim != 3 or rgb.shape[2] != 3:
            return []
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        image_h, image_w = rgb.shape[:2]
        # A cube used for hand-to-hand play must be near a detected hand.
        # This rejects the keyboard/monitor, even when their LEDs match the
        # red/blue thresholds.  Existing tracks survive a short occlusion.
        hand_uv = []
        if isinstance(sample, dict):
            hands = sample.get("hands", {})
            if isinstance(hands, dict):
                hands = list(hands.values())
            elif not isinstance(hands, (list, tuple)):
                hands = []
            if not hands and sample.get("landmarks_uv") is not None:
                hands = [sample]
            for hand in hands:
                points = hand.get("landmarks_uv") if isinstance(hand, dict) else None
                if points is not None:
                    points = np.asarray(points, dtype=float).reshape(-1, 2)
                    hand_uv.extend(points[np.isfinite(points).all(axis=1)].tolist())
        hand_uv = np.asarray(hand_uv, dtype=float).reshape(-1, 2) if hand_uv else np.empty((0, 2))
        hand_xyz = []
        if isinstance(sample, dict):
            hands = sample.get("hands", {})
            if isinstance(hands, dict):
                hands = list(hands.values())
            elif not isinstance(hands, (list, tuple)):
                hands = []
            if not hands and sample.get("landmarks_camera_m") is not None:
                hands = [sample]
            for hand in hands:
                points = hand.get("landmarks_camera_m") if isinstance(hand, dict) else None
                if points is not None:
                    points = np.asarray(points, dtype=float).reshape(-1, 3)
                    hand_xyz.extend(points[np.isfinite(points).all(axis=1)].tolist())
        hand_xyz = np.asarray(hand_xyz, dtype=float).reshape(-1, 3) if hand_xyz else np.empty((0, 3))
        now = float(frame.get("received_monotonic", 0.0))
        observations: list[dict[str, Any]] = []
        for color, mask in self._masks(hsv).items():
            contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            candidates = []
            for contour in contours:
                area = float(cv2.contourArea(contour))
                if area < self.min_area:
                    continue
                x, y, width, height = cv2.boundingRect(contour)
                rectangularity = area / max(1.0, float(width * height))
                aspect = width / max(1.0, float(height))
                # Compact rectangles reject keyboard LEDs, long cables, and
                # most skin-colored/scene blobs while tolerating hand occlusion.
                # Cubes project to a compact, near-square blob.  A looser
                # aspect gate accepts the long keyboard rectangles seen in
                # low light, so keep the geometric gate deliberately strict.
                if rectangularity < .50 or not .62 <= aspect <= 1.55:
                    continue
                if width > image_w * .42 or height > image_h * .55:
                    continue
                hull = cv2.convexHull(contour)
                solidity = area / max(1.0, float(cv2.contourArea(hull)))
                if solidity < .78:
                    continue
                candidates.append((area * rectangularity * solidity, contour, area, x, y, width, height))
            if not candidates:
                continue
            # Evaluate candidates in score order, but apply hand association
            # before selecting one.  The old code selected the largest red
            # region first, so a keyboard could hide a smaller cube in a hand.
            selected = None
            for _, contour, area, x, y, width, height in sorted(candidates, reverse=True, key=lambda item: item[0]):
                moments = cv2.moments(contour)
                if moments["m00"] <= 0:
                    continue
                center = (int(round(moments["m10"] / moments["m00"])),
                          int(round(moments["m01"] / moments["m00"])))
                if hand_uv.size:
                    distance = float(np.min(np.linalg.norm(hand_uv - np.asarray(center, dtype=float), axis=1)))
                    if distance > 150.0:
                        continue
                elif sample is not None and (color not in self._filtered or now - self._last_seen.get(color, now) > .45):
                    # In live mode do not bootstrap a new object from an
                    # unassociated background region while no hand is visible.
                    continue
                position = self._depth_point(frame, center)
                if position is None or not np.isfinite(position).all():
                    continue
                if hand_xyz.size and float(np.min(np.linalg.norm(hand_xyz - position, axis=1))) > .20:
                    continue
                selected = (contour, area, x, y, width, height, center, position)
                break
            if selected is None:
                continue
            contour, area, x, y, width, height, center, position = selected
            previous = self._filtered.get(color)
            filtered = position if previous is None else previous + self.smoothing * (position - previous)
            self._filtered[color] = filtered
            self._last_seen[color] = now
            confidence = float(np.clip(area / max(1.0, width * height), 0.0, 1.0))
            observations.append(CubeObservation(color, (x, y, width, height), center,
                                                filtered, confidence).as_dict())
        return observations
