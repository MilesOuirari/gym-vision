from types import SimpleNamespace
import numpy as np
import pyrealsense2 as rs
from hand_teleop.tracking import HandEstimator


def test_elbow_depth_survives_missing_shoulder_and_rejects_other_hand():
    estimator=HandEstimator.__new__(HandEstimator)
    estimator.side='Right';estimator.tau=.06;estimator.arm_previous=None
    intr=rs.intrinsics();intr.width=640;intr.height=480
    intr.fx=intr.fy=600;intr.ppx=320;intr.ppy=240;intr.model=rs.distortion.none
    frame=dict(rgb=np.zeros((480,640,3),np.uint8),depth=np.full((480,640),700,np.uint16),
               intrinsics=intr,depth_scale=.001,source_timestamp_ms=1000)
    pose=[SimpleNamespace(x=-1,y=-1,visibility=0,presence=0) for _ in range(33)]
    pose[14]=SimpleNamespace(x=.5,y=320/480,visibility=.95,presence=.95)
    pose[16]=SimpleNamespace(x=.5,y=100/480,visibility=.95,presence=.95)
    result=SimpleNamespace(pose_landmarks=[pose])
    sample=dict(valid=True,landmarks_uv=np.tile([320,100],(21,1)),wrist_position_m=np.array([0,-140/600*.7,.7]))
    estimator.process_arm(frame,sample,1000,result)
    assert sample['elbow_valid'] and sample['forearm_valid']
    assert not sample['arm_valid'] and not sample['shoulder_valid']
    np.testing.assert_allclose(sample['elbow_position_m'],[0,80/600*.7,.7],atol=1e-6)
    sample['landmarks_uv'][:,0]=520
    estimator.process_arm(frame,sample,1033,result)
    assert not sample['elbow_valid']
    sample['landmarks_uv'][:,0]=320
    frame['depth'][317:324,317:324]=0
    estimator.process_arm(frame,sample,1066,result)
    assert not sample['elbow_valid'] and not sample['forearm_valid']
    # A confident pose landmark on distant background must not release a
    # shoulder even though depth at that image location is locally coherent.
    frame['depth'][:]=700
    pose[12]=SimpleNamespace(x=500/640,y=30/480,visibility=.95,presence=.95)
    frame['depth'][27:34,497:504]=1400
    estimator.process_arm(frame,sample,1099,result)
    assert sample['elbow_valid'] and not sample['shoulder_valid']
