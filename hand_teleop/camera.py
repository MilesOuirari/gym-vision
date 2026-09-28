import queue
import threading
import time
import numpy as np


class Latest:
    """A single-slot mailbox. Replacements are counted, never queued unboundedly."""
    def __init__(self):
        self.queue = queue.Queue(maxsize=1)
        self.dropped = 0

    def put(self, item):
        try:
            self.queue.put_nowait(item)
        except queue.Full:
            try:
                self.queue.get_nowait()
                self.dropped += 1
            except queue.Empty:
                pass
            self.queue.put_nowait(item)

    def get(self, timeout=0):
        try:
            return self.queue.get(timeout=timeout)
        except queue.Empty:
            return None


class RealSenseCamera:
    def __init__(self, width=1280, height=720, fps=30):
        import pyrealsense2 as rs
        self.rs = rs
        self.pipeline, config = rs.pipeline(), rs.config()
        config.enable_stream(rs.stream.color, width, height, rs.format.rgb8, fps)
        config.enable_stream(rs.stream.depth, width, height, rs.format.z16, fps)
        profile = self.pipeline.start(config)
        self.scale = profile.get_device().first_depth_sensor().get_depth_scale()
        self.align = rs.align(rs.stream.color)
        self.metadata = {"device": profile.get_device().get_info(rs.camera_info.name),
                         "serial": profile.get_device().get_info(rs.camera_info.serial_number),
                         "depth_scale_m": self.scale, "width": width, "height": height, "fps": fps}
        self.latest, self.stop_event = Latest(), threading.Event()
        self.frames, self.hardware_drops, self.error = 0, 0, None
        self.thread = threading.Thread(target=self._run, daemon=True, name="realsense")
        self.thread.start()

    def _run(self):
        previous = None
        try:
            while not self.stop_event.is_set():
                frames = self.pipeline.wait_for_frames(1500)
                received = time.monotonic()
                aligned = self.align.process(frames)
                color, depth = aligned.get_color_frame(), aligned.get_depth_frame()
                if not color or not depth:
                    continue
                number = color.get_frame_number()
                if previous is not None:
                    self.hardware_drops += max(0, number-previous-1)
                previous = number
                intr = depth.profile.as_video_stream_profile().intrinsics
                self.frames += 1
                self.latest.put({"rgb": np.asanyarray(color.get_data()).copy(),
                                 "depth": np.asanyarray(depth.get_data()).copy(),
                                 "intrinsics": intr, "depth_scale": self.scale,
                                 "source_timestamp_ms": color.get_timestamp(),
                                 "depth_timestamp_ms": depth.get_timestamp(),
                                 "timestamp_domain": str(color.get_frame_timestamp_domain()),
                                 "received_monotonic": received, "source_frame": number})
        except Exception as exc:
            self.error = str(exc)

    def close(self):
        self.stop_event.set()
        self.thread.join(timeout=2)
        self.pipeline.stop()


def deproject_landmarks(uv, depth, intrinsics, scale, min_depth=.15, max_depth=1.5):
    import pyrealsense2 as rs
    points = np.full((len(uv), 3), np.nan)
    valid = np.zeros(len(uv), dtype=bool)
    h, w = depth.shape
    for i, (u, v) in enumerate(uv):
        if not np.isfinite([u,v]).all():
            continue
        x, y = int(round(u)), int(round(v))
        if not (2 <= x < w-2 and 2 <= y < h-2):
            continue
        patch = depth[y-2:y+3, x-2:x+3].astype(float)*scale
        z = patch[(patch >= min_depth) & (patch <= max_depth)]
        if len(z) < 8 or np.percentile(z, 80)-np.percentile(z, 20) > .025:
            continue
        points[i] = rs.rs2_deproject_pixel_to_point(intrinsics, [float(u), float(v)], float(np.median(z)))
        valid[i] = True
    return points, valid
