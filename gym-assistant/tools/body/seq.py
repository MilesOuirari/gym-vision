import sys; k=int(sys.argv[1]); sys.argv=['x',str(100+k),'0','turn','same','wall']; exec(open('src/ev.py').read())
import struct
MV=Interpreter('/home/user/hand-tracker-/gym-assistant/app/src/main/assets/models/movenet_thunder_fp16.tflite',num_threads=1);MV.allocate_tensors();mi=MV.get_input_details()[0];mo=MV.get_output_details()[0]
W0,H0=960,1280
def cut(img,c,n,interp=cv2.INTER_LINEAR):
    l,t,s=c; im=img; 
    while s>=2*n: im=cv2.resize(im,(im.shape[1]//2,im.shape[0]//2),interpolation=cv2.INTER_AREA); l,t,s=l/2,t/2,s/2
    a=n/s; return cv2.warpAffine(im,np.array([[a,0,-l*a],[0,a,-t*a]]),(n,n),flags=interp)[:,:,::-1]
def full(): return ((W0-1280)/2,0.,1280.)
def movenet(img,c):
    MV.set_tensor(mi['index'],cut(img,c,256)[None].astype(mi['dtype']));MV.invoke();o=MV.get_tensor(mo['index']).reshape(17,3)
    return np.stack([c[0]+o[:,1]*c[2],c[1]+o[:,0]*c[2],o[:,2]],1)
def follow(p):
    cx,cy=(p[11,:2]+p[12,:2])/2; vis=lambda i:p[i,2]>=.3
    if not (vis(11) or vis(12)) or not (vis(5) or vis(6)): return full()
    tr=max(max(abs(p[j,0]-cx),abs(p[j,1]-cy)) for j in (5,6,11,12)); br=max([max(abs(q[0]-cx),abs(q[1]-cy)) for q in p if q[2]>=.3])
    half=max(tr*1.9,br*1.2); half=min(half,max(cx,W0-cx,cy,H0-cy))
    return full() if half<=0 or half>640 else (cx-half,cy-half,2*half)
rng=np.random.default_rng(7+k//2)
ph=dict(gender=float(k//2),age=.7,weight=.8,muscle=.55,height=.5,proportions=.5); f=[1.0,.3][k%2]
cam=dict(dist=2.6*rng.normal(1,.02),camh=.95,tilt=1.,bg=bgd('wall'),colors=cols())
V,a=body(ph,arm=15,fat=fat(f)); V2,_=body(ph,arm=-45,fat=fat(f)); cm=a['height']*100
sp=np.cumsum(1+.3*np.sin(np.linspace(0,6.28,30)+k)); ya=np.concatenate([np.zeros(11),np.zeros(4),sp/sp[-1]*372]); arm=[0]*11+[1]*34
crop=full(); out=open(f'seq{k}.bin','wb'); out.write(struct.pack('>ffffi',cm,a['mass'],a['waist_circumference']*100,0,len(ya))); sh=[]
for i,(y,u) in enumerate(zip(ya,arm)):
    im,_=render(V2 if u else V,y+rng.normal(0,.3),seed=i,**cam); p=movenet(im,crop); crop=follow(p)
    I.set_tensor(inp['index'],(cut(im,crop,256).astype(np.float32)/255)[None]);I.invoke();lo=I.get_tensor(oi).reshape(-1)
    out.write(struct.pack('>q',1000+i*(420 if i<11 else 430))); out.write(struct.pack('>3f',*crop)); out.write(p.astype('>f4').tobytes()); out.write(np.round(255/(1+np.exp(-np.clip(lo,-8,8)))).astype(np.uint8).tobytes())
    sh.append((int(y),round(abs(p[5,0]-p[6,0])/abs(p[5:7,1].mean()-p[11:13,1].mean()),2),round(float(p[0,2]),2)))
    if i in (0,20,24): cv2.imwrite(f'seq{k}-{i}.png',cv2.resize(im,None,fx=.3,fy=.3))
print(k,cm,a['mass'],a['waist_circumference'])
