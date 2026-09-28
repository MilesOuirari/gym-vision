"""Original primitive five-finger model; no third-party robot meshes."""
import xml.etree.ElementTree as ET
from .geometry import FINGERS


def model_xml(side="Right"):
    root = ET.Element("mujoco", model="prototype_five_finger_v1")
    ET.SubElement(root,"compiler", angle="radian", autolimits="true")
    ET.SubElement(root,"option", timestep="0.002", gravity="0 0 0", integrator="implicitfast")
    defaults = ET.SubElement(root,"default")
    ET.SubElement(defaults,"joint", damping="0.04", armature="0.002", limited="true")
    ET.SubElement(defaults,"geom", density="700", contype="0", conaffinity="0", rgba="0.25 0.7 0.8 1")
    ET.SubElement(defaults,"position", kp="8", kv="0.35", forcelimited="true", forcerange="-1.2 1.2")
    world = ET.SubElement(root,"worldbody")
    ET.SubElement(world,"light", pos="0 -1 2", dir="0 1 -2")
    ET.SubElement(world,"geom", type="plane", size="1 1 .01", rgba=".12 .15 .2 1")
    ET.SubElement(world,"body", name="palm_target", mocap="true", pos="0 0 .35", quat=".70710678 .70710678 0 0")
    palm = ET.SubElement(world,"body", name="robot_hand", pos="0 0 .35", quat=".70710678 .70710678 0 0")
    ET.SubElement(palm,"freejoint",name="palm_free")
    ET.SubElement(palm,"geom",type="box",size=".043 .043 .012",mass=".15")
    # Local +X remains little→index for both sides. Mirrored bend direction
    # reflects the palm normal convention; model has 20 independent joints.
    flex_axis = "-1 0 0" if side == "Right" else "1 0 0"
    actuator = ET.SubElement(root,"actuator")
    for n, finger in enumerate(FINGERS):
        x = [.047,.032,.010,-.013,-.033][n]
        y = [-.015,.043,.046,.042,.033][n]
        base = ET.SubElement(palm,"body",name=finger+"_base",pos=f"{x} {y} 0")
        ranges = [(-1.45,.4) if n==0 else (-.5,.5), (0,1.65), (0,1.9), (0,1.7)]
        parent = base
        for k, name in enumerate(("spread","flex","pip","dip")):
            joint = finger+"_"+name
            if k >= 2:
                parent = ET.SubElement(parent,"body",name=joint+"_link",pos=f"0 {[.033,.025][k-2]} 0")
            ET.SubElement(parent,"joint",name=joint,type="hinge",axis="0 0 1" if k==0 else flex_axis,
                          range=f"{ranges[k][0]} {ranges[k][1]}")
            ET.SubElement(actuator,"position",name=joint,joint=joint,ctrlrange=f"{ranges[k][0]} {ranges[k][1]}")
            if k >= 1:
                length = [.033,.025,.020][k-1]
                ET.SubElement(parent,"geom",type="capsule",fromto=f"0 0 0 0 {length} 0",size=".007",
                              rgba=".85 .55 .3 1" if n==0 else ".25 .7 .8 1")
    eq = ET.SubElement(root,"equality")
    ET.SubElement(eq,"weld",body1="palm_target",body2="robot_hand",solref=".035 1")
    return ET.tostring(root,encoding="unicode")
