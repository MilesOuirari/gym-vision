"""Supervised dynamic movement primitive fitting, distinct from raw replay.

Learns a phase-dependent forcing function for a stable second-order joint-space
system. This is single-skill trajectory learning, not a general visual policy.
"""
import hashlib
import json
from pathlib import Path
import numpy as np
from scipy.signal import savgol_filter


class MotionSkill:
    kind='joint_dmp_v1'

    def __init__(self,payload):
        self.payload=payload
        if payload.get('kind')!=self.kind:
            raise ValueError('Unsupported learned skill format')
        self.names=payload['joint_names']
        self.duration=float(payload['duration_s'])
        self.start=np.asarray(payload['start_rad'],float)
        self.goal=np.asarray(payload['goal_rad'],float)
        self.centers=np.asarray(payload['centers'],float)
        self.widths=np.asarray(payload['widths'],float)
        self.weights=np.asarray(payload['weights'],float)
        n=len(self.names)
        if (not .5<=self.duration<=120 or self.start.shape!=(n,) or self.goal.shape!=(n,)
            or self.weights.shape!=(len(self.centers),n) or self.widths.shape!=self.centers.shape
            or not all(np.isfinite(x).all() for x in [self.start,self.goal,self.centers,self.widths,self.weights])):
            raise ValueError('Invalid skill dimensions or values')

    def features(self,phase):
        s=np.atleast_1d(phase)
        psi=np.exp(-self.widths[None,:]*(s[:,None]-self.centers[None,:])**2)
        return s[:,None]*psi/np.maximum(psi.sum(axis=1,keepdims=True),1e-12)

    @classmethod
    def fit(cls,times,joints,names,model_hash,provenance,base_count=32):
        t,q=np.asarray(times,float),np.asarray(joints,float)
        if t.ndim!=1 or q.shape!=(len(t),len(names)) or len(t)<30:
            raise ValueError('Need at least 30 valid demonstration samples')
        if not np.isfinite(t).all() or not np.isfinite(q).all() or np.any(np.diff(t)<=0):
            raise ValueError('Demonstration samples must be finite and strictly ordered')
        if np.max(np.diff(t))>.25:
            raise ValueError('Demonstration has a tracking gap over 250 ms; teach it again')
        t=t-t[0]
        duration=float(t[-1])
        if not 1<=duration<=120:
            raise ValueError('Teach a gesture lasting 1–120 seconds')
        if np.max(np.ptp(q,axis=0))<.04:
            raise ValueError('Demonstration has too little movement to learn a gesture')
        uniform=np.linspace(0,duration,max(101,len(t)))
        trajectory=np.column_stack([np.interp(uniform,t,q[:,i]) for i in range(q.shape[1])])
        dt=uniform[1]-uniform[0]
        trajectory=savgol_filter(trajectory,11,3,axis=0)
        velocity=np.gradient(trajectory,dt,axis=0)
        acceleration=np.gradient(velocity,dt,axis=0)
        centers=np.exp(-4*np.linspace(0,1,base_count))
        widths=1/np.maximum(np.r_[np.diff(centers)**2,(centers[-1]-centers[-2])**2],1e-8)
        payload={'kind':cls.kind,'duration_s':duration,'joint_names':names,
                 'model_sha256':model_hash,'start_rad':trajectory[0].tolist(),
                 'goal_rad':trajectory[-1].tolist(),'centers':centers.tolist(),
                 'widths':widths.tolist(),'weights':np.zeros((base_count,len(names))).tolist(),
                 'training_samples':len(t),'provenance':provenance,
                 'method':'ridge regression of phase-dependent DMP forcing; alpha=25 beta=6.25',
                 'limitations':'single-skill joint trajectory primitive; no visual policy or semantic gesture recognition'}
        skill=cls(payload)
        features=skill.features(np.exp(-4*uniform/duration))
        forcing=duration**2*acceleration-25*(6.25*(trajectory[-1]-trajectory)-duration*velocity)
        skill.weights=np.linalg.solve(features.T@features+1e-7*np.eye(base_count),features.T@forcing)
        payload['weights']=skill.weights.tolist()
        rollout=skill.rollout(uniform)
        payload['training_reconstruction_rmse_rad']=float(np.sqrt(np.mean((rollout-trajectory)**2)))
        if payload['training_reconstruction_rmse_rad']>.15:
            raise ValueError('Motion fit error exceeds 0.15 rad RMS; demonstrate a smoother/slower gesture')
        return skill

    def rollout(self,times,speed=1.):
        runner=SkillExecution(self,speed=speed,prepare=False)
        previous=0.
        rows=[]
        for t in times:
            runner.advance(float(t)-previous)
            rows.append(runner.position.copy())
            previous=float(t)
        return np.array(rows)

    def save(self,path):
        path=Path(path)
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('x') as stream:
            json.dump(self.payload,stream,indent=2,allow_nan=False)

    @classmethod
    def load(cls,path):
        return cls(json.loads(Path(path).read_text()))


class SkillExecution:
    def __init__(self,skill,speed=1.,prepare=True):
        if not .25<=speed<=2.:
            raise ValueError('Skill speed must be 0.25–2.0')
        self.skill,self.speed=skill,speed
        self.position=skill.start.copy()
        self.velocity=np.zeros_like(self.position)
        self.time=0.
        self.preparing=prepare
        self.finished=False

    def advance(self,dt,actual=None):
        if self.preparing:
            if actual is not None and np.max(np.abs(actual-self.position))<.035:
                self.preparing=False
            return self.position.copy()
        remaining=max(0.,dt)
        tau=self.skill.duration/self.speed
        while remaining>1e-9 and not self.finished:
            h=min(.002,remaining)
            phase=np.exp(-4*self.time/tau)
            force=(self.skill.features(phase)@self.skill.weights)[0] if self.time<tau else np.zeros_like(self.position)
            acc=(25*(6.25*(self.skill.goal-self.position)-tau*self.velocity)+force)/tau**2
            self.velocity+=h*acc
            self.position+=h*self.velocity
            self.time+=h
            remaining-=h
            self.finished=self.time>=tau+max(.5,tau*.5)
        return self.position.copy()


def fit_teaching_session(path):
    path=Path(path)
    meta=json.loads((path/'metadata.json').read_text())
    rows=[json.loads(l) for l in (path/'samples.jsonl').read_text().splitlines() if l.strip()]
    selected=[]
    previous=None
    for row in rows:
        if not row.get('valid') or not row.get('ik_reachable',False) or 'teaching_joints_rad' not in row:
            continue
        source=row.get('source_timestamp_ms')
        if source==previous:
            continue
        previous=source
        selected.append(row)
    if not selected:
        raise ValueError('No valid G1 teaching samples. Use Teach gesture first.')
    t=[r['source_timestamp_ms']/1000 for r in selected]
    q=[r['teaching_joints_rad'] for r in selected]
    provenance={'session':str(path.resolve()),'samples_sha256':hashlib.sha256((path/'samples.jsonl').read_bytes()).hexdigest(),
                'input_kinds':sorted(set(r['input_kind'] for r in selected)),
                'accepted_samples':len(selected),'total_recorded_samples':len(rows)}
    return MotionSkill.fit(t,q,meta['robot_joint_names'],meta['robot_model_sha256'],provenance)
