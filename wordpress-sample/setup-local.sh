#!/usr/bin/env bash
# Local(無料のWordPress環境)で、今回の内容を再現する。
# 使い方: Local でサイトを作り、そのサイトの「Site Shell」を開いて、次を実行する。
#   bash ~/meguru-salon-ai/wordpress-sample/setup-local.sh
# 注意: 「ホーム」の本文などを上書きする。クライアントが編集を始めたサイトでは、実行しないこと。
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"

[ -f wp-config.php ] || { echo "wp-config.php が見つかりません。Local の「Site Shell」を開き、そのシェルの中で実行してください。"; exit 1; }
wp core is-installed || { echo "WordPress がインストールされていません。Local でサイトを作り直してください。"; exit 1; }

PY=""
for p in /usr/bin/python3 python3; do
	if "$p" -c 'import PIL' >/dev/null 2>&1; then PY="$p"; break; fi
done
[ -n "$PY" ] || { echo "Pillow が入った python3 が見つかりません。 /usr/bin/python3 -m pip install --user pillow を実行してください。"; exit 1; }

echo "== 1/6 Lightning(親テーマ)を入れる =="
wp theme is-installed lightning || wp theme install lightning

echo "== 2/6 子テーマを入れて有効化する(フォルダーをコピー) =="
rm -rf wp-content/themes/lightning-child-sample
cp -R "$HERE/child-theme/lightning-child-sample" wp-content/themes/lightning-child-sample
wp theme activate lightning-child-sample

echo "== 3/6 日本語にする(失敗しても続ける) =="
wp language core install ja --activate || echo "(日本語化はスキップしました。設定 → 一般 → サイトの言語 から変更できます)"

echo "== 4/6 仮の画像を作り、仮の記事・メニュー・設定を入れる =="
"$PY" "$HERE/tools/make_placeholders.py"
wp eval-file "$HERE/seed/setup.php"

echo "== 5/6 髙木 晴さんの写真を取得する =="
"$PY" "$HERE/tools/prepare_client_images.py"

echo "== 6/6 髙木 晴さんの文章・写真を取り込み、仮素材と置き換える =="
wp eval-file "$HERE/seed/import-client.php"

echo
echo "完了。Local の「Open site」でサイトを、「WP Admin」で管理画面を開いてください。"
echo "管理者のパスワードは、Local でサイトを作るときに決めたものです(仮の弱いものは使わないこと)。"
