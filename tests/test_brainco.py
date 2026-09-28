import mujoco
import numpy as np
import pytest
from scipy.spatial.transform import Rotation,Slerp
from hand_teleop.brainco import BrainCoSimulation,SOURCE,landmarks
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.geometry import finger_angles,palm_frame

pytestmark=pytest.mark.skipif(not SOURCE.exists(),reason='BrainCo assets unavailable')


@pytest.fixture(scope='module')
def sim():
    return BimanualSimulation(robot_hand='brainco',scale=1)


def observation(arm,position=None,rotation=None):
    wrist=arm.wrist_home if position is None else position
    origin=arm.tracking_origin if arm.tracking_origin is not None else np.zeros(3)
    camera_wrist=arm.camera_to_base.inv().apply(wrist-origin)
    return dict(valid=True,fingers_valid=True,side=arm.side,wrist_position_m=camera_wrist,
                palm_position_m=camera_wrist+[0,.04,0],
                palm_quaternion_xyzw=(arm.camera_to_base.inv()*(rotation or arm.home_rot)).as_quat(),
                human_joints_rad=arm.rest_angles)


def observed_pose(arm,q,shoulder=True,elbow=True):
    arm._fk(q)
    origin=arm.tracking_origin if arm.tracking_origin is not None else np.zeros(3)
    positions=arm.kinematic.xpos[[arm.shoulder_body,arm.elbow_body,arm.wrist_body]]
    camera=arm.camera_to_base.inv().apply(positions-origin)
    rotation=Rotation.from_matrix(arm.kinematic.site_xmat[arm.palm_site].reshape(3,3))
    points=landmarks(arm.model,arm.kinematic,arm.prefix)
    return dict(valid=True,fingers_valid=True,side=arm.side,wrist_position_m=camera[2],
                palm_position_m=camera[2]+[0,.04,0],palm_quaternion_xyzw=(arm.camera_to_base.inv()*rotation).as_quat(),
                human_joints_rad=finger_angles(points),landmarks_model_m=points,
                shoulder_valid=shoulder,elbow_valid=elbow,arm_valid=shoulder and elbow,
                elbow_position_m=camera[1],arm_camera_m=camera)


def test_source_ranges_force_limits_and_default_view(sim):
    from hand_teleop.__main__ import parse_args
    from hand_teleop.simple_viewer import configure_camera
    assert parse_args([]).backend=='brainco' and sim.model.nq==sim.model.nu==56
    source=mujoco.MjModel.from_xml_path(str(SOURCE))
    for name in sim.names:
        np.testing.assert_allclose(sim.model.joint(name).range,source.joint(name).range)
        np.testing.assert_allclose(sim.model.jnt_actfrcrange[sim.model.joint(name).id],source.jnt_actfrcrange[source.joint(name).id])
    camera=mujoco.MjvCamera();configure_camera(camera,sim)
    scene=mujoco.MjvScene(sim.model,maxgeom=2000)
    mujoco.mjv_updateScene(sim.model,sim.data,mujoco.MjvOption(),None,camera,mujoco.mjtCatBit.mjCAT_ALL,scene)
    eye=scene.camera[0];right=np.cross(eye.forward,eye.up)
    np.testing.assert_allclose(sim.camera_to_base.as_matrix(),np.column_stack((right,-eye.up,eye.forward)),atol=1e-6)
    assert (sim.arms['Left'].home-eye.pos)@right<0<(sim.arms['Right'].home-eye.pos)@right


@pytest.mark.parametrize('side',['Left','Right'])
def test_independent_finger_fit_closes_and_reopens_with_dynamics(sim,side):
    sim.reset();arm=sim.arms[side]
    known=arm.targets.copy()
    known[7:]=np.clip(.9,arm.limits[7:,0],arm.limits[7:,1])
    # Different finger bends catch swapped/coupled command coordinates.
    known[12:16]=[.1,.6,1.1,.7]
    known[16:20]=[-.1,.8,.5,.9]
    arm._fk(known)
    points=landmarks(arm.model,arm.kinematic,arm.prefix)
    transformed=Rotation.from_euler('xyz',[.6,-.4,.8]).apply(points)*.8+[.3,.1,.2]
    mapped=arm.finger_targets(finger_angles(transformed),transformed)
    np.testing.assert_allclose(mapped,known[7:],atol=.055)
    arm.command_joints(np.r_[known[:7],mapped])
    for _ in range(80):sim.step(.02)
    np.testing.assert_allclose(arm.data.qpos[arm.qadr[7:]],known[7:],atol=.06)
    arm._fk(arm.home_qpos[arm.qadr]);points=landmarks(arm.model,arm.kinematic,arm.prefix)
    arm.command_joints(np.r_[known[:7],arm.finger_targets(finger_angles(points),points)])
    for _ in range(80):sim.step(.02)
    assert max(abs(arm.data.qpos[arm.qadr[7:]]))<.065


@pytest.mark.parametrize('side',['Left','Right'])
@pytest.mark.parametrize('arm_visible',[False,True])
def test_close_hands_wrist_orientation_and_settled_pose(sim,side,arm_visible):
    sim.reset();arm=sim.arms[side]
    arm.tracking_origin=None
    arm.calibrate(observation(arm))
    home=arm.targets.copy();clap_q=home.copy()
    clap_q[:7]=[-.52973,-.1745,.21002,1.08273,-1.51325,.03716,.30861]
    for t in np.linspace(0,1,30):
        row=observed_pose(arm,home*(1-t)+clap_q*t,shoulder=arm_visible,elbow=arm_visible)
        target=arm.kinematic.xpos[arm.wrist_body].copy()
        clap=Rotation.from_matrix(arm.kinematic.site_xmat[arm.palm_site].reshape(3,3))
        q=arm.retarget(row)
        assert arm.ik_position_error<.007 and arm.ik_orientation_error<.025
        arm.command_joints(q)
        sim.step(.02)
    for _ in range(80):sim.step(.02)
    np.testing.assert_allclose(arm.data.xpos[arm.wrist_body],target,atol=.007)
    actual=Rotation.from_matrix(arm.data.site_xmat[arm.palm_site].reshape(3,3))
    assert (clap*actual.inv()).magnitude()<.03


@pytest.mark.parametrize('side',['Left','Right'])
def test_live_palm_only_reacquisition_moves_wrist_position(sim,side):
    sim.reset();arm=sim.arms[side]
    arm.calibrate(observation(arm))
    target_position=arm.wrist_home+np.array([.06,.03,.04])
    row=observation(arm,target_position)
    row.update(input_kind='live_realsense',arm_valid=False,elbow_valid=False,
               shoulder_valid=False)
    command=arm.retarget(row)
    assert arm.state()['elbow_tracking_source']=='inferred_from_wrist'
    assert not arm.state()['arm_translation_held']
    assert arm.ik_position_error<.02
    assert np.linalg.norm(command[:4]-arm.home_qpos[arm.qadr[:7]][:4])>.02


def test_shared_camera_origin_preserves_separation_and_depth_loss_holds_translation(sim):
    sim.reset()
    hands={side:observation(arm) for side,arm in sim.arms.items()}
    for side,x in [('Left',-.12),('Right',.12)]:
        hands[side]['wrist_position_m']=np.array([x,0,.5])
    sim.calibrate(dict(hands=hands))
    left,right=sim.arms.values()
    np.testing.assert_allclose(left.tracking_origin,right.tracking_origin)
    p=[arm.tracking_origin+arm.camera_to_base.apply(hands[side]['wrist_position_m']) for side,arm in sim.arms.items()]
    assert np.linalg.norm(p[0]-p[1])==pytest.approx(.24)
    for side,arm in sim.arms.items():
        arm.accept(hands[side]);held=arm.last_wrist_measurement.copy()
        target=arm.tracking_origin+arm.scale*arm.camera_to_base.apply(held)
        arm.accept({**hands[side],'valid':False,'fingers_valid':True,'orientation_valid':True,
                    'wrist_position_m':held+[.2,0,.1]})
        np.testing.assert_array_equal(arm.last_wrist_measurement,held)
        arm._fk(arm.desired)
        np.testing.assert_allclose(arm.kinematic.xpos[arm.wrist_body],target,atol=.005)
        assert arm.state()['arm_translation_held']
        arm.accept(hands[side])
        assert not arm.state()['arm_translation_held']
    sim.accept(dict(valid=False,fingers_valid=False))
    assert sim.desired is None


def test_invalid_finger_packet_holds_without_mutating_targets(sim):
    sim.reset();arm=sim.arms['Left'];row=observation(arm)
    arm.calibrate(row)
    before=arm.targets.copy();row['human_joints_rad']=np.full(20,np.nan)
    arm.accept(row)
    assert arm.desired is None
    np.testing.assert_array_equal(arm.targets,before)


@pytest.mark.parametrize('side',['Left','Right'])
def test_palm_flip_uses_forearm_without_losing_wrist_position(sim,side):
    sim.reset();arm=sim.arms[side];arm.calibrate(observation(arm))
    home=arm.targets.copy()
    for angle in np.linspace(-70,70,25):
        known=home.copy();known[4]+=np.deg2rad(angle)
        row=observed_pose(arm,known,shoulder=False,elbow=False)
        # Recalibration must not erase the observed palm/back direction.
        if abs(angle)==70:arm.calibrate(row)
        command=arm.retarget(row)
        assert arm.ik_position_error<.003
        assert arm.ik_orientation_error<.02


@pytest.mark.parametrize('side',['Left','Right'])
def test_elbow_guidance_can_appear_and_disappear_without_blocking_hand(sim,side):
    sim.reset();arm=sim.arms[side];home=arm.targets.copy()
    arm.calibrate(observed_pose(arm,home))
    previous=home.copy()
    for t in np.linspace(0,1,30):
        changed=home.copy();changed[:4]+=t*np.array([.2,.1,-.1,.25])
        visible=.3<t<.7
        command=arm.retarget(observed_pose(arm,changed,shoulder=False,elbow=visible))
        assert arm.ik_position_error<.006 and arm.ik_orientation_error<.03
        assert np.max(abs(command[:7]-previous[:7]))<.12
        assert arm.state()['elbow_tracking_source']==('measured_forearm' if visible else 'inferred_from_wrist')
        previous=command.copy()
        arm.command_joints(command);sim.step(.02)
    assert command[3]>home[3]+.15


def test_both_hands_approach_without_elbows_and_fingers_do_not_move_mount(sim):
    sim.reset()
    initial={side:observation(arm) for side,arm in sim.arms.items()}
    sim.calibrate(dict(hands=initial))
    mounts={side:arm.data.xpos[arm.shoulder_body].copy() for side,arm in sim.arms.items()}
    elbows={side:arm.data.xpos[arm.elbow_body].copy() for side,arm in sim.arms.items()}
    targets={}
    for t in np.linspace(0,1,45):
        hands={}
        for side,arm in sim.arms.items():
            p=arm.wrist_home.copy();p[1]=np.sign(p[1])*((1-t)*abs(p[1])+t*.04)
            targets[side]=p
            hands[side]={**observation(arm,p), 'arm_valid':False,'elbow_valid':False,'shoulder_valid':False}
        sim.accept(dict(valid=True,fingers_valid=True,hands=hands))
        for arm in sim.arms.values():
            assert arm.ik_position_error<.005 and arm.ik_orientation_error<.03
        sim.step(1/30)
    for _ in range(80):sim.step(.02)
    wrists=[arm.data.xpos[arm.wrist_body].copy() for arm in sim.arms.values()]
    assert np.linalg.norm(wrists[0]-wrists[1])==pytest.approx(.08,abs=.008)
    for side,arm in sim.arms.items():
        np.testing.assert_allclose(arm.data.xpos[arm.wrist_body],targets[side],atol=.005)
        np.testing.assert_allclose(arm.data.xpos[arm.shoulder_body],mounts[side],atol=1e-10)
        assert np.linalg.norm(arm.data.xpos[arm.elbow_body]-elbows[side])>.03
        assert arm.state()['elbow_tracking_source']=='inferred_from_wrist'
        # Changing only fingers at a settled wrist must not let redundant arm
        # joints wander. No elbow or shoulder observations are supplied.
        before=arm.ik_seed[:7].copy()
        for t in np.linspace(0,1,20):
            row=observation(arm,targets[side]);row['human_joints_rad']=arm.rest_angles+t*.5
            command=arm.retarget(row)
        np.testing.assert_allclose(command[:7],before,atol=.002)
    assert sim.model.body('brainco_shoulder_mount').jntnum==0


@pytest.mark.parametrize('side',['Left','Right'])
@pytest.mark.parametrize('arm_visible',[False,True])
def test_tracking_returns_from_joint_limit_branch(sim,side,arm_visible):
    sim.reset();arm=sim.arms[side];home=arm.targets.copy()
    arm.calibrate(observed_pose(arm,home))
    arm.ik_seed[:7]=arm.limits[:7,1]-.005
    goal=home.copy();goal[:4]+=[.15,.08,-.12,.2]
    command=arm.retarget(observed_pose(arm,goal,shoulder=arm_visible,elbow=arm_visible))
    assert arm.ik_position_error<.008 and arm.ik_orientation_error<.035
    assert np.linalg.norm(command[:3]-home[:3])>.05
    assert arm.state()['shoulder_mount_fixed']
    assert sim.model.body('brainco_shoulder_mount').jntnum==0
