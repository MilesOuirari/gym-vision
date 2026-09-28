import numpy as np
import pyrealsense2 as rs
from hand_teleop.camera import deproject_landmarks, Latest


def intrinsics():
    i = rs.intrinsics()
    i.width,i.height,i.fx,i.fy,i.ppx,i.ppy = 640,480,600,600,320,240
    i.model = rs.distortion.none
    return i


def test_metric_deprojection_and_holes():
    uv = np.tile([380,240],(21,1))
    depth = np.full((480,640),500,np.uint16)
    p,v = deproject_landmarks(uv,depth,intrinsics(),.001)
    assert v.all()
    np.testing.assert_allclose(p[0],[.05,0,.5],atol=1e-7)
    depth[238:243,378:383] = 0
    p,v = deproject_landmarks(uv,depth,intrinsics(),.001)
    assert not v.any() and np.isnan(p).all()


def test_depth_discontinuity_and_off_image_rejected():
    uv = np.tile([320,240],(21,1))
    depth = np.full((480,640),500,np.uint16)
    depth[:,320:] = 900
    p,v = deproject_landmarks(uv,depth,intrinsics(),.001)
    assert not v.any()
    uv[:] = [-5,0]
    assert not deproject_landmarks(uv,depth,intrinsics(),.001)[1].any()


def test_mailbox_always_prioritizes_fresh_frame():
    box = Latest()
    for i in range(100):
        box.put(i)
    assert box.get() == 99
    assert box.dropped == 99
    assert box.get() is None
