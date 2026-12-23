"""종이 바탕에 그린 먹 그림에서 종이를 걷어 낸다 (투명 배경) — 우리 한지 결 위에 그대로 얹으려고.
   종이색은 네 귀퉁이에서 재고, 그보다 어두운 만큼을 먹의 진하기(알파)로 본다.
   uv run --with numpy --with pillow python scripts/ilju-art/lab_cutout.py <원본.png> <이름> [앞말]  →  public/saju/sumuk/<앞말><이름>.webp (앞말 기본 ink-, 소품은 art-)"""
import os, sys, numpy as np
from PIL import Image
src, name = sys.argv[1], sys.argv[2]
PREFIX = sys.argv[3] if len(sys.argv) > 3 else 'ink-'   # 소품은 art-
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'saju', 'sumuk')
im = Image.open(src).convert('RGB')
im.thumbnail((900, 900), Image.LANCZOS)   # 긴 변 900, 비율은 그대로 (가로 그림도 있다)
a = np.asarray(im).astype(np.float64)/255
c = 40
bg = np.median(np.concatenate([a[:c,:c].reshape(-1,3), a[:c,-c:].reshape(-1,3), a[-c:,:c].reshape(-1,3), a[-c:,-c:].reshape(-1,3)]), axis=0)
alpha = np.clip(1 - (a/bg).min(axis=2), 0, 1)
alpha = np.clip((alpha - 0.045)/(1 - 0.045), 0, 1)        # 종이 얼룩·티는 버린다
al = np.maximum(alpha, 1e-3)[..., None]
rgb = np.clip((a - bg*(1-al))/al, 0, 1)
Image.fromarray((np.dstack([rgb, alpha[...,None]])*255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, f'{PREFIX}{name}.webp'), quality=88, method=6)
print(name, bg.round(3))
