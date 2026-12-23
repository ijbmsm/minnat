"""수묵 동물 12종의 파생 그림 — public/saju/sumuk/ink-<이름>.webp 에서 만든다.
   1) 오행 담채: 옅은 먹(물로 푼 자리)만 오행 색으로 물들이고 짙은 선은 먹 그대로 → tint/<오행>-<이름>.webp (560px)
   2) 작은 그림: 20~48px 로 줄여도 뭉개지지 않게 진하기를 올린 실루엣 → s/<이름>.webp (128px)
   3) 목록용: m/<이름>.webp (360px)
   uv run --with numpy --with pillow python scripts/ilju-art/lab_variants.py [확인용시트.jpg]"""
import os, sys, numpy as np
from PIL import Image, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'saju', 'sumuk')
NAMES = ['rat','ox','tiger','rabbit','dragon','snake','horse','sheep','monkey','rooster','dog','pig']
WASH = {'wood':'#2f7a5c','fire':'#c23b2a','earth':'#c08a22','metal':'#8d8676','water':'#22344f'}
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
for d in ('tint','s','m'): os.makedirs(os.path.join(OUT,d), exist_ok=True)

def load(name, size):
    im = Image.open(os.path.join(OUT, f'ink-{name}.webp')).convert('RGBA').resize((size,size), Image.LANCZOS)
    a = np.asarray(im).astype(np.float64)/255
    return a[...,:3], a[...,3]

def tint(name, el):
    rgb, al = load(name, 560)
    c = hexc(WASH[el])
    red = smooth(0.18,0.4, rgb[...,0]-np.maximum(rgb[...,1],rgb[...,2]))          # 원래 붉은 점은 그대로
    line = smooth(0.50,0.86, al)                                                  # 짙은 선 = 먹
    col = c[None,None,:]*(1-line[...,None]) + rgb*line[...,None]
    col = col*(1-red[...,None]) + rgb*red[...,None]
    # 옅은 자리는 색이 살도록 조금 더 진하게, 몸통 안쪽에 아주 옅은 물 번짐을 깐다
    body = np.asarray(Image.fromarray((np.clip(al*3,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))).astype(np.float64)/255
    a2 = np.clip(al*(1+0.35*(1-line)) + smooth(0.45,0.9,body)*0.16*(1-al), 0, 1)
    base = np.where((al>0.02)[...,None], col, c[None,None,:])
    arr = np.dstack([np.clip(base,0,1), a2[...,None]])
    Image.fromarray((arr*255).astype(np.uint8),'RGBA').save(os.path.join(OUT,'tint',f'{el}-{name}.webp'), quality=84, method=6)

def small(name):
    rgb, al = load(name, 512)
    a2 = np.clip(smooth(0.06,0.55,al)*1.05, 0, 1)                                 # 옅은 먹도 또렷하게
    arr = np.dstack([rgb*0.85, a2[...,None]])
    im = Image.fromarray((np.clip(arr,0,1)*255).astype(np.uint8),'RGBA')
    bbox = im.getbbox(); side = max(bbox[2]-bbox[0], bbox[3]-bbox[1]) + 16        # 여백을 잘라 꽉 차게
    cx, cy = (bbox[0]+bbox[2])//2, (bbox[1]+bbox[3])//2
    im = im.crop((cx-side//2, cy-side//2, cx-side//2+side, cy-side//2+side)).resize((128,128), Image.LANCZOS)
    im.save(os.path.join(OUT,'s',f'{name}.webp'), quality=88, method=6)

def mid(name):
    Image.open(os.path.join(OUT, f'ink-{name}.webp')).convert('RGBA').resize((360,360), Image.LANCZOS).save(os.path.join(OUT,'m',f'{name}.webp'), quality=84, method=6)

for n in NAMES:
    small(n); mid(n)
    for el in WASH: tint(n, el)

if len(sys.argv) > 1:
    bg = Image.open(os.path.join(OUT,'paper.jpg')).convert('RGBA').resize((1300,1300)).crop((0,0,1300,1010))
    for j, n in enumerate(['dog','tiger','dragon','rooster','rabbit']):
        for i, el in enumerate(WASH):
            bg.alpha_composite(Image.open(os.path.join(OUT,'tint',f'{el}-{n}.webp')).resize((230,230)), (20+i*255, 8+j*178) if False else (10+i*258, j*182-8))
    x = 20
    for n in NAMES:
        bg.alpha_composite(Image.open(os.path.join(OUT,'s',f'{n}.webp')).resize((44,44)), (x, 930)); x += 60
    x += 30
    for n in NAMES:
        bg.alpha_composite(Image.open(os.path.join(OUT,'s',f'{n}.webp')).resize((24,24)), (x, 940)); x += 34
    bg.convert('RGB').save(sys.argv[1], quality=86)
print('ok')
