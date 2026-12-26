"""予約した日（publish_on、日本時間）になったコラム記事の下書きを外す。

GitHub Actions（.github/workflows/publish-column.yml）が毎朝動かす。外したら build_site.py で作り直す。
"""
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

PATH = Path(__file__).resolve().parent.parent / "data" / "column.json"
today = os.environ.get("TODAY") or datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")

doc = json.loads(PATH.read_text(encoding="utf-8"))
released = []
for c in doc["column"]:
    if c.get("draft") and c.get("publish_on") and c["publish_on"] <= today:
        del c["draft"], c["publish_on"]
        c["date"] = today
        released.append(c["slug"])
if released:
    PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("released:", " ".join(released) or "none")
