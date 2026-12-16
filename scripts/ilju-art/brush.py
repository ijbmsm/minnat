import numpy as np
from PIL import Image, ImageDraw

def smooth(e0,e1,x):
    t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)

def bezier(p, t):
    p0,p1,p2,p3 = [np.array(q,float) for q in p]
    u=1-t
    return (u**3)[:,None]*p0 + (3*u*u*t)[:,None]*p1 + (3*u*t*t)[:,None]*p2 + (t**3)[:,None]*p3

def noise1(n, scale, rng):
    k = int(n/scale)+3; v = rng.random(k); x = np.arange(n)/scale
    i = np.floor(x).astype(int); f = x-i; f=f*f*(3-2*f)
    return v[i]*(1-f)+v[i+1]*f

def stroke(w, h, ctrl, width, seed, ss=2, lanes=170, n=360, dry_from=0.5, press=0.06, lift=0.55):
    rng = np.random.default_rng(seed)
    W,H = w*ss, h*ss
    t = np.linspace(0,1,n)
    P = bezier(ctrl, t)*ss
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T,axis=1,keepdims=True)
    N = np.stack([-T[:,1], T[:,0]],1)
    prof = (smooth(0.0,press,t)*0.6+0.4)*(1-0.6*smooth(lift,1.0,t))
    half = prof*width*ss/2
    edgeA = 1 + 0.08*(noise1(n, 6, rng)-0.5) + 0.05*(noise1(n,1.5,rng)-0.5)
    edgeB = 1 + 0.08*(noise1(n, 6, rng)-0.5) + 0.05*(noise1(n,1.5,rng)-0.5)
    os_ = np.linspace(-1,1,lanes+1)
    Timg = Image.new('I',(W,H),0); Oimg = Image.new('I',(W,H),0)
    dT = ImageDraw.Draw(Timg); dO = ImageDraw.Draw(Oimg)
    for l in range(lanes):
        o0,o1 = os_[l], os_[l+1]
        def off(o, k):
            e = edgeA[k] if o<0 else edgeB[k]
            return P[k] + N[k]*o*half[k]*(e if abs(o)>0.6 else 1)
        for k in range(n-1):
            poly=[tuple(off(o0,k)),tuple(off(o1,k)),tuple(off(o1,k+1)),tuple(off(o0,k+1))]
            dT.polygon(poly, fill=k+1); dO.polygon(poly, fill=l+1)
    Ti = np.asarray(Timg).astype(np.float64); Oi = np.asarray(Oimg).astype(np.float64)
    inside = Ti>0
    tt = (Ti-1)/(n-1); oo = (Oi-1)/(lanes-1)*2-1
    li = np.clip(Oi.astype(int)-1,0,lanes-1)
    lane_load = rng.uniform(0.0,1.0,lanes)
    lane_load = np.convolve(lane_load, np.ones(3)/3, 'same')
    G = 240
    gapn = np.stack([noise1(G, rng.uniform(4,12), rng) for _ in range(lanes)])
    gi = np.clip((tt*(G-1)).astype(int),0,G-1)
    dry = smooth(dry_from-0.35*np.abs(oo), 1.05, tt)
    # a bristle keeps ink while its load beats the dryness; gaps open where the paper grabs
    keep = lane_load[li]*0.75 + gapn[li,gi]*0.45
    a = smooth(dry-0.06, dry+0.06, keep)
    a = np.clip(a,0,1)
    tone = 0.84 + 0.16*lane_load[li]   # subtle lane tone, darker bristles
    a = a*tone*inside
    im = Image.fromarray((a*255).astype(np.uint8)).resize((w,h), Image.LANCZOS)
    return np.asarray(im).astype(np.float64)/255
