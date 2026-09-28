import numpy as np
import pytest
import mujoco
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from hand_teleop.sharpa import MODEL_DIR,model_landmarks
from hand_teleop.g1 import G1Simulation,DEFAULT_G1
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.geometry import finger_angles,palm_frame
from hand_teleop.__main__ import parse_args

pytestmark=pytest.mark.skipif(not DEFAULT_G1.exists() or not MODEL_DIR.exists(),reason='Robot assets unavailable')


def test_first_person_view_and_camera_motion_use_identical_optical_axes():
    from hand_teleop.simple_viewer import configure_camera
    sim=BimanualSimulation(robot_hand='sharpa',scale=1)
    camera=mujoco.MjvCamera()
    configure_camera(camera,sim)
    scene=mujoco.MjvScene(sim.model,maxgeom=2000)
    mujoco.mjv_updateScene(sim.model,sim.data,mujoco.MjvOption(),None,camera,
                          mujoco.mjtCatBit.mjCAT_ALL,scene)
    view=scene.camera[0]
    right=np.cross(view.forward,view.up)
    np.testing.assert_allclose(sim.camera_to_base.as_matrix(),
                               np.column_stack((right,-view.up,view.forward)),atol=1e-6)
    for side,arm in sim.arms.items():
        observed=arm.camera_to_base.inv()*arm.home_rot
        row=dict(valid=True,side=side,wrist_position_m=np.array([0.,0,.5]),
                 palm_position_m=np.array([0.,.04,.5]),palm_quaternion_xyzw=observed.as_quat(),
                 human_joints_rad=arm.sharpa_rest_angles)
        arm.calibrate(row)
        # Right/down/toward-camera displacements are within this home pose's
        # reachable workspace; away-camera extension can hit G1 arm limits.
        for direction in np.diag([1.,1.,-1.]):
            row['wrist_position_m']=np.array([0.,0,.5])+.02*direction
            q=arm.retarget(row)
            arm._fk(q)
            moved=arm.kinematic.body(side.lower()+'_wrist_yaw_link').xpos-arm.wrist_home
            np.testing.assert_allclose(arm.camera_to_base.inv().apply(moved),.02*direction,atol=.003)


def test_two_sharpa_hands_compile_and_keep_source_joint_limits():
    sim=BimanualSimulation(robot_hand='sharpa')
    assert sim.model.nq==58 and sim.model.nu==58 and sim.model.neq==0
    assert parse_args(['--robot-hand','sharpa']).backend=='g1'
    for side,arm in sim.arms.items():
        source=mujoco.MjModel.from_xml_path(str(MODEL_DIR/f'{side.lower()}_hand.xml'))
        assert source.nq==22
        np.testing.assert_allclose(arm.limits[7:],source.jnt_range)
        # Mirrored hands use restoring position and dissipative velocity feedback.
        assert np.all(sim.model.actuator_biasprm[arm.aids[7:],1:3]<0)
        q=arm.targets.copy()
        q[7:]=arm.finger_targets(arm.sharpa_rest_angles)
        np.testing.assert_allclose(q[7:],0,atol=1e-8)
    np.testing.assert_allclose(sim.model.actuator_biasprm[sim.arms['Left'].aids[7:]],
                               sim.model.actuator_biasprm[sim.arms['Right'].aids[7:]],rtol=.01,atol=.005)


@pytest.mark.parametrize('side',['Left','Right'])
def test_independent_knuckles_spread_and_thumb_direction_fit(side):
    arm=G1Simulation(side=side,robot_hand='sharpa',tracking_mode='hands')
    h=arm.sharpa_rest_angles.copy()
    for human_index,suffix in [(4,'index_MCP_AA'),(5,'index_MCP_FE'),(6,'index_PIP'),(7,'index_DIP'),(14,'ring_PIP')]:
        changed=h.copy();changed[human_index]+=.2
        values=arm.finger_targets(changed)
        moved=np.flatnonzero(abs(values)>.001)
        assert [arm.names[7+i] for i in moved]==[side.lower()+'_sharpa_'+suffix+'_joint']
    q=arm.targets.copy();q[7:12]=[.7,.15,.6,-.1,.5]
    arm._fk(q)
    points=model_landmarks(arm.model,arm.kinematic,side.lower()+'_sharpa_')
    points=Rotation.from_euler('xyz',[.4,-.7,1.2]).apply(points)*.7+[.1,.2,.3]
    mapped=arm.finger_targets(finger_angles(points),points)
    np.testing.assert_allclose(mapped[:5],q[7:12],atol=.008)


@pytest.mark.parametrize('side',['Left','Right'])
def test_pinch_geometry_and_dynamics(side):
    arm=G1Simulation(side=side,robot_hand='sharpa',tracking_mode='hands')
    prefix=side.lower()+'_sharpa_'
    q=arm.targets.copy();q[12:16]=[.7,0,.7,.4]
    thumb=arm.model.site(prefix+'thumb_fingertip').id
    index=arm.model.site(prefix+'index_fingertip').id
    def error(angles):
        q[7:12]=angles;arm._fk(q)
        return arm.kinematic.site_xpos[thumb]-arm.kinematic.site_xpos[index]
    solution=least_squares(error,[1.1,0,.5,0,.5],bounds=(arm.limits[7:12,0],arm.limits[7:12,1]),max_nfev=150)
    assert np.linalg.norm(error(solution.x))<.008
    points=model_landmarks(arm.model,arm.kinematic,prefix)
    mapped=arm.finger_targets(finger_angles(points),points)
    arm.command_joints(np.r_[arm.targets[:7],mapped])
    for _ in range(100):arm.step(.02)
    assert np.linalg.norm(arm.data.site_xpos[thumb]-arm.data.site_xpos[index])<.018
    assert np.max(np.abs(arm.data.qvel[arm.vadr]))<.05
    arm.command_joints(np.r_[arm.targets[:7],arm.finger_targets(arm.sharpa_rest_angles)])
    for _ in range(100):arm.step(.02)
    np.testing.assert_allclose(arm.data.qpos[arm.qadr[7:]],0,atol=.03)


@pytest.mark.parametrize('side',['Left','Right'])
def test_sharpa_wrist_flip_retains_position_and_stable_arm(side):
    sim=G1Simulation(side=side,robot_hand='sharpa',tracking_mode='hands')
    camera_home=sim.camera_to_base.inv()*sim.home_rot
    sample=dict(valid=True,side=side,wrist_position_m=np.array([0.,0,.5]),palm_position_m=np.array([0.,.04,.5]),
                palm_quaternion_xyzw=camera_home.as_quat(),human_joints_rad=sim.sharpa_rest_angles)
    sim.calibrate(sample)
    initial=sim.targets.copy()
    for angle in np.linspace(-70,70,25):
        sample['palm_quaternion_xyzw']=(camera_home*Rotation.from_euler('y',angle,degrees=True)).as_quat()
        q=sim.retarget(sample)
        assert sim.ik_position_error<.005 and sim.ik_orientation_error<.035
        np.testing.assert_allclose(q[:4],initial[:4],atol=.035)


@pytest.mark.parametrize('side',['Left','Right'])
def test_calibration_preserves_palm_facing_and_camera_axis_rotations(side):
    sim=G1Simulation(side=side,robot_hand='sharpa',tracking_mode='hands')
    camera_home=sim.camera_to_base.inv()*sim.home_rot
    sample=dict(valid=True,side=side,wrist_position_m=[0,0,.5],palm_position_m=[0,.04,.5],
                human_joints_rad=sim.sharpa_rest_angles)
    # The first pose is deliberately mapped to the authored Sharpa neutral
    # frame. This prevents a tilted camera pose from exposing the back of the
    # mesh before the user has moved.
    for angle in (-80,80):
        observed=camera_home*Rotation.from_euler('y',angle,degrees=True)
        sample['palm_quaternion_xyzw']=observed.as_quat()
        sim.calibrate(sample)
        q=sim.retarget(sample)
        sim._fk(q)
        _,actual=palm_frame(model_landmarks(sim.model,sim.kinematic,side.lower()+'_sharpa_'))
        actual_camera=sim.camera_to_base.inv()*actual
        assert (camera_home*actual_camera.inv()).magnitude()<.04
        sim.command_joints(q)
        for _ in range(100):
            sim.step(.02)
        _,settled=palm_frame(model_landmarks(sim.model,sim.data,side.lower()+'_sharpa_'))
        assert (sim.camera_to_base*camera_home*settled.inv()).magnitude()<.05
        # Camera-axis rotations must retain their axis and sign after a
        # non-neutral calibration, including bends as well as palm rolls.
        for axis in ('x','y','z'):
            target=Rotation.from_euler(axis,8,degrees=True)*observed
            sample['palm_quaternion_xyzw']=target.as_quat()
            q=sim.retarget(sample)
            _,actual=sim._fk(q)
            expected=sim.home_rot*observed.inv()*Rotation.from_euler(axis,8,degrees=True)*observed
            assert (expected*actual.inv()).magnitude()<.05


@pytest.mark.parametrize('side',['Left','Right'])
def test_non_neutral_calibration_maps_to_authored_palm_home(side):
    sim=G1Simulation(side=side,robot_hand='sharpa',tracking_mode='hands')
    camera_home=sim.camera_to_base.inv()*sim.home_rot
    observed=Rotation.from_euler('xyz',[.35,-.25,.2])*camera_home
    sample=dict(valid=True,side=side,wrist_position_m=[0,0,.5],palm_position_m=[0,.04,.5],
                palm_quaternion_xyzw=observed.as_quat(),human_joints_rad=sim.sharpa_rest_angles)
    sim.calibrate(sample)
    q=sim.retarget(sample)
    np.testing.assert_allclose(q[:7],sim.home_qpos[sim.qadr[:7]],atol=.04)
