"""お名前.com に自動でアップする中身（make_zip.py の ZIP と同じもの）を dist/upload/ に用意する。
GitHub Actions（.github/workflows/deploy-onamae.yml）が使う。生成済みの public/ をそのまま使い、作り直しはしない。
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {"preview", "lab"}
SKIP_FILES = {"_headers", "_snstest.html", ".DS_Store"}
out = ROOT / "dist" / "upload"
if out.exists():
    shutil.rmtree(out)
for f in sorted((ROOT / "public").rglob("*")):
    rel = f.relative_to(ROOT / "public")
    if f.is_dir() or rel.parts[0] in SKIP_DIRS or f.name in SKIP_FILES:
        continue
    (out / rel).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(f, out / rel)
shutil.copy2(ROOT / "deploy" / "htaccess", out / ".htaccess")
print("prepared", sum(1 for _ in out.rglob("*") if _.is_file()), "files in", out)
