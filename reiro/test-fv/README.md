# Re:iro FVのテスト版

本番（`reiro/public/`）をそのまま写したテスト用のコピーです。
**FVのイメージを試すためのもの**なので、ここをいくら変えても本番には影響しません。

- 触ってよいのは `test-fv/public/` の中だけ
- 試した結果を本番に採用するときは、変えた部分だけを `reiro/public/` に移す
- 写したのは 2026-12-09 時点の本番（ハンバーガーメニューまで入った版）

## 公開先（Cloudflare Workers の workers.dev）

- 本番：https://reiro.mgr-lab.workers.dev （`reiro/` で `npx wrangler deploy`）
- テスト：https://reiro-test-fv.mgr-lab.workers.dev （`reiro/test-fv/` で `npx wrangler deploy`）
