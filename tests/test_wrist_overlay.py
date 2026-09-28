import numpy as np
import pytest
from scipy.spatial.transform import Rotation
from hand_teleop.g1 import G1Simulation,DEFAULT_G1
from hand_teleop.bimanual import BimanualSimulation
from hand_teleop.camera_overlay import annotated_camera,GREEN,AMBER,RED


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')
@pytest.mark.parametrize('side',['Left','Right'])
def test_wrist_rotation_preserves_pivot_with_long_robot_hand(side):
    sim=G1Simulation(side=side,robot_hand='inspire',tracking_mode='hands')
    wrist=np.array([0.,-.04,.5])
    row=dict(valid=True,side=side,palm_position_m=wrist+[0,.04,0],
             wrist_position_m=wrist.copy(),palm_quaternion_xyzw=[0,0,0,1],human_joints_rad=np.zeros(20))
    sim.calibrate(row)
    for angle in range(0,46,5):
        rotation=Rotation.from_euler('x',angle,degrees=True)
        row['palm_quaternion_xyzw']=rotation.as_quat()
        row['palm_position_m']=wrist+rotation.apply([0,.04,0])
        q=sim.retarget(row)
        assert sim.ik_reachable
    assert sim.ik_position_error<.015
    assert sim.ik_orientation_error<np.deg2rad(3)
    assert abs(q[6])>.5  # Canonical palm-X bend maps to this model's wrist yaw.
    sim._fk(q)
    np.testing.assert_allclose(sim.kinematic.body(side.lower()+'_wrist_yaw_link').xpos,
                               sim.wrist_home,atol=.015)


def test_camera_markers_distinguish_depth_inference_and_uncertain_pose():
    frame={'rgb':np.zeros((720,1280,3),np.uint8)}
    points=np.array([[80+40*i,150] for i in range(21)],float)
    depth=np.ones(21,bool)
    depth[8]=False
    hand=dict(fingers_valid=True,landmarks_uv=points,depth_valid=depth,
              arm_landmarks_uv=np.array([[100,450],[300,350],[500,450]]),
              arm_visibility=np.array([.1,.9,.9]),arm_presence=np.ones(3),
              arm_depth_valid=np.array([True,True,False]))
    row=dict(valid=True,fingers_valid=True,measurement_age_ms=20,hands={'Left':hand})
    annotated=annotated_camera(frame,row)
    assert annotated.shape==(720,1280,3)
    np.testing.assert_array_equal(annotated[150,80],GREEN)
    np.testing.assert_array_equal(annotated[150,400],AMBER)
    np.testing.assert_array_equal(annotated[450,100],RED)
    np.testing.assert_array_equal(annotated[350,300],GREEN)
    np.testing.assert_array_equal(annotated[450,500],AMBER)
    assert not frame['rgb'].any()  # Rendering never mutates the captured frame.
    row['measurement_age_ms']=500
    stale=annotated_camera(frame,row)
    np.testing.assert_array_equal(stale[150,80],RED)


@pytest.mark.skipif(not DEFAULT_G1.exists(),reason='Installed G1 assets unavailable')
def test_closing_two_hands_brings_robot_palms_together():
    sim=BimanualSimulation(scale=1)
    hands={side:dict(valid=True,fingers_valid=True,side=side,
                    wrist_position_m=np.array([x,0,.5]),palm_position_m=np.array([x,.04,.5]),
                    palm_quaternion_xyzw=[0,0,0,1],human_joints_rad=np.zeros(20))
           for side,x in [('Left',-.2),('Right',.2)]}
    sim.accept(dict(valid=True,hands=hands))
    initial=abs(sim.arms['Left'].home[1]-sim.arms['Right'].home[1])
    for fraction in np.linspace(0,1,40):
        for side,x in [('Left',-.2),('Right',.2)]:
            hands[side]['wrist_position_m'][0]=x*(1-fraction)
            hands[side]['palm_position_m'][0]=x*(1-fraction)
        sim.accept(dict(valid=True,hands=hands))
        assert all(arm.ik_reachable for arm in sim.arms.values())
        for _ in range(4):
            sim.step(.02)
    left,right=[sim.data.site(arm.palm_site).xpos.copy() for arm in sim.arms.values()]
    assert initial>.35 and np.linalg.norm(left-right)<.05
