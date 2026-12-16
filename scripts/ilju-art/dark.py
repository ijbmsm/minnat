import os
import sys, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fbm import warp

def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def mix(a,b,t): return a*(1-t[...,None]) + b*t[...,None]
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)

PAL = {  # bg, deep, mid, bright, seam
 'fire': ('#0a0807','#3d0a0a','#b8321f','#ff9152','#ffd9a8'),
 'wood': ('#060908','#0c2a1d','#2a7a50','#8fe0a6','#e2ffd8'),
 'earth': ('#0a0907','#332409','#a4762a','#f2c46b','#fff0c8'),
 'metal': ('#08090b','#1f232b','#7f8898','#e6ecf5','#ffffff'),
 'water': ('#05070c','#0a1838','#2a55a6','#7fb0ff','#dbe8ff'),
}
GAM=float(os.environ.get('GAM','1.4')); ALPHA=float(os.environ.get('ALPHA','1.0')); SEAM=float(os.environ.get('SEAM','0.38'))
def render(w,h,seed,el,out, mass='top'):
    bg,deep,mid,bright,seam = [hexc(c) for c in PAL[el]]
    f,q,rx,ry = warp(w,h,seed,scale=1.7)
    ys = np.mgrid[0:h,0:w][0]/h
    xs = np.mgrid[0:h,0:w][1]/w
    # ink density: warped field, pushed toward the upper area
    d = f*1.25 + 0.35*q - 0.55
    if mass=='top': d = d + 0.55*(1-smooth(0.15,0.78,ys)) - 0.35*smooth(0.55,0.95,ys)
    elif mass=='left': d = d + 0.6*(1-smooth(0.15,0.55,xs)) - 0.45*smooth(0.4,0.8,xs)
    ink = smooth(0.05,0.75,d)
    col = mix(bg, deep, ink)
    col = mix(col, mid, smooth(0.35,0.9,d)*smooth(0.3,0.9,q))
    col = mix(col, bright, smooth(0.75,1.15,d)*smooth(0.55,1.0,rx)*0.8)
    # 담묵: 같은 결을 물에 풀어 투명하게. 짙은 곳은 남기고 얇은 곳은 바탕이 비친다
    L = (col-bg).max(axis=2)
    gray = np.repeat(col.mean(axis=2, keepdims=True), 3, axis=2)
    col = col*0.8 + gray*0.2
    wisp = 0.55 + 0.45*smooth(0.3,0.8,rx)
    alpha = np.clip(smooth(0.05,0.75,L)**GAM * wisp * ALPHA, 0, 1)
    col = mix(bg, col, alpha)
    # light seam: thin contour of the field, chromatic split
    out_c = col.copy()
    gy, gx = np.gradient(d)
    g = np.sqrt(gx*gx+gy*gy)*max(w,h)
    px = (d-0.42)/np.maximum(g,1e-3)*max(w,h)   # signed distance to the ink edge, in pixels
    sc = max(w,h)/1080
    fade = smooth(0.35,0.8,rx) * np.exp(-((d-0.42)/0.05)**2) * SEAM
    core = np.exp(-(px/(1.3*sc))**2)
    glow = np.exp(-(np.abs(px)/(14*sc)))
    out_c += (core*fade*0.7)[...,None]*seam
    out_c += (glow*fade*0.22)[...,None]*bright
    # fine grain
    rng = np.random.default_rng(seed+1)
    out_c += (rng.random((h,w))[...,None]-0.5)*0.035
    # vignette
    vx = (xs-0.5); vy=(ys-0.5)
    out_c *= (1-0.35*smooth(0.25,0.75,np.sqrt(vx*vx+vy*vy)))[...,None]
    Image.fromarray((np.clip(out_c,0,1)*255).astype(np.uint8)).save(out, quality=90)

if __name__=='__main__':
    render(int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5], sys.argv[6] if len(sys.argv)>6 else 'top')
