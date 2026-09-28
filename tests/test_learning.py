import numpy as np
import pytest
from hand_teleop.learning import MotionSkill,SkillExecution


def demonstration():
    t=np.linspace(0,4,121)
    q=np.column_stack([.5*np.sin(np.pi*t/4)**2,.3*np.sin(2*np.pi*t/4)])
    return t,q


def test_dmp_learns_closed_gesture_and_changes_execution_tempo(tmp_path):
    t,q=demonstration()
    skill=MotionSkill.fit(t,q,['a','b'],'test',{'input_kinds':['synthetic']})
    assert skill.payload['training_reconstruction_rmse_rad']<.035
    assert np.ptp(skill.rollout(t)[:,0])>.4  # start == goal must not erase a gesture
    slow=skill.rollout(t*2,speed=.5)
    fast=skill.rollout(t,speed=1)
    np.testing.assert_allclose(slow,fast,atol=.012)
    skill.save(tmp_path/'skill.json')
    loaded=MotionSkill.load(tmp_path/'skill.json')
    np.testing.assert_allclose(loaded.weights,skill.weights)
    with pytest.raises(FileExistsError):
        skill.save(tmp_path/'skill.json')


def test_skill_execution_needs_no_camera_and_waits_for_start_pose():
    t,q=demonstration()
    skill=MotionSkill.fit(t,q,['a','b'],'test',{})
    run=SkillExecution(skill)
    run.advance(1,actual=np.ones(2))
    assert run.preparing and run.time==0
    run.advance(.1,actual=skill.start)
    assert not run.preparing
    for _ in range(4000):
        output=run.advance(.002)
    assert run.finished
    np.testing.assert_allclose(output,skill.goal,atol=.003)


def test_learning_rejects_tracking_gap_stationary_or_invalid_demo():
    t,q=demonstration()
    with pytest.raises(ValueError,match='gap'):
        MotionSkill.fit(np.r_[t[:50],t[70:]],np.r_[q[:50],q[70:]],['a','b'],'test',{})
    with pytest.raises(ValueError,match='little movement'):
        MotionSkill.fit(t,np.zeros_like(q),['a','b'],'test',{})
    q[5,0]=np.nan
    with pytest.raises(ValueError,match='finite'):
        MotionSkill.fit(t,q,['a','b'],'test',{})
