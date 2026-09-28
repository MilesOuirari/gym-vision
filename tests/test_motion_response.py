import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.geometry import JointFilter, PoseFilter


@pytest.mark.parametrize('fps',[15,30,60])
def test_moving_finger_has_less_lag_without_unfiltering_still_finger(fps):
    adaptive=JointFilter(.06)
    still_only=JointFilter(.06)
    baseline=np.zeros(2)
    adaptive.update(0,baseline)
    still_only.update(0,np.zeros(1))
    errors=[]
    for i in range(1,fps+1):
        raw=np.array([1.2*i/fps,.003*(-1)**i])
        baseline+=(1-np.exp(-1/fps/.06))*(raw-baseline)
        actual,_=adaptive.update(i/fps,raw)
        isolated,_=still_only.update(i/fps,raw[1:])
        errors.append([raw[0]-actual[0],raw[0]-baseline[0]])
        assert actual[0]<=raw[0]  # no prediction or overshoot
        np.testing.assert_allclose(actual[1],isolated[0])
        assert abs(actual[1])<.7*.003
    assert np.mean(np.array(errors)[fps//2:,0])<.85*np.mean(np.array(errors)[fps//2:,1])


def test_pose_step_preserves_direction_and_takes_short_rotation_path():
    f=PoseFilter(.06)
    start=Rotation.from_euler('z',179,degrees=True)
    f.update(0,np.zeros(3),start,np.zeros(20))
    raw=np.array([.08,-.04,.02])
    p,r,_,v,w,_=f.update(1/30,raw,Rotation.from_euler('z',-179,degrees=True),np.zeros(20))
    fractions=p/raw
    np.testing.assert_allclose(fractions,np.full(3,fractions[0]))
    assert .8<fractions[0]<1
    assert 0<(r*start.inv()).as_rotvec()[2]<np.deg2rad(2)
    assert w[2]>0 and np.isfinite(v).all()


def test_motion_filter_recovery_resets_without_extrapolation():
    f=JointFilter(.06,motion_scale=.015)
    f.update(0,np.zeros(3))
    measured=np.array([.15,-.1,.5])
    actual,velocity=f.update(1,measured)
    np.testing.assert_array_equal(actual,measured)
    assert velocity is None


def test_stationary_depth_noise_is_smoothed():
    rng=np.random.default_rng(8)
    f=JointFilter(.06,motion_scale=.015)
    raw=rng.normal(0,.001,(300,3))
    filtered=np.array([f.update(i/30,p)[0] for i,p in enumerate(raw)])
    assert np.std(filtered[30:])<.65*np.std(raw[30:])


def test_first_person_view_faces_forward_with_correct_hand_sides():
    import mujoco
    from hand_teleop.g1 import DEFAULT_G1
    from hand_teleop.bimanual import BimanualSimulation
    from hand_teleop.simple_viewer import configure_camera
    if not DEFAULT_G1.exists():
        pytest.skip('Installed G1 assets unavailable')
    sim=BimanualSimulation(scale=1)
    camera=mujoco.MjvCamera()
    configure_camera(camera,sim)
    scene=mujoco.MjvScene(sim.model,maxgeom=1000)
    mujoco.mjv_updateScene(sim.model,sim.data,mujoco.MjvOption(),None,camera,
                          mujoco.mjtCatBit.mjCAT_ALL,scene)
    eye=scene.camera[0]
    right=np.cross(eye.forward,eye.up)
    assert eye.forward[0]>.5
    left_palm=sim.arms['Left'].home-eye.pos
    right_palm=sim.arms['Right'].home-eye.pos
    assert left_palm@right<0<right_palm@right
    # Both palms sit inside the 45-degree vertical field of view, with margin.
    for palm in (left_palm,right_palm):
        depth=palm@eye.forward
        assert depth>0
        assert abs(palm@eye.up)/depth<np.tan(np.deg2rad(20))
