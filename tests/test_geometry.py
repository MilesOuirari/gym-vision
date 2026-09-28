import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.geometry import palm_frame, finger_angles, synthetic_landmarks, PoseFilter


def test_palm_frame_is_rigid_transform_equivariant():
    p = synthetic_landmarks()
    origin,r = palm_frame(p)
    delta = Rotation.from_euler("xyz",[.7,-.9,2.1])
    shifted,rotated = palm_frame(delta.apply(p)+[.3,-.2,.7])
    np.testing.assert_allclose(shifted,delta.apply(origin)+[.3,-.2,.7],atol=1e-10)
    assert (rotated*(delta*r).inv()).magnitude() < 1e-10
    assert np.linalg.det(rotated.as_matrix()) == pytest.approx(1)
    assert np.linalg.norm(rotated.as_quat()) == pytest.approx(1)


def test_finger_angles_ignore_global_palm_rotation():
    p = synthetic_landmarks(1.2)
    transformed = Rotation.from_euler("xyz",[1.2,.8,-2.3]).apply(p)+[.2,.4,1.]
    np.testing.assert_allclose(finger_angles(p),finger_angles(transformed),atol=1e-7)


def test_independent_finger_motion_and_spread():
    p = synthetic_landmarks(.3)
    before = finger_angles(p)
    r = Rotation.from_euler("z",.15)
    p[6:9] = r.apply(p[6:9]-p[5])+p[5]
    after = finger_angles(p)
    assert abs(after[4]-before[4]) > .1
    np.testing.assert_allclose(after[:4],before[:4])
    np.testing.assert_allclose(after[8:],before[8:])


def test_invalid_geometry_rejected():
    with pytest.raises(ValueError):
        palm_frame(np.zeros((21,3)))
    p = synthetic_landmarks()
    p[5] = np.nan
    with pytest.raises(ValueError):
        palm_frame(p)


def test_angular_velocity_crosses_euler_wrap_correctly():
    f = PoseFilter(tau=0)
    p,j = np.zeros(3),np.zeros(20)
    f.update(0,p,Rotation.from_euler("z",179,degrees=True),j)
    out = f.update(.1,p,Rotation.from_euler("z",-179,degrees=True),j)
    np.testing.assert_allclose(out[4],[0,0,np.deg2rad(20)],atol=1e-8)


def test_loss_recovery_has_no_invented_velocity():
    f = PoseFilter()
    args = (np.zeros(3),Rotation.identity(),np.zeros(20))
    assert f.update(0,*args)[3] is None
    assert f.update(.1,*args)[3] is not None
    assert f.update(1,*args)[3] is None
    f.reset()
    assert f.update(1.1,*args)[3] is None
