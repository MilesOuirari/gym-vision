import sys
import numpy as np
import pytest
from hand_teleop.__main__ import parse_args
from hand_teleop.g1 import G1Simulation,DEFAULT_G1
from hand_teleop.runtime import Runtime
from hand_teleop.geometry import JOINT_NAMES

pytestmark=pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')


@pytest.mark.parametrize('side',['Right','Left'])
def test_five_fingers_attached_to_dynamic_g1_arm(side):
    s=G1Simulation(side=side,robot_hand='five')
    assert s.model.nq==27 and s.model.nu==27
    assert len(s.names[7:])==20
    assert s.names[7:]==[f'{side.lower()}_hand_{n}_joint' for n in JOINT_NAMES]
    # Arm stays mounted and all five fingers are actuator-driven to independent targets.
    human=np.array([-.7,.3,.4,.2, .2,.4,.5,.6, -.1,.6,.7,.5, .1,.7,.8,.4, -.2,.8,.9,.3])
    original=s.targets.copy()
    s.command_joints(np.r_[original[:7],s.finger_targets(human)])
    for _ in range(80):
        s.step(.05)
    np.testing.assert_allclose(s.data.qpos[s.qadr[7:]],human,atol=.025)
    np.testing.assert_allclose(s.data.qpos[s.qadr[:7]],original[:7],atol=.01)
    assert np.isfinite(s.data.qpos).all()


def test_ring_and_little_move_independently():
    s=G1Simulation(robot_hand='five')
    first=np.zeros(20)
    changed=first.copy()
    changed[13]=.8
    changed[17]=1.1
    difference=s.finger_targets(changed)-s.finger_targets(first)
    assert np.flatnonzero(difference).tolist()==[13,17]


def test_default_launch_mirrors_without_loading_ros_and_holds_on_loss():
    args=parse_args(['--synthetic','--headless'])
    assert args.no_ros and args.follow and args.auto_calibrate and args.robot_hand=='brainco' and args.hand=='Both'
    rt=Runtime(args)
    try:
        rt.tick()
        assert rt.ros is None and 'hand_teleop.ros_bridge' not in sys.modules
        assert rt.sim.neutral is not None and rt.sim.desired is not None
        assert len(rt.sim.targets)==56
        rt.worker.error='injected tracking loss'
        rt.tick()
        assert rt.sim.desired is None and not rt.sample['valid']
        assert not parse_args(['--backend','g1','--ros','--hand','Right']).no_ros
        assert not parse_args(['--hold']).follow
    finally:
        rt.close()
