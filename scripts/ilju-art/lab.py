"""사주 디자인 실험실(/lab/saju)용 그림 — 한지 결, 오행 담채 원, 빈 붓 원(엔소), 마른 붓 획.
   uv run --with numpy --with pillow python scripts/ilju-art/lab.py   →  public/saju/sumuk/"""
import os, sys, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fbm import warp, fbm
from brush import stroke

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'saju', 'sumuk')
os.makedirs(OUT, exist_ok=True)
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
def blur(a, r):
    im = Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float64)/255
def save_rgba(rgb, a, name):
    arr = np.dstack([np.clip(rgb,0,1), np.clip(a,0,1)[...,None]])
    Image.fromarray((arr*255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name), optimize=True)

WASH = {'wood':'#2f6f58','fire':'#b8392a','earth':'#b9862c','metal':'#8f8a7c','water':'#232c3a'}
INK = hexc('#1c1815')

def paper(n=560, seed=7):
    """한지 결 — 얼룩 + 가로 섬유 + 티. 거울처럼 이어 붙여 이음매가 없다"""
    rng=np.random.default_rng(seed); tab=rng.random((256,256))
    ys,xs=np.mgrid[0:n,0:n].astype(np.float64)
    mott = fbm(xs/n*4, ys/n*4, tab, 5)
    fib = fbm(xs/n*90, ys/n*14, tab, 3)
    fib2 = fbm(xs/n*10+3, ys/n*70+5, tab, 3)
    col = np.ones((n,n,3))*hexc('#f3eee3')
    col *= (0.955 + 0.07*mott)[...,None]
    col *= (0.982 + 0.034*fib)[...,None]
    col *= (0.99 + 0.018*fib2)[...,None]
    # 섬유 티: 드문드문 짙은 실
    spk = fbm(xs/n*160, ys/n*40, tab, 2)
    col -= (smooth(0.80,0.86,spk)*0.05)[...,None]
    col += (rng.random((n,n))[...,None]-0.5)*0.018
    im = Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8))
    big = Image.new('RGB',(n*2,n*2))
    big.paste(im,(0,0)); big.paste(im.transpose(Image.FLIP_LEFT_RIGHT),(n,0))
    big.paste(im.transpose(Image.FLIP_TOP_BOTTOM),(0,n)); big.paste(im.transpose(Image.ROTATE_180),(n,n))
    big.save(os.path.join(OUT,'paper.jpg'), quality=86, optimize=True, progressive=True)

def disc(el, seed, n=420):
    """담채 원 — 물이 고인 가장자리가 짙고 안쪽은 얼룩진다"""
    wash = hexc(WASH[el])
    ys,xs=np.mgrid[0:n,0:n].astype(np.float64)
    f,q,rx,ry = warp(n,n,seed,scale=2.6)
    R = n*0.40
    dist = np.sqrt((xs-n/2)**2+(ys-n/2)**2)/R + (f-0.5)*0.20 + (rx-0.5)*0.05
    body = smooth(1.04,0.93,dist)
    rim = np.exp(-((dist-0.955)/0.04)**2)
    tone = 0.70 + 0.30*smooth(0.25,0.85,q)
    pool = 0.82 + 0.18*smooth(0.3,0.9,rx)
    a = np.clip(body*0.90*tone*pool + rim*0.30*body, 0, 0.97)
    a = np.clip(a + blur(a, 5)*0.15*(1-a), 0, 0.97)      # 번짐
    dark = (rim*0.35 + (1-tone)*0.25)[...,None]
    rgb = wash*(1-dark) + INK*dark*0.6
    rng=np.random.default_rng(seed+1)
    rgb = rgb + (rng.random((n,n))[...,None]-0.5)*0.04
    save_rgba(rgb, a, f'disc-{el}.png')

def enso(seed=31, n=420):
    """빈 붓 원 — 없는 기운 자리. 한 번에 돌린 마른 붓, 끝이 갈라지고 닫히지 않는다"""
    rng=np.random.default_rng(seed); tab=rng.random((256,256))
    ys,xs=np.mgrid[0:n,0:n].astype(np.float64)
    dx,dy = xs-n/2, ys-n/2
    th = (np.arctan2(dy,dx) + np.pi*0.62) % (2*np.pi) / (2*np.pi)     # 0=붓 댄 곳 → 1=뗀 곳
    f,q,rx,ry = warp(n,n,seed,scale=2.2)
    r = np.sqrt(dx*dx+dy*dy)/(n*0.36) + (f-0.5)*0.05
    width = 0.085*(0.75+0.5*smooth(0.0,0.08,th))*(1-0.55*smooth(0.55,1.0,th))
    band = smooth(1.0,0.72,np.abs(r-1.0)/width)
    bristle = fbm(th*6, r*46, tab, 3)
    dry = smooth(0.35,1.0,th)
    keep = smooth(dry*0.62-0.05, dry*0.62+0.05, bristle)
    a = band*keep*smooth(0.985,0.93,th)*smooth(0.0,0.012,th)
    a = np.clip(a*0.92 + blur(a,2.5)*0.12, 0, 0.95)
    rgb = np.ones((n,n,3))*INK
    save_rgba(rgb, a, 'enso.png')

def brush_line(name, w, h, seed, width, dry_from=0.5, color=INK, wobble=0.10):
    y=h/2
    ctrl=[(0.02*w,y),(0.33*w,y-wobble*h),(0.66*w,y+wobble*h),(0.99*w,y-0.04*h)]
    A = stroke(w,h,ctrl,width,seed,dry_from=dry_from)
    A = np.clip(A + blur(A,1.5)*0.15*(1-A),0,0.96)
    save_rgba(np.ones((h,w,3))*color, A, name)

def seal_grain(n=240, seed=5):
    """도장 찍힌 결 — 인주가 덜 묻은 자리 (도장 위에 종이색으로 얹는다)"""
    rng=np.random.default_rng(seed); tab=rng.random((256,256))
    ys,xs=np.mgrid[0:n,0:n].astype(np.float64)
    g = fbm(xs/n*9, ys/n*9, tab, 4); s = fbm(xs/n*60, ys/n*60, tab, 2)
    a = smooth(0.60,0.72,g)*0.55 + smooth(0.70,0.80,s)*0.5
    edge = np.minimum.reduce([xs,ys,n-1-xs,n-1-ys])/n
    a = np.clip(a + smooth(0.05,0.0,edge + (g-0.5)*0.06)*0.9, 0, 1)
    save_rgba(np.ones((n,n,3))*hexc('#f3eee3'), a, 'seal-grain.png')

if __name__=='__main__':
    paper()
    for i,el in enumerate(['wood','fire','earth','metal','water']): disc(el, 40+i*7)
    enso()
    brush_line('stroke-long.png', 1400, 90, 3, 30, dry_from=0.42)
    brush_line('stroke-short.png', 520, 70, 9, 26, dry_from=0.30, wobble=0.14)
    brush_line('stroke-red.png', 520, 70, 12, 22, dry_from=0.35, color=hexc('#b3261e'), wobble=0.12)
    seal_grain()
    print(sorted(os.listdir(OUT)))
