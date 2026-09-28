from types import SimpleNamespace
import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.geometry import synthetic_landmarks
from hand_teleop.hand_detection import HandIdentity, same_detection
from hand_teleop.g1 import G1Simulation, DEFAULT_G1


def detected_hand(x,side):
    points=synthetic_landmarks(0)[:,:2]
    points=(points-points[0])*2
    points[:,0]*=1 if side=='Left' else -1
    points+=[x,.6]
    return [SimpleNamespace(x=p[0],y=p[1],z=0) for p in points]


def test_clap_keeps_distinct_hands_even_when_wrists_meet():
    identity=HandIdentity()
    for frame,gap in enumerate(np.r_[np.linspace(.5,0,31),np.linspace(0,.5,31)]):
        left,right=detected_hand(.5-gap/2,'Left'),detected_hand(.5+gap/2,'Right')
        assert not same_detection(left,right)
        # Same labels, reversed detector ordering, and finally coincident wrists.
        result=SimpleNamespace(hand_landmarks=[right,left],
                               handedness=[[SimpleNamespace(category_name='Right')]]*2)
        assert identity.assign(result,frame/30)=={'Left':[1],'Right':[0]}


def test_duplicate_skeleton_does_not_become_a_second_hand():
    hand=detected_hand(.5,'Left')
    assert same_detection(hand,hand)
    result=SimpleNamespace(hand_landmarks=[hand,hand],
                           handedness=[[SimpleNamespace(category_name='Left')]]*2)
    assert HandIdentity().assign(result,0)=={'Left':[],'Right':[]}


def sample(side='Right'):
    return dict(valid=True,fingers_valid=True,side=side,palm_position_m=np.array([0.,.04,.5]),
                wrist_position_m=np.array([0.,0.,.5]),palm_quaternion_xyzw=[0,0,0,1],
                human_joints_rad=np.zeros(20))


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_near_camera_motion_saturates_without_freezing(side):
    sim=G1Simulation(side=side,scale=1,robot_hand='inspire',tracking_mode='hands')
    row=sample(side); sim.calibrate(row)
    initial=sim.targets.copy()
    row['wrist_position_m'][2]=.25
    sim.accept(row)
    assert sim.clipped
    assert np.linalg.norm(sim.desired[:4]-initial[:4])>.1
    before=sim.desired.copy()
    row['wrist_position_m'][0]=.03
    sim.accept(row)
    assert np.linalg.norm(sim.desired[:4]-before[:4])>.02
    assert np.isfinite(sim.desired).all()
    assert np.all(sim.desired>=sim.limits[:,0]) and np.all(sim.desired<=sim.limits[:,1])
    for _ in range(10):sim.accept(row)
    settled=sim.desired.copy()
    for _ in range(10):sim.accept(row)
    np.testing.assert_allclose(sim.desired,settled,atol=.002)
    row['wrist_position_m']=np.array([0.,0.,.5])
    for _ in range(5):sim.accept(row)
    assert sim.ik_reachable
    np.testing.assert_allclose(sim.desired[:7],initial[:7],atol=.01)


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_responsive_wrist_and_fist_move_and_settle_without_oscillation(side):
    sim=G1Simulation(side=side,robot_hand='inspire',tracking_mode='hands')
    row=sample(side); sim.calibrate(row)
    row['palm_quaternion_xyzw']=Rotation.from_euler('y',60,degrees=True).as_quat()
    row['human_joints_rad']=np.tile([0,1.5,.8,.5],5)
    sim.accept(row)
    for _ in range(15):sim.step(.02)
    assert abs(sim.data.qpos[sim.qadr[4]]-np.pi/3)<np.deg2rad(5)
    for _ in range(10):sim.step(.02)
    for finger in ('index','middle','ring','little'):
        assert sim.data.joint(f'{side.lower()}_{finger}_1_joint').qpos[0]>1.3
    for _ in range(50):sim.step(.02)
    np.testing.assert_allclose(sim.data.qpos[sim.qadr],sim.desired,atol=.025)
    assert np.max(np.abs(sim.data.qvel[sim.vadr]))<.05
    for dependent,source,multiplier,offset in sim.hand_mimic:
        assert abs(sim.data.joint(dependent).qpos[0]-offset-multiplier*sim.data.joint(source).qpos[0])<.005
    row['human_joints_rad']=np.zeros(20)
    row['palm_quaternion_xyzw']=[0,0,0,1]
    sim.accept(row)
    for _ in range(30):sim.step(.02)
    for finger in ('index','middle','ring','little'):
        assert abs(sim.data.joint(f'{side.lower()}_{finger}_1_joint').qpos[0])<.025


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed assets unavailable')
def test_source_profile_retains_source_finger_speed():
    sim=G1Simulation(robot_hand='inspire',motion_profile='source')
    np.testing.assert_array_equal(sim.command_speeds[7:],np.ones(6))
    np.testing.assert_array_equal(sim.command_speeds,sim.source_command_speeds)


def test_unassigned_hand_stays_visible_as_uncertain_camera_lines():
    from hand_teleop.camera_overlay import annotated_camera, RED
    frame={'rgb':np.zeros((720,1280,3),np.uint8)}
    uv=np.array([[100+i*20,180] for i in range(21)])
    image=annotated_camera(frame,dict(valid=False,hands={},unassigned_hand_landmarks_uv=[uv]))
    np.testing.assert_array_equal(image[180,260],RED)
    assert not frame['rgb'].any()
