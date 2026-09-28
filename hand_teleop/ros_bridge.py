"""ROS is optional for offline tests; live launch publishes standard Jazzy types."""
import json
from .geometry import JOINT_NAMES
from .recording import clean


class RosBridge:
    def __init__(self):
        import rclpy
        from rclpy.node import Node
        from rclpy.qos import QoSProfile, ReliabilityPolicy
        from std_msgs.msg import String
        from geometry_msgs.msg import PoseStamped, TransformStamped, TwistStamped
        from sensor_msgs.msg import JointState
        from tf2_ros import TransformBroadcaster
        self.rclpy = rclpy
        rclpy.init()
        self.node = Node("hand_teleop")
        self.String, self.Pose, self.Transform = String,PoseStamped,TransformStamped
        self.Joint, self.Twist = JointState,TwistStamped
        qos = QoSProfile(depth=1,reliability=ReliabilityPolicy.RELIABLE)
        self.status = self.node.create_publisher(String,"/hand_teleop/measurements",qos)
        self.pose = self.node.create_publisher(PoseStamped,"/hand_teleop/palm_pose",qos)
        self.velocity = self.node.create_publisher(TwistStamped,"/hand_teleop/palm_velocity",qos)
        self.human = self.node.create_publisher(JointState,"/hand_teleop/human_joints",qos)
        self.actual = self.node.create_publisher(JointState,"/hand_teleop/robot_joints",qos)
        self.target = self.node.create_publisher(JointState,"/hand_teleop/robot_targets",qos)
        self.tf = TransformBroadcaster(self.node)

    def _transform(self,stamp,parent,child,p,q):
        tf = self.Transform()
        tf.header.stamp, tf.header.frame_id, tf.child_frame_id = stamp,parent,child
        tf.transform.translation.x,tf.transform.translation.y,tf.transform.translation.z = map(float,p)
        tf.transform.rotation.x,tf.transform.rotation.y,tf.transform.rotation.z,tf.transform.rotation.w = map(float,q)
        self.tf.sendTransform(tf)

    def _joints(self,publisher,stamp,frame,p,v=None,names=None):
        msg = self.Joint()
        msg.header.stamp, msg.header.frame_id = stamp,frame
        msg.name, msg.position = names or JOINT_NAMES,list(map(float,p))
        if v is not None:
            msg.velocity = list(map(float,v))
        publisher.publish(msg)

    def publish(self,sample):
        stamp = self.node.get_clock().now().to_msg()
        row = {**sample,"ros_publish_timestamp_s":stamp.sec+stamp.nanosec*1e-9}
        self.status.publish(self.String(data=json.dumps(clean(row),allow_nan=False)))
        self._joints(self.actual,stamp,"robot_base",sample["robot_actual_joints_rad"],sample["robot_actual_joint_velocity_rad_s"],sample.get('robot_joint_names'))
        self._joints(self.target,stamp,"robot_base",sample["robot_target_joints_rad"],names=sample.get('robot_joint_names'))
        self._transform(stamp,"robot_base","robot_hand",sample["robot_actual_position_m"],sample["robot_actual_quaternion_xyzw"])
        if sample.get("valid"):
            # Source clock is not assumed synchronized to ROS; stamp this measurement
            # at host receive time using its measured age, retaining raw device time.
            from rclpy.time import Time
            measurement_stamp = Time(nanoseconds=max(0,self.node.get_clock().now().nanoseconds-
                int(sample.get("measurement_age_ms",0)*1e6))).to_msg()
            p,q = sample["palm_position_m"],sample["palm_quaternion_xyzw"]
            msg = self.Pose()
            msg.header.stamp,msg.header.frame_id = measurement_stamp,"camera_color_optical_frame"
            msg.pose.position.x,msg.pose.position.y,msg.pose.position.z = map(float,p)
            msg.pose.orientation.x,msg.pose.orientation.y,msg.pose.orientation.z,msg.pose.orientation.w = map(float,q)
            self.pose.publish(msg)
            self._transform(measurement_stamp,"camera_color_optical_frame","human_palm_"+sample["side"].lower(),p,q)
            self._joints(self.human,measurement_stamp,"human_palm_"+sample["side"].lower(),
                         sample["human_joints_rad"],sample.get("human_joint_velocity_rad_s"))
            if sample.get("linear_velocity_m_s") is not None:
                msg = self.Twist()
                msg.header.stamp,msg.header.frame_id = measurement_stamp,"camera_color_optical_frame"
                msg.twist.linear.x,msg.twist.linear.y,msg.twist.linear.z = map(float,sample["linear_velocity_m_s"])
                msg.twist.angular.x,msg.twist.angular.y,msg.twist.angular.z = map(float,sample["angular_velocity_rad_s"])
                self.velocity.publish(msg)
        self.rclpy.spin_once(self.node,timeout_sec=0)

    def close(self):
        self.node.destroy_node()
        self.rclpy.shutdown()
