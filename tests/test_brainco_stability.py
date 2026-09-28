"""Noisy observations and motion, not just perfectly stationary IK fixtures."""
from types import SimpleNamespace
import time
import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.geometry import (StableVectorFilter,StablePoseFilter,HandShapeFilter,
                                  PoseFilter,JointFilter,finger_angles,palm_frame)
from hand_teleop.tracking import HandEstimator
from hand_teleop.brainco import BrainCoSimulation,SOURCE,landmarks


@pytest.mark.parametrize('fps',[15,30,60])
def test_stable_filters_reject_noise_but_follow_large_and_slow_motion(fps):
    rng=np.random.default_rng(21)
    f=StableVectorFilter(.06)
    raw=rng.normal(0,.002,(fps*3,3))
    filtered=np.array([f.update(i/fps,p)[0] for i,p in enumerate(raw)])
    assert np.std(filtered[fps:])<.4*np.std(raw[fps:])
    # A 10 cm move must reach 95% within 100 ms, without prediction.
    goal=np.array([.1,0,0])
    for i in range(1,int(np.ceil(fps*.1))+1):
        value,_=f.update(3+i/fps,goal)
    assert np.linalg.norm(value-goal)<.005
    assert value[0]<=.1
    # Slow deliberate movement must cross the deadband, rather than lock forever.
    f.reset();f.update(0,np.zeros(3))
    for i in range(1,fps*2+1):
        goal=np.array([.01*i/fps,0,0]);value,_=f.update(i/fps,goal)
    assert .016<value[0]<=.02


def test_shape_filter_does_not_add_wrist_rotation_lag_or_couple_fingers():
    from hand_teleop.geometry import synthetic_landmarks
    points=synthetic_landmarks(0)
    f=HandShapeFilter(.06)
    first=f.update(0,points)
    rotation=Rotation.from_euler('xyz',[.7,-.8,1.3])
    second=f.update(1/30,rotation.apply(points)+[.2,.1,.6])
    np.testing.assert_allclose(second,rotation.apply(first)+[.2,.1,.6],atol=1e-10)
    moved=points.copy();moved[6:9]+=[0,.004,-.008]
    f.reset();f.update(0,points);actual=f.update(1/30,moved)
    np.testing.assert_allclose(actual[9:],points[9:],atol=1e-10)


@pytest.mark.skipif(not SOURCE.exists(),reason='BrainCo assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_noisy_camera_observations_are_stable_through_tracking_and_dynamics(monkeypatch,side):
    arm=BrainCoSimulation(side)
    known=arm.targets.copy();known[7:]=np.clip(.5,arm.limits[7:,0],arm.limits[7:,1])
    arm._fk(known)
    points=landmarks(arm.model,arm.kinematic,arm.prefix).copy()
    points=arm.camera_to_base.inv().apply(points-points[0])
    estimator=object.__new__(HandEstimator)
    estimator.side=side;estimator.last_ms=-1;estimator.require_arm=False;estimator.pose_detector=None
    estimator.filter=PoseFilter(.06);estimator.joint_filter=JointFilter(.06)
    estimator.wrist_filter=StableVectorFilter(.06);estimator.orientation_filter=StablePoseFilter(.06)
    intr=SimpleNamespace(fx=600,fy=600,ppx=320,ppy=240,width=640,height=480,model='none',coeffs=[])
    frame=dict(rgb=np.zeros((480,640,3),np.uint8),depth=np.zeros((480,640),np.uint16),
               intrinsics=intr,depth_scale=.001,timestamp_domain='test')
    rng=np.random.default_rng(34);commands=[];positions=[]
    for i in range(180):
        model=Rotation.from_rotvec(rng.normal(0,.035,3)).apply(points)+rng.normal(0,.0007,points.shape)
        wrist=np.array([0,0,.5])+rng.normal(0,.002,3)
        metric=model-model[0]+wrist
        monkeypatch.setattr('hand_teleop.tracking.deproject_landmarks',lambda *args:(metric,np.ones(21,bool)))
        world=[SimpleNamespace(x=x,y=y,z=z) for x,y,z in model]
        image=[SimpleNamespace(x=.5+x,y=.5+y,z=z) for x,y,z in model]
        result=SimpleNamespace(handedness=[[SimpleNamespace(category_name=side,score=.99)]],
                               hand_landmarks=[image],hand_world_landmarks=[world])
        frame.update(source_timestamp_ms=i*1000/30,depth_timestamp_ms=i*1000/30,
                     received_monotonic=time.monotonic(),source_frame=i)
        row=estimator.process(frame,result)
        assert row['valid'] and row['fingers_valid']
        np.testing.assert_array_equal(row['landmarks_model_m'],model)  # raw evidence retained
        assert 'landmarks_control_m' in row
        if i==0:arm.calibrate(row)
        arm.accept(row);arm.step(1/30)
        commands.append(arm.desired.copy());positions.append(arm.data.qpos[arm.qadr].copy())
    q=np.array(commands)[30:];actual=np.array(positions)[30:]
    assert np.max(np.std(actual[:,:7],axis=0))<np.deg2rad(1.2)
    assert np.max(np.std(actual[:,7:],axis=0))<np.deg2rad(2.)
    assert np.max(abs(np.diff(q[:,7:],axis=0)))<np.deg2rad(9.)


@pytest.mark.skipif(not SOURCE.exists(),reason='BrainCo assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_close_position_is_kept_when_palm_rotation_hits_a_limit(side):
    arm=BrainCoSimulation(side)
    neutral=arm.camera_to_base.inv()*arm.home_rot
    row=dict(valid=True,fingers_valid=True,side=side,palm_position_m=np.array([0,0,.5]),
             wrist_position_m=np.array([0,0,.5]),palm_quaternion_xyzw=neutral.as_quat(),human_joints_rad=arm.rest_angles)
    arm.calibrate(row)
    target=arm.wrist_home.copy();target[1]=np.sign(target[1])*.055
    row.update(wrist_position_m=arm.camera_to_base.inv().apply(target-arm.tracking_origin),
               palm_quaternion_xyzw=(Rotation.from_euler('y',60 if side=='Right' else -60,degrees=True)*neutral).as_quat())
    commands=[]
    for _ in range(60):
        arm.accept(row);arm.step(1/30);commands.append(arm.desired.copy())
    assert arm.position_priority_active and arm.rotation_limited
    assert arm.ik_position_error<.004
    for _ in range(60):arm.step(.02)
    np.testing.assert_allclose(arm.data.xpos[arm.wrist_body],target,atol=.004)
    # Persistent orientation incompatibility cannot alternate arm configurations.
    assert np.max(abs(np.diff(np.array(commands)[-15:,:7],axis=0)))<.002


@pytest.mark.skipif(not SOURCE.exists(),reason='BrainCo assets unavailable')
def test_filtered_fist_still_closes_and_reopens_promptly():
    arm=BrainCoSimulation()
    shape=HandShapeFilter(.06)
    home=arm.targets.copy()
    arm._fk(home);opened=landmarks(arm.model,arm.kinematic,arm.prefix).copy()
    closed_q=home.copy();closed_q[7:]=np.clip(.9,arm.limits[7:,0],arm.limits[7:,1])
    arm._fk(closed_q);closed=landmarks(arm.model,arm.kinematic,arm.prefix).copy()
    row=dict(valid=False,fingers_valid=True,side='Right',human_joints_rad=finger_angles(opened),
             landmarks_model_m=opened,landmarks_control_m=shape.update(0,opened))
    arm.accept(row)
    for phase,points in enumerate((closed,opened)):
        for i in range(1,16):
            row.update(human_joints_rad=finger_angles(points),landmarks_model_m=points,
                       landmarks_control_m=shape.update((phase*15+i)/30,points))
            arm.accept(row);arm.step(1/30)
        expected=closed_q[7:] if phase==0 else home[7:]
        assert np.max(abs(arm.data.qpos[arm.qadr[7:]]-expected))<.1
    np.testing.assert_allclose(arm.targets[:7],home[:7],atol=1e-10)


def test_brief_missing_hand_preserves_filter_history():
    from hand_teleop.geometry import synthetic_landmarks
    estimator=object.__new__(HandEstimator)
    estimator.side='Right';estimator.last_ms=-1;estimator.require_arm=False;estimator.pose_detector=None
    estimator.filter=PoseFilter(.06);estimator.joint_filter=JointFilter(.06)
    estimator.wrist_filter=StableVectorFilter(.06);estimator.orientation_filter=StablePoseFilter(.06)
    estimator.shape_filter=HandShapeFilter(.06)
    estimator.wrist_filter.update(0,np.array([0,0,.5]))
    estimator.orientation_filter.update(0,np.zeros(3),Rotation.identity(),np.zeros(1))
    estimator.shape_filter.update(0,synthetic_landmarks(0))
    frame=dict(source_timestamp_ms=1000/30,depth_timestamp_ms=1000/30,timestamp_domain='test',
               received_monotonic=time.monotonic(),source_frame=1)
    result=SimpleNamespace(hand_landmarks=[],handedness=[],hand_world_landmarks=[])
    row=estimator.process(frame,result)
    assert not row['fingers_valid'] and not row['orientation_valid']
    assert estimator.wrist_filter.previous is not None
    assert estimator.orientation_filter.previous is not None
    assert estimator.shape_filter.directions.previous is not None
    # Brief jitter on return remains smoothed; a long gap initializes afresh.
    value,_=estimator.wrist_filter.update(2/30,np.array([.004,0,.5]))
    assert value[0]<.002
    value,_=estimator.wrist_filter.update(1,np.array([.1,0,.5]))
    np.testing.assert_allclose(value,[.1,0,.5])
