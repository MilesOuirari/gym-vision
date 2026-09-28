"""Validate G1-specific joint names/counts through a second ROS node."""
import argparse
import json
import sys
import time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from hand_teleop.runtime import Runtime,ROOT
from rclpy.node import Node
from sensor_msgs.msg import JointState

args=argparse.Namespace(backend='g1',g1_model=None,robot_hand='five',synthetic=True,replay=None,skill=None,hand='Right',
                        headless=True,no_ros=False,seconds=0,scale=.3,smoothing=.06,
                        follow=False,auto_calibrate=False,record=None,raw=False,report=None)
rt=Runtime(args)
node=Node('g1_joint_validation_subscriber')
received={}
def callback(key):
    def receive(msg):
        received[key]={'count':received.get(key,{}).get('count',0)+1,
                       'names':list(msg.name),'positions':len(msg.position),'velocities':len(msg.velocity)}
    return receive
subs=[node.create_subscription(JointState,topic,callback(key),10) for key,topic in
      [('robot','/hand_teleop/robot_joints'),('human','/hand_teleop/human_joints')]]
start=time.monotonic()
try:
    while time.monotonic()-start<4:
        rt.tick()
        rt.ros.rclpy.spin_once(node,timeout_sec=0)
        time.sleep(.002)
    assert received['robot']['positions']==27 and len(received['robot']['names'])==27
    assert received['human']['positions']==20 and len(received['human']['names'])==20
    assert received['robot']['names'][7]=='right_hand_thumb_spread_joint'
    (ROOT/'reports/ros_g1.json').write_text(json.dumps(received,indent=2))
    print(json.dumps(received,indent=2))
finally:
    node.destroy_node()
    rt.close()
