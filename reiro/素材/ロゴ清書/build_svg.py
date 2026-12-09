# 元のロゴ（3.png）と同じ位置・大きさ・色に、近い書体の文字の形を1文字ずつ置いてSVGにする
import json, io, numpy as np, cairosvg
from PIL import Image
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

src = Image.open('logo.png'); W, H = src.size
A = np.asarray(src)[..., 3]
segs = json.load(open('segs.json'))
COLOR = '#392305'   # 元のロゴの文字の内側の色を測ったもの
import sys
fonts = {'latin': TTFont(sys.argv[1]), 'jp': TTFont('fonts/notojp.font')}
# 3つ目の引数：Rだけ別の書体にする場合
R_FONT = TTFont(sys.argv[3]) if len(sys.argv) > 3 else None
OUT = sys.argv[2]

def glyph(font, ch):
    gs = font.getGlyphSet(); name = font.getBestCmap()[ord(ch)]
    bp = BoundsPen(gs); gs[name].draw(bp)
    return gs, name, bp.bounds

def obox(a, b):
    col = A[:, a:b+1] > 128
    ys = np.where(col.any(1))[0]; xs = np.where(col.any(0))[0]
    return a + xs.min(), ys.min(), a + xs.max() + 1, ys.max() + 1

groups = {'latin': ['R','e',':','i','r','o'], 'jp': ['（','リ','イ','ロ','）']}
paths = []
for g, chars in groups.items():
    f = fonts[g]
    # 書体ごとに縮尺は1つ（文字ごとに太さが変わらないように）。元の文字の高さに合わせる
    scales = []
    for ch in chars:
        if ch == ':': continue
        _, _, (x0, y0, x1, y1) = glyph(f, ch)
        ox0, oy0, ox1, oy1 = obox(*segs[ch])
        scales.append((oy1 - oy0) / (y1 - y0))
    s_med = float(np.median(scales))
    for ch in chars:
        gs, name, (x0, y0, x1, y1) = glyph(R_FONT if (ch == 'R' and R_FONT) else f, ch)
        ox0, oy0, ox1, oy1 = obox(*segs[ch])
        # 文字ごとに元の高さに合わせる
        s = (oy1 - oy0) / (y1 - y0)
        # 元の文字の枠の中心に合わせる（フォントは上下が逆なので反転）
        cx, cy = (ox0 + ox1) / 2, (oy0 + oy1) / 2
        gx, gy = (x0 + x1) / 2, (y0 + y1) / 2
        t = (s, 0, 0, -s, cx - gx * s, cy + gy * s)
        pen = SVGPathPen(gs, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
        gs[name].draw(TransformPen(pen, t))
        paths.append(pen.getCommands())
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Re:iro（リイロ）">'
       f'<title>Re:iro（リイロ）</title><path fill="{COLOR}" d="{" ".join(paths)}"/></svg>\n')
open(OUT + '.svg', 'w').write(svg)

# 一致の確認
r = Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=W, output_height=H))).convert('RGBA')
B = np.asarray(r)[..., 3] / 255; Af = A / 255
print('bytes', len(svg), '一致率(IoU) %.3f' % (((Af > .5) & (B > .5)).sum() / ((Af > .5) | (B > .5)).sum()))
o = Image.open('/tmp/claude-0/-home-user-meguru-salon-ai/094097af-e4cc-59cb-b49a-64388b613f17/images/3.png').convert('RGB').crop((36, 26, 36 + W, 26 + H))
for Z, name in [(4, OUT + '.png')]:
    top = o.resize((W*Z, H*Z), Image.LANCZOS)
    bot = Image.new('RGBA', (W*Z, H*Z), (255, 254, 251, 255))
    bot.alpha_composite(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=W*Z, output_height=H*Z))).convert('RGBA'))
    c = Image.new('RGB', (W*Z, H*Z*2 + 16), (180, 180, 180)); c.paste(top, (0, 0)); c.paste(bot.convert('RGB'), (0, H*Z + 16)); c.save(name)
