"""お名前.com にアップロードする用の ZIP を作る。

使い方（invent-on-the-way フォルダで）:  python3 tools/make_zip.py
→ dist/invent-on-the-way-upload.zip
  ZIP の中の「upload」フォルダの中身を、サーバーの公開フォルダ（public_html/invent.coembody.jp）にそのまま入れる。
  試しページ（lab）・仮写真のプレビュー（preview）・Cloudflare 用の設定（_headers）は含めない。
"""
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
subprocess.run(["python3", str(ROOT / "tools" / "build_site.py")], check=True)
SKIP_DIRS = {"preview", "lab"}
SKIP_FILES = {"_headers", "_snstest.html", ".DS_Store"}
out = ROOT / "dist" / "invent-on-the-way-upload.zip"
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted((ROOT / "public").rglob("*")):
        rel = f.relative_to(ROOT / "public")
        if f.is_dir() or rel.parts[0] in SKIP_DIRS or f.name in SKIP_FILES:
            continue
        z.write(f, Path("upload") / rel)
    z.write(ROOT / "deploy" / "htaccess", Path("upload") / ".htaccess")
print(out, out.stat().st_size // 1024, "KB")
