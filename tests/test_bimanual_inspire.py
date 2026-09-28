import copy
import xml.etree.ElementTree as ET
import numpy as np
import pytest
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.g1 import G1Simulation,DEFAULT_G1
from hand_teleop.tracking import combine_hands
from hand_teleop.recording import Recorder,Replay

pytestmark=pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')


def sample(side):
    return dict(valid=True,palm_valid=True,arm_valid=False,side=side,
                palm_position_m=np.array([-.18 if side=='Left' else .18,0.,.5]),
                palm_quaternion_xyzw=np.array([0.,0.,0.,1.]),human_joints_rad=np.zeros(20),
                source_timestamp_ms=0.,received_monotonic=0.,processed_monotonic=0.,input_kind='synthetic')


@pytest.mark.parametrize('side',['Left','Right'])
def test_inspire_source_limits_and_dynamic_finger_couplings(side):
    sim=G1Simulation(side=side,robot_hand='inspire',tracking_mode='hands')
    urdf=ET.parse(sim.hand_source_path).getroot()
    joints={j.get('name'):j for j in urdf.findall('joint')}
    assert sim.model.nq==19 and sim.model.nu==13 and sim.model.neq==6
    for name in sim.names[7:]:
        limit=joints[name].find('limit')
        np.testing.assert_allclose(sim.model.joint(name).range,[float(limit.get('lower')),float(limit.get('upper'))])
    human=np.tile([0.,.3,.2,.1],5)
    target=sim.finger_targets(human)
    initial=sim.targets.copy()
    sim.command_joints(np.r_[initial[:7],target])
    for _ in range(100):
        sim.step(.05)
    np.testing.assert_allclose(sim.data.qpos[sim.qadr[7:]],target,atol=.025)
    np.testing.assert_allclose(sim.data.qpos[sim.qadr[:7]],initial[:7],atol=.01)
    for dependent,source,multiplier,offset in sim.hand_mimic:
        assert abs(sim.data.joint(dependent).qpos[0]-(multiplier*sim.data.joint(source).qpos[0]+offset))<.005
    changed=human.copy()
    changed[13]+=.3
    difference=sim.finger_targets(changed)-target
    assert [sim.names[7+i] for i in np.flatnonzero(difference)]==[side.lower()+'_ring_1_joint']


def test_two_arms_track_independently_without_visible_shoulders():
    sim=BimanualSimulation()
    hands={side:sample(side) for side in ('Left','Right')}
    sim.accept(combine_hands(hands))
    initial={side:arm.targets.copy() for side,arm in sim.arms.items()}
    hands['Left']['valid']=False
    hands['Right']['palm_position_m']+=np.array([.02,-.01,.02])
    hands['Right']['human_joints_rad'][17]=.7
    sim.accept(combine_hands(hands))
    assert sim.arms['Left'].desired is None
    assert sim.arms['Right'].ik_reachable
    assert np.max(np.abs(sim.arms['Right'].desired[:7]-initial['Right'][:7]))>.01
    for _ in range(50):
        sim.step(.02)
    np.testing.assert_allclose(sim.arms['Left'].targets,initial['Left'])
    assert np.max(np.abs(sim.arms['Right'].targets-initial['Right']))>.05
    assert np.isfinite(sim.data.qpos).all()
    with pytest.raises(ValueError,match='Both hands'):
        sim.retarget(combine_hands(hands))
    sim.hold()
    held=sim.targets.copy()
    sim.step(.05)
    np.testing.assert_array_equal(sim.targets,held)


def test_two_arm_recording_roundtrip_includes_separate_poses(tmp_path):
    sim=BimanualSimulation()
    recorder=Recorder(tmp_path/'session',{'robot_joint_names':sim.names})
    recorder.write(sim.state())
    recorder.close()
    replay=Replay(tmp_path/'session')
    row=replay.advance(1.)
    assert set(row['robot_arms'])=={'Left','Right'}
    sim.replay_target(row)
    np.testing.assert_allclose(np.r_[sim.arms['Left'].desired,sim.arms['Right'].desired],sim.targets)
