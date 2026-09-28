"""Hand reacquisition and spatial identity continuity across palm flips."""
from types import SimpleNamespace
from itertools import permutations
import numpy as np


def hand_points(landmarks):
    points=np.array([[p.x,p.y] for p in landmarks])
    return points if points.shape==(21,2) and np.isfinite(points).all() else None


def same_detection(first,second):
    """Nearby wrists are normal during a clap; duplicate skeletons are not."""
    a,b=hand_points(first),hand_points(second)
    if a is None or b is None:
        return np.linalg.norm([first[0].x-second[0].x,first[0].y-second[0].y])<.065
    return np.sqrt(np.mean(np.sum((a-b)**2,axis=1)))<.012


class HandIdentity:
    def __init__(self):
        self.previous={}

    def assign(self,result,t,pose_wrist_uv=None):
        centers=[np.array([hand[0].x,hand[0].y]) for hand in result.hand_landmarks]
        output={'Left':[],'Right':[]}
        # When the pose landmarker sees both wrists, use the anatomical arm
        # wrists as the authoritative side cue. Handedness labels can flip on
        # palm/back views, and screen x-order is not reliable for a head-
        # mounted camera. This prevents a physical left hand from driving the
        # right robot arm after a re-entry or crossing.
        if pose_wrist_uv is not None and len(centers)>=1:
            pose=np.asarray(pose_wrist_uv,float)
            if pose.shape==(2,2) and np.isfinite(pose).all():
                costs=np.array([[np.linalg.norm(center-pose[i]) for i in range(2)] for center in centers])
                if len(centers)==2:
                    direct=costs[0,0]+costs[1,1]
                    swapped=costs[0,1]+costs[1,0]
                    if min(direct,swapped)<.24 and abs(direct-swapped)>.015:
                        if direct<swapped:
                            output={'Left':[0],'Right':[1]}
                        else:
                            output={'Left':[1],'Right':[0]}
                elif len(centers)==1:
                    side=int(np.argmin(costs[0]))
                    if costs[0,side]<.12:
                        output={'Left':[0],'Right':[]} if side==0 else {'Left':[],'Right':[0]}
                if any(output.values()):
                    for side,indices in output.items():
                        if indices:
                            i=indices[0]
                            self.previous[side]=(t,centers[i],None if hand_points(result.hand_landmarks[i]) is None else hand_points(result.hand_landmarks[i])-centers[i])
                    return output
        active={side:value for side,value in self.previous.items() if t-value[0]<.6}
        shapes=[hand_points(hand) for hand in result.hand_landmarks]
        if len(centers)==2 and same_detection(*result.hand_landmarks):
            return output  # Two copies of one skeleton do not establish identity.
        sides=['Left','Right']
        if active and centers:
            possibilities=[]
            for assigned in permutations(sides,len(centers)):
                cost=0.
                for i,side in enumerate(assigned):
                    if side in active:
                        distance=np.linalg.norm(centers[i]-active[side][1])
                        cost+=distance if distance<.25 else 10.
                        old_shape=active[side][2]
                        if shapes[i] is not None and old_shape is not None:
                            # Preserve identity through close approach using
                            # the whole hand shape, even when wrists coincide.
                            current_shape=shapes[i]-centers[i]
                            cost+=np.sqrt(np.mean(np.sum((current_shape-old_shape)**2,axis=1)))
                    else:
                        cost+=.22
                    # Handedness is a weak cue while tracked: palm/back flips can
                    # cause both detections to carry the same reported handedness.
                    cost+=.015*(result.handedness[i][0].category_name!=side)
                possibilities.append((cost,assigned))
            possibilities.sort()
            shape_supported=all(shape is not None for shape in shapes) and all(value[2] is not None for value in active.values())
            margin=.012 if shape_supported else .04
            if possibilities[0][0]<.5 and (len(possibilities)==1 or possibilities[1][0]-possibilities[0][0]>margin):
                for i,side in enumerate(possibilities[0][1]):
                    output[side]=[i]
        if not any(output.values()):
            if len(centers)==2 and abs(centers[0][0]-centers[1][0])>.14:
                # Re-bootstrap two hands after they have both left the frame,
                # or after both wrists returned too far from their old tracks.
                # This is intentionally gated on a large separation: a close
                # crossing must remain ambiguous instead of silently swapping
                # the robot arms.
                distances=[min((np.linalg.norm(center-value[1]) for value in active.values()),
                               default=np.inf) for center in centers]
                if not active or min(distances)>.25:
                    order=np.argsort([p[0] for p in centers])
                    output={'Left':[int(order[0])],'Right':[int(order[1])]}
            elif len(centers)==1:
                center=centers[0]
                distances={side:np.linalg.norm(center-value[1]) for side,value in active.items()}
                # If one tracked hand remains and the returning hand is far
                # away, assign the missing side instead of rejecting it for
                # exceeding the normal motion gate. This handles a hand being
                # hidden at the frame edge and reappearing elsewhere.
                if active and min(distances.values(),default=np.inf)>.25:
                    missing=[side for side in sides if side not in active]
                    if len(missing)==1:
                        output[missing[0]]=[0]
                    elif len(active)==2:
                        # Both historical tracks may still be inside the
                        # timeout even though only one hand has returned. With
                        # no spatial continuity left, use the detector's weak
                        # handedness cue rather than dropping the hand forever.
                        label=result.handedness[0][0].category_name
                        if label in output:
                            output[label]=[0]
                elif not active:
                    # Do not let one incorrect flip-time handedness label seed
                    # a permanently swapped pair when the screen side is clear.
                    if center[0]<.4:
                        output['Left']=[0]
                    elif center[0]>.6:
                        output['Right']=[0]
                    else:
                        # At the exact centre there is no geometric cue. The
                        # detector label is the only useful bootstrap signal;
                        # once a second hand appears, x-ordering takes over.
                        label=result.handedness[0][0].category_name
                        if label in output:
                            output[label]=[0]
        for side,indices in output.items():
            if indices:
                i=indices[0]
                self.previous[side]=(t,centers[i],None if shapes[i] is None else shapes[i]-centers[i])
        return output


class RecoveringHandDetector:
    """Use the full-image tracker, then retry a missing hand in a bounded crop."""
    def __init__(self,mp,model):
        self.mp=mp
        options=mp.tasks.vision.HandLandmarkerOptions
        base=mp.tasks.BaseOptions(model_asset_path=str(model))
        self.primary=mp.tasks.vision.HandLandmarker.create_from_options(options(
            base_options=base,running_mode=mp.tasks.vision.RunningMode.VIDEO,num_hands=2,
            min_hand_detection_confidence=.5,min_hand_presence_confidence=.5,min_tracking_confidence=.5))
        self.recovery=mp.tasks.vision.HandLandmarker.create_from_options(options(
            base_options=base,running_mode=mp.tasks.vision.RunningMode.IMAGE,num_hands=1,
            min_hand_detection_confidence=.5,min_hand_presence_confidence=.5))
        self.last_retry=-1000
        self.next_half=0

    def detect_for_video(self,image,ms):
        result=self.primary.detect_for_video(image,ms)
        if len(result.hand_landmarks)>=2 or ms-self.last_retry<200:
            return result
        self.last_retry=ms
        rgb=image.numpy_view()
        h,w=rgb.shape[:2]
        if result.hand_landmarks:
            half=int(result.hand_landmarks[0][0].x<.5)
        else:
            half=self.next_half
            self.next_half=1-half
        x0,x1=(0,int(w*.65)) if half==0 else (int(w*.35),w)
        crop=np.ascontiguousarray(rgb[:,x0:x1])
        recovered=self.recovery.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB,data=crop))
        for landmarks,world,category in zip(recovered.hand_landmarks,recovered.hand_world_landmarks,recovered.handedness):
            mapped=[SimpleNamespace(x=(point.x*(x1-x0)+x0)/w,y=point.y,z=point.z*(x1-x0)/w) for point in landmarks]
            if any(same_detection(mapped,other) for other in result.hand_landmarks):
                continue
            result.hand_landmarks.append(mapped)
            result.hand_world_landmarks.append(world)
            result.handedness.append(category)
        return result

    def close(self):
        self.primary.close()
        self.recovery.close()
