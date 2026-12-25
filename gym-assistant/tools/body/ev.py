import sys; from lib import *; from meas import *; import json
from ai_edge_litert.interpreter import Interpreter
seed=int(sys.argv[1]); n=int(sys.argv[2]); mode=sys.argv[3]; same='same' in sys.argv; TR='truth' in sys.argv; WALL='wall' in sys.argv; rng=np.random.default_rng(seed)
I=Interpreter('/home/user/hand-tracker-/gym-assistant/app/src/main/assets/models/pose_outline_full.tflite',num_threads=1);I.allocate_tensors()
inp=I.get_input_details()[0]; oi=[o['index'] for o in I.get_output_details() if np.prod(o['shape'])==65536][0]
def outline(img,mask):
    ys,xs=np.where(mask>0); H=np.ptp(ys); half=.576*H*rng.uniform(.97,1.05); cx=(xs.min()+xs.max())/2+rng.normal(0,.01)*H; cy=ys.max()-.52*H
    k=128/half; T=np.array([[k,0,(half-cx)*k],[0,k,(half-cy)*k]])
    c=cv2.warpAffine(img,T,(256,256),flags=cv2.INTER_LINEAR if k>.5 else cv2.INTER_AREA)[:,:,::-1].astype(np.float32)/255
    I.set_tensor(inp['index'],c[None]);I.invoke();return I.get_tensor(oi).reshape(256,256).copy()
def tf(mask):
    ys,xs=np.where(mask>0); H=np.ptp(ys); half=.576*H; k=128/half
    return np.array([[k,0,(half-(xs.min()+xs.max())/2)*k],[0,k,(half-ys.max()+.52*H)*k]]),(256,256)
bgs=sorted(glob.glob('../ml/oi/im/*.jpg'))
def bgd(kind):
    if kind=='busy':
        b=cv2.imread(bgs[rng.integers(len(bgs))]); s=max(1280/b.shape[0],960/b.shape[1]); return cv2.resize(b,None,fx=s,fy=s)[:1280,:960].copy()
    a,b=rng.uniform(60,235,(2,3)); y=np.linspace(0,1,1280)[:,None,None]; im=np.broadcast_to(a*(1-y)+b*y,(1280,960,3)).copy()
    f=rng.integers(850,1100); im[f:]=rng.uniform(50,200,3); return im.astype(np.uint8)
def cols():
    return (np.array(rng.choice([[140,170,215],[90,120,170],[60,80,120],[40,55,85]])),rng.uniform(15,230,3),rng.uniform(15,230,3))
def fat(f): return {'stomach-pregnant-incr':.3*f,'measure-waist-circ-incr':.6*f,'measure-hips-circ-incr':.5*f,'l-upperleg-fat-incr':.6*f,'r-upperleg-fat-incr':.6*f,'l-upperarm-fat-incr':.5*f,'r-upperarm-fat-incr':.5*f,'torso-scale-depth-incr':.3*f}
def session(ph,f,kind,near=None):
    truth=TR
    cam=dict(dist=near['dist']*rng.normal(1,.03),camh=near['camh']+rng.normal(0,.04),tilt=near['tilt']+rng.normal(0,.7),bg=near['bg'],colors=cols()) if near and same else dict(dist=rng.uniform(2.3,3.4),camh=rng.uniform(.6,1.2),tilt=rng.normal(0,2),bg=bgd(kind),colors=cols())
    V,a=body(ph,arm=(-45 if 'up' in sys.argv else 15)+rng.normal(0,5),elbow=35+rng.normal(0,5),fat=fat(f)); cm=a['height']*100
    session.cam=cam; r={'kg':a['mass'],'waist0':a['waist_circumference']*100,'cm':cm}
    def lv(yaw,V=V):
        im,mask=render(V,yaw,seed=int(rng.integers(1e9)),**cam)
        if truth: return levels(np.where(cv2.warpAffine(mask,*tf(mask),flags=cv2.INTER_AREA)/64.-2),cm)
        return levels(outline(im,mask),cm)
    if mode=='pair': r.update(sizes(lv(rng.normal(0,5)),lv(90+rng.normal(0,6))))
    if mode=='many':
        F=[lv(rng.normal(0,6)) for _ in range(5)]; Q=[lv(90+rng.normal(0,8)) for _ in range(5)]
        if any(x is None for x in F+Q): return None
        md=lambda L:(np.median([x[0] for x in L],0),np.median([x[1] for x in L],0))
        r.update(sizes(md(F),md(Q)))
    if mode=='turn':
        V2,_=body(ph,arm=-45,elbow=35,fat=fat(f)); sp=np.cumsum(1+.35*np.sin(np.linspace(0,6.28,24)+rng.uniform(0,6))); ya=sp/sp[-1]*360
        L=[lv(y,V2) for y in ya]; r['yaw']=[round(float(y),1) for y,x in zip(ya,L) if x is not None]; L=[x for x in L if x is not None]; W=np.array([x[0] for x in L]); G=np.array([x[1] for x in L])
        r['ser']=[[round(float(x[a:b].mean()),2) for x in G] for a,b in ((59,65),(53,59),(65,69))]; r['wf']=[[round(float(v),2) for v in x] for x in G]
        m=W.mean(0); q=lambda a,b: np.pi*np.mean(m[a:b])
        r.update(waist=q(59,65),hip=np.pi*np.mean(G.mean(0)[51:55]),belly=q(55,60),thigh=np.pi*np.mean(G.mean(0)[36:42])/2,trunk=sum(q(i,i+1)**2/4/np.pi for i in range(53,69)),legs=sum((np.pi*G.mean(0)[i]/2)**2/4/np.pi*2 for i in range(32,46)))
    return r
for i in range(n):
    ph=dict(gender=float(rng.integers(2)),age=rng.uniform(.6,.85),weight=rng.uniform(.4,1),muscle=rng.uniform(.4,.7),height=rng.uniform(.3,.65),proportions=rng.uniform(.4,.6)); kind='wall' if WALL else ['wall','busy'][i%2]
    f=rng.uniform(.3,1.2); g=max(0,f-rng.choice([0,.15,.3,.6,.9]))
    try:
        a=session(ph,f,kind); b=session(ph,g,kind,session.cam)
        if a and b: print(json.dumps(dict(kind=kind,g=ph['gender'],a=a,b=b)),flush=True)
        else: print('{"fail":1}')
    except Exception as e: print('{"fail":1}'); print(repr(e),file=sys.stderr)
