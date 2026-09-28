import json
import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.simulation import HandSimulation
from hand_teleop.recording import Recorder, Replay


def sample():
    return {"valid":True,"side":"Right","palm_position_m":[0,0,.5],
            "palm_quaternion_xyzw":[0,0,0,1],"human_joints_rad":np.ones(20)*.5}


def test_five_fingers_and_twenty_actuators():
    s = HandSimulation()
    assert s.model.nu == 20
    assert s.model.nq == 27  # free palm: xyz + quaternion, plus 20 hinge joints
    assert set(n.split('_')[0] for n in s.names) == {'thumb','index','middle','ring','little'}


def test_workspace_velocity_joint_limits_and_tracking_hold():
    s = HandSimulation()
    row = sample()
    s.calibrate(row)
    row['palm_position_m'] = [50,50,50]
    row['palm_quaternion_xyzw'] = Rotation.from_euler('z',2).as_quat()
    row['human_joints_rad'] = np.ones(20)*100
    s.accept(row)
    p,q,j = s.target_p.copy(),s.target_r,s.targets.copy()
    s.step(.02)
    assert np.linalg.norm(s.target_p-p) <= .3*.02+1e-8
    assert (s.target_r*q.inv()).magnitude() <= 2*.02+1e-8
    assert np.max(np.abs(s.targets-j)) <= 3*.02+1e-8
    for _ in range(120):
        s.step(.05)
    assert np.all(s.targets >= s.limits[:,0]) and np.all(s.targets <= s.limits[:,1])
    assert np.all(s.target_p >= s.workspace_low) and np.all(s.target_p <= s.workspace_high)
    assert np.isfinite(s.data.qpos).all()
    assert np.max(s.data.qpos[s.qadr]-s.limits[:,1]) < .02  # dynamic solver tolerance
    s.accept({"valid":False})
    held = s.targets.copy()
    s.step(.05)
    np.testing.assert_array_equal(s.targets,held)


def test_dynamic_actuators_follow_all_fingers():
    s = HandSimulation()
    row = sample()
    s.calibrate(row)
    s.accept(row)
    for _ in range(80):
        s.step(.05)
    desired = np.clip(row['human_joints_rad'],s.limits[:,0],s.limits[:,1])
    np.testing.assert_allclose(s.data.qpos[s.qadr],desired,atol=.015)


def test_no_motion_without_calibration_and_side_lock():
    s = HandSimulation()
    row = sample()
    s.accept(row)
    assert s.desired is None
    s.calibrate(row)
    row['side'] = 'Left'
    s.accept(row)
    assert s.desired is None


def test_record_replay_and_csv(tmp_path):
    s = HandSimulation()
    row = {**sample(),**s.state(),'depth_valid':[True,False], 'landmarks_camera_m':np.array([[np.nan,0,0]])}
    rec = Recorder(tmp_path/'session',{'robot_model':'test'})
    rec.write(row)
    rec.close()
    assert 'NaN' not in (tmp_path/'session'/'samples.jsonl').read_text()
    assert (tmp_path/'session'/'numeric.csv').exists()
    replay = Replay(tmp_path/'session')
    result = replay.advance(10)
    assert replay.finished
    np.testing.assert_allclose(result['robot_target_joints_rad'],s.targets)
    s.replay_target(result)
    assert s.desired is not None
    with pytest.raises(FileExistsError):
        Recorder(tmp_path/'session',{})


def test_replay_rejects_invalid_commands(tmp_path):
    s = HandSimulation()
    rec = Recorder(tmp_path/'session',{})
    rec.write({**s.state(),'robot_target_quaternion_xyzw':[0,0,0,0]})
    rec.close()
    with pytest.raises(ValueError,match='quaternion'):
        Replay(tmp_path/'session')
