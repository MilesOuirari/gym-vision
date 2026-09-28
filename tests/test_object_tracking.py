import numpy as np
from hand_teleop.object_tracking import CubeTracker

class Intrinsics:
    fx=500.0
    fy=500.0
    ppx=320.0
    ppy=240.0

def frame_for(color):
    rgb=np.zeros((480,640,3),dtype=np.uint8)
    rgb[200:280,280:360]=color
    depth=np.full((480,640),500,dtype=np.uint16)
    return {"rgb":rgb,"depth":depth,"intrinsics":Intrinsics(),"depth_scale":.001}

def test_red_cube_depth():
    result=CubeTracker(min_area=100).update(frame_for([255,0,0]))
    assert len(result)==1
    assert result[0]["color"]=="red"
    np.testing.assert_allclose(result[0]["position_m"],[0.,0.,.5],atol=.002)

def test_blue_cube():
    result=CubeTracker(min_area=100).update(frame_for([0,0,255]))
    assert [item["color"] for item in result]==["blue"]

def test_long_blob_rejected():
    frame=frame_for([0,0,0])
    frame["rgb"][230:250,80:560]=[255,0,0]
    assert CubeTracker(min_area=100).update(frame)==[]


def test_live_background_is_ignored_without_hand():
    frame=frame_for([0,0,255])
    frame["rgb"][20:180,20:220]=[0,0,255]
    assert CubeTracker(min_area=100).update(frame,{"hands":{}})==[]

def test_live_hand_association_prefers_near_cube():
    frame=frame_for([0,0,0])
    # A larger red scene rectangle and a smaller cube near the hand.
    frame["rgb"][:150,430:610]=[255,0,0]
    frame["rgb"][250:330,270:350]=[255,0,0]
    frame["depth"][:150,430:610]=800
    frame["depth"][250:330,270:350]=400
    points=np.array([[300.,290.]]*21)
    xyz=np.array([[0.,0.,.4]]*21)
    sample={"hands":{"Left":{"landmarks_uv":points,"landmarks_camera_m":xyz}}}
    result=CubeTracker(min_area=100).update(frame,sample)
    assert len(result)==1
    assert result[0]["bbox"][:2]==(270,250)
    np.testing.assert_allclose(result[0]["position_m"][2],.4,atol=.02)
