from types import SimpleNamespace
import time
import numpy as np
import pytest
from hand_teleop.geometry import (FINGERS,PALM,PoseFilter,JointFilter,finger_angles,
                                 synthetic_landmarks,palm_frame,depth_supported_palm,depth_finger_angles)
from hand_teleop.tracking import HandEstimator,combine_hands
from hand_teleop.g1 import G1Simulation,DEFAULT_G1
from hand_teleop.runtime import Runtime
from hand_teleop.__main__ import parse_args


def hand_geometry(curl=0.):
    points=synthetic_landmarks(0)
    _,rotation=palm_frame(points)
    for name,ids in FINGERS.items():
        for k,length in enumerate((.032,.024,.019)):
            angle=curl*(1+k*.55)
            points[ids[k+1]]=points[ids[k]]+rotation.apply([0,length*np.cos(angle),-length*np.sin(angle)])
    return points


def test_deep_curl_is_not_mapped_back_toward_open():
    before=finger_angles(hand_geometry(np.deg2rad(60)))
    closed=finger_angles(hand_geometry(np.deg2rad(110)))
    np.testing.assert_allclose(closed[[5,9,13,17]],np.deg2rad(110),atol=1e-6)
    assert np.all(closed[[5,9,13,17]]>before[[5,9,13,17]])


def test_depth_changes_metric_position_and_partial_anchors_are_supported():
    points=hand_geometry(.8)
    origin,_=depth_supported_palm(points,points+[0,0,.5],np.ones(21,bool))[:2]
    metric=points+[.02,0,.65]
    valid=np.ones(21,bool)
    valid[[0,17]]=False
    metric[~valid]=np.nan
    p,r,source,translation=depth_supported_palm(points,metric,valid)
    np.testing.assert_allclose(p-origin,[.02,0,.15],atol=1e-6)
    assert source=='depth_anchored_model_orientation'
    valid[5]=False
    with pytest.raises(ValueError,match='three'):
        depth_supported_palm(points,metric,valid)


def test_depth_fingers_reject_occluded_surface_geometry():
    points=hand_geometry(1.1)
    translation=np.array([0,0,.5])
    metric=points+translation
    estimated,used=depth_finger_angles(points,metric,np.ones(21,bool),translation)
    assert used.all()
    np.testing.assert_allclose(estimated,finger_angles(points),atol=1e-6)
    metric[6:9]=metric[5]  # Depth sees the same fist surface, not hidden phalanges.
    estimated,used=depth_finger_angles(points,metric,np.ones(21,bool),translation)
    assert not used[1]
    np.testing.assert_allclose(estimated[4:8],finger_angles(points)[4:8])


def test_tracker_keeps_finger_curl_when_palm_depth_is_missing(monkeypatch):
    points=hand_geometry(1.1)
    estimator=object.__new__(HandEstimator)
    estimator.side='Right'
    estimator.last_ms=-1
    estimator.require_arm=False
    estimator.pose_detector=None
    estimator.filter=PoseFilter(0)
    estimator.joint_filter=JointFilter(0)
    landmarks=[SimpleNamespace(x=x,y=y,z=z) for x,y,z in points]
    result=SimpleNamespace(handedness=[[SimpleNamespace(category_name='Right',score=.99)]],
                           hand_landmarks=[landmarks],hand_world_landmarks=[landmarks])
    metric=points+[0,0,.5]
    valid=np.ones(21,bool)
    valid[PALM]=False
    metric[~valid]=np.nan
    monkeypatch.setattr('hand_teleop.tracking.deproject_landmarks',lambda *args:(metric,valid))
    now=time.monotonic()
    intr=SimpleNamespace(fx=600,fy=600,ppx=320,ppy=240,width=640,height=480,model='none',coeffs=[])
    frame=dict(rgb=np.zeros((480,640,3),np.uint8),depth=np.zeros((480,640),np.uint16),
               intrinsics=intr,depth_scale=.001,source_timestamp_ms=10,depth_timestamp_ms=10,
               timestamp_domain='test',received_monotonic=now,source_frame=1)
    sample=estimator.process(frame,result)
    assert sample['fingers_valid'] and not sample['palm_valid'] and not sample['valid']
    assert 'palm_position_m' not in sample
    np.testing.assert_allclose(sample['human_joints_rad'],finger_angles(points))
    frame['depth_timestamp_ms']=100
    assert not estimator.process(frame,result)['fingers_valid']

    # Restore synchronization. A freshly measured wrist alone can translate a
    # closed/edge-on hand; missing MCP depths remain missing in the output.
    frame['depth_timestamp_ms']=frame['source_timestamp_ms']=110
    valid[0]=True
    metric[0]=points[0]+[.03,0,.35]
    translated=estimator.process(frame,result)
    assert translated['valid'] and translated['fingers_valid']
    assert translated['palm_pose_source']=='wrist_depth_anchored_model'
    np.testing.assert_allclose(translated['wrist_position_m'],metric[0])
    assert np.isnan(translated['landmarks_camera_m'][5]).all()


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed robot assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_fist_closes_all_inspire_fingers_with_arm_held(side):
    sim=G1Simulation(side=side,robot_hand='inspire',tracking_mode='hands')
    held=sim.targets[:7].copy()
    row=dict(valid=False,fingers_valid=True,side=side,human_joints_rad=finger_angles(hand_geometry(1.55)))
    sim.accept(row)
    assert sim.desired is not None
    for _ in range(55):
        sim.step(.05)
    np.testing.assert_allclose(sim.targets[:7],held)
    for finger in ('index','middle','ring','little'):
        assert sim.data.joint(side.lower()+'_'+finger+'_1_joint').qpos[0]>1.2
        assert sim.data.joint(side.lower()+'_'+finger+'_2_joint').qpos[0]>1.2
    assert sim.data.joint(side.lower()+'_thumb_2_joint').qpos[0]>.4
    # Opening still works without changing the held arm.
    row['human_joints_rad']=finger_angles(hand_geometry(0))
    sim.accept(row)
    for _ in range(55):
        sim.step(.05)
    for finger in ('index','middle','ring','little'):
        assert abs(sim.data.joint(side.lower()+'_'+finger+'_1_joint').qpos[0])<.025


def test_runtime_allows_fingers_only_but_stale_camera_holds_everything():
    rt=Runtime(parse_args(['--synthetic','--headless']))
    try:
        rt.tick()
        arm_targets={side:arm.targets[:7].copy() for side,arm in rt.sim.arms.items()}
        now=time.monotonic()
        hands={side:dict(valid=False,palm_valid=False,fingers_valid=True,arm_valid=False,side=side,
                        human_joints_rad=finger_angles(hand_geometry(1.1)),source_timestamp_ms=50,
                        received_monotonic=now,processed_monotonic=now,input_kind='synthetic')
               for side in ('Left','Right')}
        rt.worker.get=lambda:(combine_hands(hands),None)
        rt.tick()
        for side,arm in rt.sim.arms.items():
            assert arm.desired is not None
            np.testing.assert_allclose(arm.desired[:7],arm_targets[side])
        rt.worker.get=lambda:None
        rt.sample['received_monotonic']-=1
        rt.tick()
        assert not rt.sample['fingers_valid'] and rt.sim.desired is None
    finally:
        rt.close()
