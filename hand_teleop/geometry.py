"""SI units; quaternions xyzw; rotations map local coordinates to parent."""
import numpy as np
from scipy.spatial.transform import Rotation

FINGERS = {"thumb": (1, 2, 3, 4), "index": (5, 6, 7, 8),
           "middle": (9, 10, 11, 12), "ring": (13, 14, 15, 16),
           "little": (17, 18, 19, 20)}
JOINT_NAMES = [f"{f}_{j}" for f in FINGERS for j in ("spread", "flex", "pip", "dip")]
PALM = [0, 5, 9, 13, 17]


def unit(v):
    n = np.linalg.norm(v)
    if not np.isfinite(n) or n < 1e-7:
        raise ValueError("degenerate landmark geometry")
    return v / n


def palm_frame(points):
    """Origin: mean wrist/MCPs; +X little→index, +Y wrist→middle, +Z=X×Y.

    Z has opposite anatomical facing on left/right hands. Matching this entire
    frame to the same-side robot preserves handedness without flipping Z alone.
    """
    p = np.asarray(points, dtype=float)
    if p.shape != (21, 3) or not np.isfinite(p[PALM]).all():
        raise ValueError("missing palm depth")
    x = unit(p[5] - p[17])
    y0 = unit(p[9] - p[0])
    z = unit(np.cross(x, y0))
    if np.linalg.norm(np.cross(x, y0)) < 0.25:
        raise ValueError("palm geometry nearly collinear")
    y = unit(np.cross(z, x))
    return p[PALM].mean(axis=0), Rotation.from_matrix(np.column_stack((x, y, z)))


def finger_angles(model_points):
    """Model-inferred angles, never camera metric coordinates.

    Spread rotates +Y toward -X (robot Z hinge); flex is unsigned out-of-plane
    bend. PIP/DIP are unsigned adjacent-segment bends. Thumb uses analogous
    CMC spread/elevation, MCP and IP; these are geometric proxies, not anatomy.
    """
    p = np.asarray(model_points, dtype=float)
    if p.shape != (21, 3) or not np.isfinite(p).all():
        raise ValueError("invalid model landmarks")
    origin, rot = palm_frame(p)
    local = rot.inv().apply(p - origin)
    angles = []
    for ids in FINGERS.values():
        a, b, c, d = local[list(ids)]
        u, v, w = unit(b-a), unit(c-b), unit(d-c)
        angles.extend([np.arctan2(-u[0], u[1]),
                       # Preserve folds beyond 90 degrees; hypot(x,y) used to
                       # turn a deeply curled proximal phalanx back toward open.
                       np.arctan2(abs(u[2]), u[1]),
                       np.arccos(np.clip(u @ v, -1, 1)),
                       np.arccos(np.clip(v @ w, -1, 1))])
    return np.array(angles)


def depth_supported_palm(model_points,metric,valid):
    """Use measured palm geometry, or depth-anchor a model pose with >=3 inliers.

    Missing anchors never acquire fabricated measured coordinates. A fallback
    orientation is explicitly model inferred, with position anchored to depth.
    """
    model_points,metric=np.asarray(model_points),np.asarray(metric)
    origin,rotation=palm_frame(model_points)
    anchors=np.array(PALM)[np.asarray(valid)[PALM]]
    if len(anchors)<3:
        raise ValueError('Fewer than three valid palm depth anchors')
    translations=metric[anchors]-model_points[anchors]
    median=np.median(translations,axis=0)
    inliers=np.linalg.norm(translations-median,axis=1)<.025
    if inliers.sum()<3:
        raise ValueError('Palm depth inconsistent with detected hand')
    translation=np.median(translations[inliers],axis=0)
    if np.asarray(valid)[PALM].all() and inliers.all():
        spans=[np.linalg.norm(metric[5]-metric[17]),np.linalg.norm(metric[9]-metric[0])]
        if all(.025<s<.16 for s in spans):
            try:
                p,r=palm_frame(metric)
                if (r*rotation.inv()).magnitude()<.6:
                    return p,r,'measured_depth_palm',translation
            except ValueError:
                pass
    return origin+translation,rotation,'depth_anchored_model_orientation',translation


def depth_finger_angles(model_points,metric,valid,translation):
    """Blend depth angles only for complete, geometrically consistent fingers.

    Camera depth measures visible surfaces, not hidden bone centers. Occluded or
    collapsed segments stay model inferred rather than becoming falsely straight.
    """
    estimated=finger_angles(model_points)
    used=np.zeros(5,bool)
    if translation is None:
        return estimated,used
    reference=np.asarray(model_points)+translation
    for i,ids in enumerate(FINGERS.values()):
        ids=np.array(ids)
        if not np.asarray(valid)[ids].all():
            continue
        measured=np.asarray(metric)[ids]
        model_lengths=np.linalg.norm(np.diff(reference[ids],axis=0),axis=1)
        lengths=np.linalg.norm(np.diff(measured,axis=0),axis=1)
        if (np.max(np.linalg.norm(measured-reference[ids],axis=1))>.015
            or not np.all((lengths>.65*model_lengths)&(lengths<1.5*model_lengths))):
            continue
        hybrid=reference.copy()
        # Keep MCPs in the coherent model palm plane. Distal depths contribute
        # only after the complete chain passed the visibility/geometry checks.
        hybrid[ids[1:]]=measured[1:]
        try:
            measured_angles=finger_angles(hybrid)[4*i:4*i+4]
        except ValueError:
            continue
        if np.max(np.abs(measured_angles-estimated[4*i:4*i+4]))>.6:
            continue
        estimated[4*i:4*i+4]=.75*estimated[4*i:4*i+4]+.25*measured_angles
        used[i]=True
    return estimated,used


def motion_alpha(dt, tau, change, scale):
    """Shorten smoothing during motion, without prediction or overshoot.

    Scale has the units of change (metres or radians). Adaptation is bounded
    to four times the resting bandwidth so small landmark noise stays filtered.
    """
    responsiveness = 1 + np.minimum(np.abs(change) / scale, 3.)
    return 1 - np.exp(-dt * responsiveness / max(tau, 1e-6))


class JointFilter:
    """Filter independent joints without turning stationary detector noise into motion.

    ``deadband`` is intentionally opt-in so the original response remains
    available to callers that need raw joint timing.  The live camera tracker
    enables a small angular deadband because MediaPipe finger angles commonly
    move by a fraction of a degree while the hand is still.
    """
    def __init__(self,tau=.06,motion_scale=.2,deadband=0.):
        self.tau=tau
        self.motion_scale=motion_scale
        self.deadband=deadband
        self.previous=None

    def reset(self):
        self.previous=None

    def update(self,t,joints):
        velocity=None
        if self.previous is not None:
            old_t,old=self.previous
            dt=t-old_t
            if 0<dt<=.25:
                delta=joints-old
                if self.deadband:
                    delta=np.sign(delta)*np.maximum(0.,np.abs(delta)-self.deadband)
                joints=old+motion_alpha(dt,self.tau,delta,self.motion_scale)*delta
                velocity=(joints-old)/dt
        self.previous=(t,np.asarray(joints).copy())
        return joints,velocity


class PoseFilter:
    def __init__(self, tau=0.06, max_gap=0.25):
        self.tau, self.max_gap = tau, max_gap
        self.previous = None

    def reset(self):
        self.previous = None

    def update(self, t, p, r, joints):
        old = self.previous
        valid_velocity = old is not None and 0 < t-old[0] <= self.max_gap
        linear = angular = joint_velocity = None
        if valid_velocity:
            dt = t-old[0]
            dp = p-old[1]
            dr = (r*old[2].inv()).as_rotvec()
            # One gain per spatial vector preserves its direction; joint gains
            # remain independent so moving one finger cannot unfilter another.
            p = old[1] + motion_alpha(dt,self.tau,np.linalg.norm(dp),.015)*dp
            r = Rotation.from_rotvec(motion_alpha(dt,self.tau,np.linalg.norm(dr),.2)*dr)*old[2]
            joints = old[3] + motion_alpha(dt,self.tau,joints-old[3],.2)*(joints-old[3])
            linear = (p-old[1])/dt
            angular = (r*old[2].inv()).as_rotvec()/dt  # expressed in camera frame
            joint_velocity = (joints-old[3])/dt
        self.previous = (t, p.copy(), r, joints.copy())
        return p, r, joints, linear, angular, joint_velocity


def stable_step(delta,dt,tau,scale,deadband):
    """Suppress small innovations; increase bandwidth for deliberate movement.

    Each row is an independent spatial vector. The soft deadband has a bounded
    offset, rather than snapping the input to a grid or extrapolating motion.
    """
    delta=np.asarray(delta,float)
    if tau<=0:return delta
    size=np.linalg.norm(delta,axis=-1,keepdims=True)
    gain=1-np.exp(-dt*(1+np.minimum((size/scale)**2,15))/(2.5*tau))
    return gain*np.maximum(0,1-deadband/np.maximum(size,1e-12))*delta


class StableVectorFilter(JointFilter):
    def __init__(self,tau=.06,motion_scale=.008,deadband=.0015):
        super().__init__(tau,motion_scale)
        self.deadband=deadband

    def update(self,t,values):
        values=np.asarray(values,float)
        velocity=None
        if self.previous is not None:
            old_t,old=self.previous;dt=t-old_t
            if 0<dt<=.25:
                values=old+stable_step(values-old,dt,self.tau,self.motion_scale,self.deadband)
                velocity=(values-old)/dt
        self.previous=(t,values.copy())
        return values,velocity


class StablePoseFilter(PoseFilter):
    """Rotation uses the shortest SO(3) innovation, not Euler-angle smoothing."""
    def update(self,t,p,r,joints):
        linear=angular=joint_velocity=None
        if self.previous is not None and 0<t-self.previous[0]<=self.max_gap:
            dt=t-self.previous[0];old_p,old_r,old_j=self.previous[1:]
            p=old_p+stable_step(p-old_p,dt,self.tau,.008,.0015)
            r=Rotation.from_rotvec(stable_step((r*old_r.inv()).as_rotvec(),dt,self.tau,.2,.025))*old_r
            joints=old_j+motion_alpha(dt,self.tau,joints-old_j,.2)*(joints-old_j)
            linear=(p-old_p)/dt;angular=(r*old_r.inv()).as_rotvec()/dt
            joint_velocity=(joints-old_j)/dt
        self.previous=(t,p.copy(),r,joints.copy())
        return p,r,joints,linear,angular,joint_velocity


class HandShapeFilter:
    """Filter finger directions in the palm frame, independently of wrist pose.

    Raw landmarks remain available as measurements. Only the reconstructed
    control geometry is smoothed; its segment lengths and palm anchors are not
    replaced with robot dimensions.
    """
    def __init__(self,tau=.06):
        self.directions=StableVectorFilter(tau*1.5,motion_scale=.3,deadband=.03)

    def reset(self):
        self.directions.reset()

    def update(self,t,points):
        origin,rotation=palm_frame(points)
        local=rotation.inv().apply(np.asarray(points)-origin)
        segments=np.concatenate([np.diff(local[list(ids)],axis=0) for ids in FINGERS.values()])
        lengths=np.linalg.norm(segments,axis=1)
        if not np.isfinite(lengths).all() or min(lengths)<.003:
            raise ValueError('Degenerate finger landmarks')
        directions,_=self.directions.update(t,segments/lengths[:,None])
        directions/=np.maximum(np.linalg.norm(directions,axis=1)[:,None],1e-8)
        for f,ids in enumerate(FINGERS.values()):
            for k in range(3):
                local[ids[k+1]]=local[ids[k]]+lengths[f*3+k]*directions[f*3+k]
        return rotation.apply(local)+origin


def synthetic_landmarks(t=0.0):
    """Articulated test fixture, deliberately labelled synthetic by caller."""
    p = np.zeros((21, 3))
    p[0] = [0, -.045, 0]
    for n, (finger, ids) in enumerate(FINGERS.items()):
        x = [.047, .032, .010, -.013, -.033][n]
        base_y = [-.015, .026, .030, .025, .016][n]
        spread = (-.85 if n == 0 else 0) + .18*np.sin(t*.9+n)
        bend = .65*(1+np.sin(t*1.4+n*.4))
        p[ids[0]] = [x, base_y, 0]
        for k in range(3):
            r = Rotation.from_euler("zx", [spread, -(k+1)*bend*.45])
            p[ids[k+1]] = p[ids[k]] + r.apply([0, [.032,.024,.019][k], 0])
    return p
