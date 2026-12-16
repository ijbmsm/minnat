import sys, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, __import__('os').path.dirname(__file__))
from fbm import warp, fbm
from brush import stroke

def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
WASH={'wood':'#3f7d52','fire':'#c8361f','earth':'#c08a2e','metal':'#8e98a6','water':'#2c4f8f'}
PAPER='#efe7d5'; INK='#191412'

def blur(a, r):
    im = Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float64)/255

def render(w,h,seed,el,out,fmt):
    paper,wash,ink = hexc(PAPER),hexc(WASH[el]),hexc(INK)
    rng=np.random.default_rng(seed); tab=rng.random((256,256))
    ys,xs=np.mgrid[0:h,0:w].astype(np.float64); m=max(w,h)
    mott = fbm(xs/m*5, ys/m*5, tab, 5)
    fib = fbm(xs/m*120, ys/m*18, tab, 3)
    col = np.ones((h,w,3))*paper
    col *= (0.955 + 0.065*mott)[...,None]
    col *= (0.985 + 0.03*fib)[...,None]
    j = lambda a: rng.uniform(-a,a)
    if fmt=='story': cx,cy,R = (0.74+j(.02))*w, (0.30+j(.02))*h, 0.23*w
    else: cx,cy,R = (0.20+j(.03))*w, (0.42+j(.04))*h, 0.30*h
    f,q,rx,ry = warp(w,h,seed+3,scale=2.4)
    dist = np.sqrt((xs-cx)**2+(ys-cy)**2)/R + (f-0.5)*0.22
    disc = smooth(1.03,0.90,dist)
    rim = np.exp(-((dist-0.97)/0.035)**2)*0.28
    tone = 0.72+0.28*smooth(0.25,0.85,q)
    a = np.clip(disc*0.82*tone + rim*smooth(0.5,1.1,dist+0.2),0,0.95)
    col = col*(1-a[...,None]) + (col*wash)*a[...,None]
    # sweeping dry brush stroke
    if fmt=='story':
        y0 = (0.60+j(.03))*h
        ctrl=[(0.05*w, y0), (0.32*w, y0-0.10*h+j(.03)*h), (0.62*w, y0+0.06*h+j(.03)*h), (1.02*w, y0-0.08*h)]
        width = 0.13*h
    else:
        y0 = (0.80+j(.03))*h
        ctrl=[(0.02*w, y0), (0.18*w, y0-0.14*h), (0.36*w, y0+0.04*h), (0.58*w, y0-0.12*h)]
        width = 0.17*h
    A = stroke(w,h,ctrl,width,seed+11, dry_from=0.45)
    bleed = blur(A, 3*m/1350)*0.18
    A = np.clip(A + bleed*(1-A), 0, 0.96)
    col = col*(1-A[...,None]) + ink*A[...,None]
    col += (rng.random((h,w))[...,None]-0.5)*0.022
    Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save(out, quality=88, optimize=True, progressive=True)

if __name__=='__main__':
    render(int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5],sys.argv[6])
