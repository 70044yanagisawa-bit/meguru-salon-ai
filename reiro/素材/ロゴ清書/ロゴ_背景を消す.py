import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
P = np.asarray(im).astype(float)
lum = lambda a: a[...,0]*0.299 + a[...,1]*0.587 + a[...,2]*0.114
L = lum(P)
# 背景色：文字より太い範囲で一番明るい色（文字は暗いので消える）
B = np.stack([np.asarray(im.getchannel(i).filter(ImageFilter.MaxFilter(19))).astype(float) for i in range(3)], -1)
Lb = lum(B)
# 上の黒い帯（画面の枠）は背景。文字の色を調べるときも除く
rows_black = (L < 40).mean(1) > 0.8
idx = np.where(rows_black)[0]
top = idx.max() + 3 if len(idx) else 0
body = np.zeros_like(L, bool); body[top:] = True
# 文字の色：いちばん暗い部分の中央値
cand = L[body & (L < 120)]
dark = body & (L < np.percentile(cand, 30))
T = np.median(P[dark], axis=0)
Lt = lum(T[None,None,:])[0,0]
a = np.clip((Lb - L) / np.maximum(Lb - Lt, 1), 0, 1)
# 色のついた線や葉っぱ（彩度が高く、文字ほど暗くない）は背景として消す
mx, mn = P.max(-1), P.min(-1)
sat = (mx - mn) / np.maximum(mx, 1)
a[(sat > 0.25) & (a < 0.6)] = 0
a[a < 0.12] = 0
a[:top] = 0
# つながったかたまりごとに見て、濃いところがない（＝文字ではない）ものは消す
H, W = a.shape
lab = np.zeros((H, W), int); n = 0
for y0 in range(H):
    for x0 in range(W):
        if a[y0, x0] > 0 and lab[y0, x0] == 0:
            n += 1; stack = [(y0, x0)]; lab[y0, x0] = n; px = []
            while stack:
                y, x = stack.pop(); px.append((y, x))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        yy, xx = y + dy, x + dx
                        if 0 <= yy < H and 0 <= xx < W and a[yy, xx] > 0 and lab[yy, xx] == 0:
                            lab[yy, xx] = n; stack.append((yy, xx))
            ys, xs = zip(*px)
            if a[ys, xs].max() < 0.85 or len(px) < 6:
                a[ys, xs] = 0
# 色：しっかり文字の部分は元の色、ふちは文字の色
safe = np.maximum(a, 1e-3)[...,None]
C = np.clip((P - (1 - a[...,None]) * B) / safe, 0, 255)
w = np.clip((a - 0.5) / 0.3, 0, 1)[...,None]
C = C * w + T * (1 - w)
rgba = np.dstack([C, a * 255]).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
# 文字のまわりの透明な余白を詰める
bb = img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
pad = 4
img = img.crop((max(0,bb[0]-pad), max(0,bb[1]-pad), min(img.width,bb[2]+pad), min(img.height,bb[3]+pad)))
img.save(out)
print('text color', T.round(), 'size', img.size)
