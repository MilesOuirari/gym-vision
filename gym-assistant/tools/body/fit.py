import json,glob,numpy as np,sys
R=[json.loads(l) for f in sorted(glob.glob(sys.argv[1]+'?.txt')) for l in open(f) if l.startswith('{"kind')]
rng=np.random.default_rng(0)
def angles(yaw):
    """What the shoulders give: when 45, 135, 225 and 315 degrees are passed, each a few degrees off."""
    t=np.arange(len(yaw)); at=[np.interp(a+rng.normal(0,6),yaw,t) for a in (45,135,225,315)]
    return np.where(t<at[0],np.nan,np.where(t>at[3],np.nan,np.interp(t,at,[45,135,225,315])))
def turn(s):
    w=np.array(s['wf']); th=np.radians(angles(np.array(s['yaw']))); ok=~np.isnan(th); w=w[ok]; th=th[ok]
    X=np.stack([np.ones(len(th)),np.cos(2*th),np.sin(2*th),np.cos(4*th),np.sin(4*th)],1); keep=np.ones(len(th),bool)
    for _ in range(3):
        c=np.linalg.lstsq(X[keep],w[keep],rcond=None)[0]; e=np.sqrt(((w-X@c)[:,53:69]**2).mean(1)); keep=e<=max(1.,2.5*np.median(e))
    return c[0], np.sqrt((e[keep]**2).mean()), 1-keep.mean()
if __name__=='__main__':
    X=[];Y=[];Z=[]
    for r in sorted(R,key=lambda r:r['kind']):
        a,b=turn(r['a']),turn(r['b']); v=lambda c:((np.pi*c[53:69])**2).sum(); l=lambda c:(c[32:46]**2).sum()
        X.append([np.log(v(b[0])/v(a[0])),np.log(l(b[0])/l(a[0]))]);Y.append(np.log(r['b']['kg']/r['a']['kg']));Z.append((r['kind'],max(a[1],b[1]),r['a']['kg'],np.pi*(b[0]-a[0])[59:65].mean()-(r['b']['waist0']-r['a']['waist0'])))
    X=np.array(X);Y=np.array(Y);q=np.array([z[1] for z in Z]);kg=np.array([z[2] for z in Z]);we=np.array([z[3] for z in Z]); good=q<float(sys.argv[2])
    for cols in ([0],[0,1]):
        A=X[good][:,cols]; w=np.ones(len(A))
        for _ in range(20): c=np.linalg.lstsq(A*w[:,None],Y[good]*w,rcond=None)[0]; w=1/np.sqrt(np.maximum(abs(Y[good]-A@c),.01))
        e=kg*(np.exp(X[:,cols]@c)-np.exp(Y)); print(cols,c.round(2),'good %d of %d: sd %.2f med %.2f max %.1f'%(good.sum(),len(q),e[good].std(),np.median(abs(e[good])),abs(e[good]).max()))
    for z,ee in sorted(zip(Z,e),key=lambda x:x[0][1]): print(z[0],'q %.2f kg err %.1f waist err %.1f'%(z[1],ee,z[3]))
