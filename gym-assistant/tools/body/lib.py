import torch, numpy as np, cv2, anny, glob
from anny.anthropometry import Anthropometry
torch.set_num_threads(1); cv2.setNumThreads(1)
LC=['stomach-pregnant-incr','measure-waist-circ-incr','measure-hips-circ-incr','l-upperleg-fat-incr','r-upperleg-fat-incr','l-upperarm-fat-incr','r-upperarm-fat-incr','measure-thigh-circ-incr','torso-scale-depth-incr']
M=anny.Anny(local_changes=LC).to(dtype=torch.float32); AN=Anthropometry(M); F=M.faces.numpy()
BI={n:i for i,n in enumerate(M.bone_labels)}
def rot(ax,deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); R=np.eye(4,dtype=np.float32)
    i,j=[(1,2),(2,0),(0,1)][ax]; R[i,i]=c;R[j,j]=c;R[i,j]=-s;R[j,i]=s; return torch.tensor(R)
def body(ph,arm=15,leg=0,elbow=35,fat=None):
    lc={k:torch.tensor([float((fat or {}).get(k,0.))]) for k in LC}
    P=torch.eye(4)[None,None].repeat(1,M.bone_count,1,1)
    P[0,BI['upperarm01.L']]=rot(1,arm); P[0,BI['upperarm01.R']]=rot(1,-arm)
    P[0,BI['lowerarm01.L']]=rot(0,elbow); P[0,BI['lowerarm01.R']]=rot(0,elbow)
    P[0,BI['upperleg01.L']]=rot(1,leg); P[0,BI['upperleg01.R']]=rot(1,-leg)
    kw={k:torch.tensor([float(ph.get(k,.5))]) for k in M.phenotype_labels}
    with torch.no_grad():
        o=M(pose_parameters=P,phenotype_kwargs=kw,local_changes_kwargs=lc); r=M(phenotype_kwargs=kw,local_changes_kwargs=lc,pose_parameters=torch.eye(4)[None,None].repeat(1,M.bone_count,1,1))
        a=AN(r['vertices'])
    return o['vertices'][0].numpy(),{k:float(v) for k,v in a.items()}
def render(V,yaw,dist=2.8,camh=1.0,tilt=0.0,fov=65,size=(1280,960),bg=None,seed=0,colors=None):
    """Feet at z=0, x sideways, camera looks along +y. Returns picture and the true mask."""
    rng=np.random.default_rng(seed); h,w=size
    a=np.radians(yaw); c,s=np.cos(a),np.sin(a); R=np.array([[c,-s,0],[s,c,0],[0,0,1]])
    X=(V-[V[:,0].mean(),V[:,1].mean(),V[:,2].min()])@R.T
    Y=X[:,1]+dist; Z=X[:,2]-camh; t=np.radians(tilt); y=Y*np.cos(t)+Z*np.sin(t); z=-Y*np.sin(t)+Z*np.cos(t)
    f=(h/2)/np.tan(np.radians(fov/2)); u=w/2+f*X[:,0]/y; v=h/2-f*z/y
    p=np.stack([u,v],1); tri=X[F]; n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    L=np.array([.4,-.8,.5]);L/=np.linalg.norm(L); sh=np.clip(np.abs(n@L),0,1)*.6+.4
    rel=(V[F].mean(1)[:,2]-V[:,2].min())/np.ptp(V[:,2]); ax=np.abs(V[F].mean(1)[:,0]-V[:,0].mean())/np.ptp(V[:,2])
    skin,sh1,sh2=colors if colors is not None else (np.array([140,170,215]),np.array([60,50,45]),np.array([120,60,40]))
    col=np.where(((rel>.36)&(rel<.56)&(ax<.13))[:,None],sh1,np.where(((rel>=.56)&(rel<.82)&(ax<.115))[:,None],sh2,skin))
    img=bg.copy() if bg is not None else np.full((h,w,3),150,np.uint8); mask=np.zeros((h,w),np.uint8)
    q=np.round(p[F]*16).astype(np.int32)
    for i in np.argsort(-y[F].mean(1)):
        cv2.fillConvexPoly(img,q[i],(col[i]*sh[i]).tolist(),cv2.LINE_8,4)
    for k in q: cv2.fillConvexPoly(mask,k,255,cv2.LINE_8,4)
    img=cv2.GaussianBlur(img,(3,3),.7).astype(np.int16)+rng.normal(0,4,(h,w,1)).astype(np.int16)
    return np.clip(img,0,255).astype(np.uint8),mask
