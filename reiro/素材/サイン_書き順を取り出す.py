# サインの線を、ペン先のように1本ずつたどって書き順の中心線を取り出す
import json, numpy as np
from PIL import Image, ImageDraw
a = np.asarray(Image.open('/tmp/claude-0/-home-user-meguru-salon-ai/094097af-e4cc-59cb-b49a-64388b613f17/images/5.webp'))[..., 3].astype(float) / 255
H, W = a.shape
def val(x, y):
    xi, yi = int(round(x)), int(round(y))
    return a[yi, xi] if 0 <= xi < W and 0 <= yi < H else 0
def ray(p, d, L=9):
    return np.mean([val(p[0] + d[0]*t, p[1] + d[1]*t) for t in np.arange(1, L + 1)])
def rot(d, th):
    c, s = np.cos(th), np.sin(th); return np.array([d[0]*c - d[1]*s, d[0]*s + d[1]*c])
def nearest_ink(x, y):
    ys, xs = np.where(a > 0.3); i = np.argmin((xs - x)**2 + (ys - y)**2); return np.array([xs[i], ys[i]], float)
def follow(start, guess_dir=None, maxn=3000):
    p = nearest_ink(*start)
    if guess_dir is None:
        best = max(np.arange(0, 360, 5), key=lambda g: ray(p, rot(np.array([1., 0]), np.radians(g)), 14))
        d = rot(np.array([1., 0]), np.radians(best))
    else:
        d = np.array(guess_dir, float); d /= np.linalg.norm(d)
    pts = [p.copy()]
    for _ in range(maxn):
        cands = []
        for deg in range(-55, 56, 5):
            dd = rot(d, np.radians(deg))
            cands.append((ray(p, dd) - 0.0035 * abs(deg), deg, dd))
        sc, deg, dd = max(cands, key=lambda c: c[0])
        if sc < 0.12: break
        q = p + dd * 2.5
        # 線の中心へ寄せる
        n = np.array([-dd[1], dd[0]])
        ws = [(t, val(*(q + n*t))) for t in np.arange(-4, 4.5, 0.5)]
        tot = sum(w for _, w in ws)
        if tot > 0: q = q + n * (sum(t*w for t, w in ws) / tot) * 0.7
        d = (q - p) / max(1e-6, np.linalg.norm(q - p))
        p = q; pts.append(p.copy())
    return np.array(pts)
s1 = follow((842, 214))
s2 = follow((214, 509), (1, -0.3))
print('S stroke', len(s1), s1[0].round(), '->', s1[-1].round())
print('line stroke', len(s2), s2[0].round(), '->', s2[-1].round())
json.dump({'s1': s1.round(1).tolist(), 's2': s2.round(1).tolist()}, open('paths.json', 'w'))
im = Image.open('/tmp/claude-0/s/425868613227/scratchpad/sig/sig_white.png').convert('RGB'); d = ImageDraw.Draw(im)
for pts, col in [(s1, (230, 30, 60)), (s2, (30, 90, 230))]:
    d.line([tuple(p) for p in pts], fill=col, width=2)
    d.ellipse([pts[0][0]-8, pts[0][1]-8, pts[0][0]+8, pts[0][1]+8], outline=col, width=3)
im.save('follow.png')
