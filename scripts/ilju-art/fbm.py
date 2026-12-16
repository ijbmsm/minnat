import numpy as np
from PIL import Image

def value_noise(x, y, rng_tab):
    xi = np.floor(x).astype(np.int64); yi = np.floor(y).astype(np.int64)
    xf = x - xi; yf = y - yi
    u = xf*xf*(3-2*xf); v = yf*yf*(3-2*yf)
    N = rng_tab.shape[0]
    def h(ix, iy): return rng_tab[(ix % N), (iy % N)]
    a = h(xi, yi); b = h(xi+1, yi); c = h(xi, yi+1); d = h(xi+1, yi+1)
    return (a*(1-u) + b*u)*(1-v) + (c*(1-u) + d*u)*v

def fbm(x, y, tab, octaves=6):
    s = np.zeros_like(x); amp = 0.5; f = 1.0
    # rotate each octave to kill grid artefacts
    c, sn = np.cos(0.5), np.sin(0.5)
    for i in range(octaves):
        s += amp * value_noise(x*f, y*f, tab)
        x, y = c*x - sn*y + 1.7, sn*x + c*y + 9.2
        f *= 2.02; amp *= 0.5
    return s

def warp(w, h, seed, scale=3.0, aspect=None):
    rng = np.random.default_rng(seed)
    tab = rng.random((256, 256))
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float64)
    m = max(w, h)
    x = xs / m * scale; y = ys / m * scale
    qx = fbm(x, y, tab); qy = fbm(x + 5.2, y + 1.3, tab)
    rx = fbm(x + 4*qx + 1.7, y + 4*qy + 9.2, tab); ry = fbm(x + 4*qx + 8.3, y + 4*qy + 2.8, tab)
    f = fbm(x + 4*rx, y + 4*ry, tab)
    return f, np.sqrt(qx*qx + qy*qy), rx, ry
