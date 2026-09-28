from types import SimpleNamespace
import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.hand_detection import HandIdentity
from hand_teleop.g1 import G1Simulation,DEFAULT_G1


def detections(xs,labels):
    return SimpleNamespace(hand_landmarks=[[SimpleNamespace(x=x,y=.6)] for x in xs],
                           handedness=[[SimpleNamespace(category_name=label,score=.95)] for label in labels])


def test_flip_handedness_changes_do_not_swap_or_discard_two_tracks():
    tracker=HandIdentity()
    assert tracker.assign(detections([.25,.75],['Left','Right']),0)=={'Left':[0],'Right':[1]}
    # Detector ordering changes and both labels become Right during a flip.
    assert tracker.assign(detections([.72,.28],['Right','Right']),.03)=={'Left':[1],'Right':[0]}
    assert tracker.assign(detections([.7],['Left']),.06)=={'Left':[],'Right':[0]}


def test_overlap_is_not_assigned_an_invented_identity():
    tracker=HandIdentity()
    tracker.assign(detections([.25,.75],['Left','Right']),0)
    assert tracker.assign(detections([.49,.51],['Right','Right']),.03)=={'Left':[],'Right':[]}
    assert tracker.assign(detections([.5],['Right']),.06)=={'Left':[],'Right':[]}
    assert tracker.assign(detections([.28,.72],['Right','Right']),1)=={'Left':[0],'Right':[1]}


def test_incorrect_first_label_does_not_seed_swapped_hands():
    tracker=HandIdentity()
    assert tracker.assign(detections([.25],['Right']),0)=={'Left':[0],'Right':[]}
    assert tracker.assign(detections([.75,.25],['Right','Right']),.03)=={'Left':[1],'Right':[0]}


def test_reacquires_both_hands_after_they_return_far_from_old_tracks():
    tracker=HandIdentity()
    tracker.assign(detections([.30,.70],['Left','Right']),0)
    # The old tracks are still inside the short identity window, but both hands
    # have re-entered at new positions. They must not be rejected as jumps.
    assert tracker.assign(detections([.02,.98],['Right','Left']),.2)=={'Left':[0],'Right':[1]}


def test_reacquires_missing_hand_while_the_other_track_remains_visible():
    tracker=HandIdentity()
    tracker.assign(detections([.22,.78],['Left','Right']),0)
    # Left returns on the right half while the old Right track is still active.
    assert tracker.assign(detections([.45],['Left']),.2)=={'Left':[0],'Right':[]}


def test_reacquires_one_hand_when_both_old_tracks_are_temporarily_active():
    tracker=HandIdentity()
    tracker.assign(detections([.22,.78],['Left','Right']),0)
    # No spatial continuity remains, so the returned detector label selects the
    # side instead of leaving both robot arms frozen.
    assert tracker.assign(detections([.48],['Right']),.2)=={'Left':[],'Right':[0]}


def test_pose_wrists_override_screen_order_for_anatomical_side_assignment():
    tracker=HandIdentity()
    # The detections arrive in right-then-left image order, while the pose
    # landmarker identifies the anatomical wrists independently of handedness.
    result=detections([.80,.20],['Right','Right'])
    assert tracker.assign(result,0,pose_wrist_uv=np.array([[.20,.6],[.80,.6]]))=={
        'Left':[1],'Right':[0]}


def row(side,rotation):
    return dict(valid=True,side=side,palm_position_m=np.array([0,.04,.5]),
                wrist_position_m=np.array([0,0,.5]),palm_quaternion_xyzw=rotation.as_quat(),
                human_joints_rad=np.zeros(20))


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_palm_flip_uses_wrist_roll_and_returns_without_arm_drift(side):
    sim=G1Simulation(side=side,robot_hand='inspire',tracking_mode='hands')
    neutral=Rotation.from_euler('xyz',[.4,-.7,.2])
    sample=row(side,neutral)
    sim.calibrate(sample)
    initial=sim.targets.copy()
    for angle in np.r_[np.linspace(0,100,30),np.linspace(100,-100,60),np.linspace(-100,0,30)]:
        sample['palm_quaternion_xyzw']=(neutral*Rotation.from_euler('y',angle,degrees=True)).as_quat()
        commands=sim.retarget(sample)
        assert sim.ik_reachable
        np.testing.assert_allclose(commands[:4],initial[:4],atol=np.deg2rad(.1))
        assert abs(commands[4]-np.deg2rad(angle))<np.deg2rad(.2)
    np.testing.assert_allclose(commands[:7],initial[:7],atol=.002)
    sample['palm_quaternion_xyzw']=(neutral*Rotation.from_euler('y',90,degrees=True)).as_quat()
    sim.accept(sample)
    for _ in range(33):
        sim.step(.02)
    assert abs(sim.data.qpos[sim.qadr[4]]-np.pi/2)<.06
    np.testing.assert_allclose(sim.data.qpos[sim.qadr[:4]],initial[:4],atol=.02)


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')
def test_depth_loss_keeps_fresh_orientation_and_lost_detection_holds():
    sim=G1Simulation(robot_hand='inspire',tracking_mode='hands')
    sample=row('Right',Rotation.identity())
    sim.calibrate(sample)
    sim.accept(sample)
    lost=dict(valid=False,fingers_valid=True,orientation_valid=True,side='Right',
              palm_quaternion_xyzw=Rotation.from_euler('y',60,degrees=True).as_quat(),human_joints_rad=np.zeros(20))
    sim.accept(lost)
    assert sim.desired[4]>1.
    np.testing.assert_allclose(sim.last_wrist_measurement,sample['wrist_position_m'])
    sim.accept(dict(valid=False,fingers_valid=False,side='Right'))
    assert sim.desired is None


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')
def test_rotation_limit_keeps_a_bounded_response_and_translation_still_moves():
    sim=G1Simulation(robot_hand='inspire',tracking_mode='hands')
    sample=row('Right',Rotation.identity())
    sim.calibrate(sample)
    for angle in np.linspace(0,180,40):
        sample['palm_quaternion_xyzw']=Rotation.from_euler('y',angle,degrees=True).as_quat()
        sim.accept(sample)
    assert sim.rotation_limited and sim.desired[4]>1.9
    previous=sim.desired.copy()
    sample['wrist_position_m']+=np.array([.025,0,0])
    sim.accept(sample)
    assert np.linalg.norm(sim.desired[:4]-previous[:4])>.01
    assert np.all(sim.desired>=sim.limits[:,0]) and np.all(sim.desired<=sim.limits[:,1])
