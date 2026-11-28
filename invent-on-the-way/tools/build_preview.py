"""public/index.html から、仮写真入りの確認用ページ public/preview/index.html を作る。

使い方（invent-on-the-way フォルダで）:  python3 tools/build_preview.py
写真の枠（<div class="ph">…</div>）を、上から順に PHOTOS の画像に置き換える。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "public"
PHOTOS = [  # ページ内の写真枠の順番どおり
    ("hero", "仮写真：トップ"),
    ("voice1", "仮写真：ライバー"), ("voice2", "仮写真：ライバー"), ("voice3", "仮写真：ライバー"),
    ("staff1", "仮写真：担当者"), ("staff2", "仮写真：担当者"), ("staff3", "仮写真：担当者"),
    ("message", "仮写真：代表"),
]
CREDITS = "Lechon Kirb / Benjamin Combs / Roksolana Zasiadko / Alexander Shustov / Eutah Mizushima / Olu Eletu / Alejandro Escamilla / hieu le"

s = (ROOT / "index.html").read_text(encoding="utf-8")
pat = re.compile(r'<div class="ph[^"]*"[^>]*><svg.*?</div>', re.S)
found = pat.findall(s)
assert len(found) == len(PHOTOS), f"写真枠の数が合いません: {len(found)}"
it = iter(PHOTOS)
s = pat.sub(lambda m: (lambda n, a: f'<img src="/preview/photos/{n}.webp" alt="{a}">')(*next(it)), s)
s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
              '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex,nofollow">', 1)
s = s.replace("<title>", "<title>【仮写真プレビュー】", 1)
s = s.replace("<header>", '<div style="background:#1b2340;color:#fff;font-size:13px;text-align:center;padding:8px 16px;line-height:1.6">'
              "見た目確認用のプレビューです。写真はすべて仮（Unsplashのフリー素材）で、実在の所属ライバー・スタッフではありません。</div>\n<header>", 1)
a = '<div style="margin-top:8px">© 2026 CoEmbody株式会社</div>'
assert s.count(a) == 1
s = s.replace(a, a + f'\n      <div style="margin-top:24px;font-size:12px">仮写真：Unsplash（{CREDITS}）</div>')
(ROOT / "preview" / "index.html").write_text(s, encoding="utf-8")
print("preview/index.html を更新しました")
