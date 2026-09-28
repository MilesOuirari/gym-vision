"""Create an editable, human-proportioned arm and five-finger hand in FreeCAD.

Run with FreeCAD's Python interpreter from the workspace root::

    freecadcmd hand_teleop/cad_arm_hand.py

The script deliberately keeps the geometry and joint frames simple.  Every
link is a separate Part feature and carries the joint axis as a property so
the same frames can later be copied into the MuJoCo XML.  The generated
``cad_output`` directory contains an FCStd source file plus STEP/STL exports.
"""

from __future__ import annotations

from pathlib import Path

import FreeCAD as App
import Part


# Dimensions are millimetres and are intentionally close to a medium adult
# arm.  They are parameters rather than hard-coded mesh edits so they can be
# changed after measuring the user's arm.
UPPER_ARM = 300.0
FOREARM = 260.0
PALM_LENGTH = 105.0
PALM_WIDTH = 86.0
PALM_DEPTH = 30.0
FINGER_LENGTHS = (42.0, 28.0, 22.0)
FINGER_RADII = (10.0, 8.5, 7.0)


def capsule(length: float, radius: float, origin: App.Vector, axis: App.Vector) -> Part.Shape:
    """Return a cylinder with spherical ends, aligned to ``axis``."""

    direction = axis.normalize()
    body = Part.makeCylinder(radius, length, origin, direction)
    return body.fuse(Part.makeSphere(radius, origin)).fuse(
        Part.makeSphere(radius, origin + direction * length)
    )


def feature(doc: App.Document, name: str, shape: Part.Shape, axis: str, parent: str) -> App.DocumentObject:
    """Add a named solid and expose metadata needed by the retargeter."""

    obj = doc.addObject("PartDesign::Feature", name)
    obj.Label = name.replace("_", " ").title()
    obj.Shape = shape
    obj.addProperty("App::PropertyString", "JointAxis", "Kinematics")
    obj.JointAxis = axis
    obj.addProperty("App::PropertyString", "ParentLink", "Kinematics")
    obj.ParentLink = parent
    obj.addProperty("App::PropertyString", "CoordinateConvention", "Kinematics")
    obj.CoordinateConvention = "x right, y forward, z along the arm"
    return obj


def make_finger(doc: App.Document, side: str, finger: str, base: App.Vector, direction: App.Vector) -> None:
    """Create three revolute phalanges with explicit local flexion axes."""

    # Fingers are built from proximal to distal so each object is independently
    # replaceable by a MuJoCo mesh without changing the hand layout.
    current = base
    for index, (length, radius) in enumerate(zip(FINGER_LENGTHS, FINGER_RADII), 1):
        name = f"{side}_{finger}_{index}"
        shape = capsule(length, radius, current, direction)
        feature(doc, name, shape, "x", f"{side}_{finger}_{index - 1 if index > 1 else 'MCP'}")
        current = current + direction.normalize() * length


def make_arm(doc: App.Document, side: str, center_x: float) -> None:
    """Create one arm with shoulder, elbow, wrist, palm, and five fingers."""

    z0 = 0.0
    upper_start = App.Vector(center_x, 0.0, z0)
    elbow = upper_start + App.Vector(0.0, 0.0, UPPER_ARM)
    wrist = elbow + App.Vector(0.0, 0.0, FOREARM)

    feature(doc, f"{side}_shoulder", Part.makeSphere(42.0, upper_start), "x,y,z", "world")
    feature(doc, f"{side}_upper_arm", capsule(UPPER_ARM, 34.0, upper_start, App.Vector(0, 0, 1)), "y", f"{side}_shoulder")
    feature(doc, f"{side}_elbow", Part.makeSphere(36.0, elbow), "y", f"{side}_upper_arm")
    feature(doc, f"{side}_forearm", capsule(FOREARM, 29.0, elbow, App.Vector(0, 0, 1)), "z", f"{side}_elbow")
    feature(doc, f"{side}_wrist", Part.makeCylinder(27.0, 28.0, wrist, App.Vector(0, 0, 1)), "x,y,z", f"{side}_forearm")

    palm_origin = wrist + App.Vector(-PALM_WIDTH / 2, -PALM_DEPTH / 2, 28.0)
    palm = Part.makeBox(PALM_WIDTH, PALM_DEPTH, PALM_LENGTH, palm_origin)
    feature(doc, f"{side}_palm", palm, "x,y,z", f"{side}_wrist")

    # Thumb is angled away from the palm; the other four fingers fan gently.
    thumb_base = wrist + App.Vector((-PALM_WIDTH / 2 if side == "left" else PALM_WIDTH / 2), 0.0, 62.0)
    thumb_dir = App.Vector((-0.65 if side == "left" else 0.65), 0.0, 0.76)
    make_finger(doc, side, "thumb", thumb_base, thumb_dir)

    finger_x = (-PALM_WIDTH / 2 + 16.0) if side == "left" else (PALM_WIDTH / 2 - 16.0)
    for index, name in enumerate(("index", "middle", "ring", "little")):
        spread = (index - 1.5) * 0.10
        direction = App.Vector(spread if side == "left" else -spread, 0.0, 0.995)
        base = wrist + App.Vector(finger_x + index * (PALM_WIDTH - 32.0) / 3.0, 0.0, 118.0)
        make_finger(doc, side, name, base, direction)


def main() -> None:
    root = Path(__file__).resolve().parent
    output = root / "cad_output"
    output.mkdir(exist_ok=True)

    doc = App.newDocument("HumanArmHand")
    make_arm(doc, "left", -170.0)
    make_arm(doc, "right", 170.0)
    doc.recompute()

    # Keep source and interchange formats together for inspection and for the
    # later MuJoCo mesh conversion step.
    doc.saveAs(str(output / "human_arm_hand.FCStd"))
    solids = [obj for obj in doc.Objects if hasattr(obj, "Shape") and not obj.Shape.isNull()]
    Part.export(solids, str(output / "human_arm_hand.step"))
    Part.export(solids, str(output / "human_arm_hand.stl"))
    print(f"Wrote {output / 'human_arm_hand.FCStd'}")
    print(f"Wrote {output / 'human_arm_hand.step'}")
    print(f"Wrote {output / 'human_arm_hand.stl'}")


if __name__ == "__main__":
    main()
