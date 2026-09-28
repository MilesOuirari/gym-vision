import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.g1 import G1Simulation,DEFAULT_G1

pytestmark=pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')


def neutral():
    return {'valid':True,'side':'Right','palm_position_m':np.array([0.,0.,.5]),
            'arm_valid':True,'arm_camera_m':np.array([[0,-.28,.8],[.02,-.12,.63],[0,-.04,.5]]),
            'palm_quaternion_xyzw':[0,0,0,1],'human_joints_rad':np.zeros(20)}


def test_g1_real_model_fixed_base_and_seven_finger_actuators():
    sim=G1Simulation()
    assert sim.model.nq==14 and sim.model.nu==14
    import mujoco
    body_names=[mujoco.mj_id2name(sim.model,mujoco.mjtObj.mjOBJ_BODY,i) for i in range(1,sim.model.nbody)]
    assert all(name.startswith('right_') for name in body_names)
    assert len(sim.names)==14
    assert sum('_hand_' in name for name in sim.names)==7
    before=sim.data.qpos.copy()
    sim.step(.05)
    np.testing.assert_allclose(sim.data.qpos,before,atol=1e-7)


def test_g1_pose_ik_and_unreachable_hold():
    sim=G1Simulation()
    row=neutral()
    sim.calibrate(row)
    row['palm_position_m']+=np.array([.025,-.02,.02])
    row['palm_quaternion_xyzw']=Rotation.from_euler('z',.1).as_quat()
    result=sim.retarget(row)
    assert sim.ik_reachable
    assert sim.ik_position_error<.01
    assert np.max(np.abs(result[:7]-sim.targets[:7]))>.01
    saved=result.copy()
    row['palm_position_m']+=100
    result=sim.retarget(row)
    assert not sim.ik_reachable
    np.testing.assert_allclose(result[:7],saved[:7])


def test_g1_finger_mapping_coupling_and_limits():
    sim=G1Simulation()
    human=np.zeros(20)
    human[[1,2,3,5,6,7,9,10,11]]=1
    q=sim.finger_targets(human)
    assert q[1]<0 and q[2]<0
    assert np.all(q[3:]>0)
    assert np.all(q>=sim.limits[7:,0]) and np.all(q<=sim.limits[7:,1])
    human[12:]=100  # ring/little have no G1 counterparts
    np.testing.assert_allclose(sim.finger_targets(human),q)
    sim.command_joints(np.r_[sim.targets[:7],q])
    for _ in range(60):
        sim.step(.05)
    np.testing.assert_allclose(sim.data.qpos[sim.qadr[7:]],q,atol=.025)


def test_elbow_motion_changes_robot_arm_even_with_same_palm_pose():
    sim=G1Simulation()
    row=neutral()
    sim.calibrate(row)
    first=sim.retarget(row)
    row['arm_camera_m'][1]+=[.03,0,0]
    second=sim.retarget(row)
    assert sim.ik_reachable
    assert np.max(np.abs(second[:7]-first[:7]))>.01


def test_full_arm_is_required_for_teaching():
    sim=G1Simulation()
    row=neutral()
    row['arm_valid']=False
    with pytest.raises(ValueError,match='full shoulder'):
        sim.calibrate(row)
