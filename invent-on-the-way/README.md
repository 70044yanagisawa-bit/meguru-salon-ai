# Invent on the way（CoEmbody株式会社）サイト

TikTok LIVE 専門のライバー事務所のサイト。Cloudflare Workers（`invent-on-the-way`）で公開。

## ページ

| URL | 中身 | 作り方 |
|---|---|---|
| `/` | トップ（所属ライバー・ピックアップ・サポート・ニュース・流れ/FAQ・お問い合わせ） | 自動生成 |
| `/livers/` `/livers/<slug>/` | ライバー一覧・個別紹介ページ | 自動生成 |
| `/contact/` | お問い合わせ（所属の相談／企業からのお仕事の相談） | 自動生成 |
| `/conditions/` | 条件について（面談で説明する項目） | 自動生成 |
| `/join/` | 所属について（コーチング・担当者・代表メッセージ・流れ・FAQ） | 手で編集（ヘッダーとフッターだけ自動で揃う） |
| `/preview/...` | デザイン確認用（仮写真・架空データ。検索に出ない） | 自動生成 |

## ライバーやニュースを更新するとき

1. `data/livers.json` を編集する（1人1ブロック。`slug` がページのURLになる）
   - 写真は `public/assets/livers/` に置き、`photo` にファイル名を書く（縦4:5、顔は上寄り）
   - 本人が公開を希望する情報だけを書く。空の項目はページに表示されない
   - 確定した人は `"placeholder": true` の行を消す（消すまで検索に出ない）
   - `video` に動画ファイルのパスを入れると、自己紹介動画の欄が出る（空なら欄ごと出ない）
   - `pickup` を書くと「今月のピックアップ」に出る
2. ニュースは `data/news.json` に追加する。`livers` に slug を入れると、その人の個別ページにも並ぶ
3. LINE・メール・SNS・会社情報は `data/site.json`。空のままの項目は表示しない
4. 生成して公開する

```bash
python3 tools/build_site.py
```

```bash
npx wrangler deploy
```

## コラムを足すとき

1. `data/column.json` に記事を追加し、`"draft": true` を付ける
2. `python3 tools/build_site.py` → `/preview/column/` で確認する
3. OK なら `draft` の行を消して、もう一度生成し、`main` に入れる（自動で公開される）

公開する記事が1本もない間は、本番にコラム欄は出ない。

予約するときは、下書きに `"publish_on": "2027-01-02"` を足して `main` に入れる（`.github/workflows/publish-column.yml` が当日の朝に公開する）。取りやめるときは `publish_on` の行を消す。

## 改行（スマホ・iPhone）

生成時に `tools/phrase_wrap.py` が日本語の文節の切れ目に `<wbr>` を入れる（Google の BudouX を使用、`pip install budoux`）。
CSS は `word-break: keep-all` なので、改行は文節の切れ目と句読点の位置だけ。助詞が行の頭に来ず、短い「〇〇の」は次の言葉と一緒に改行される。
特定の位置で改行したい見出しは `<span class="ib">…</span>` で区切る。

## お名前.com へのアップロード

```bash
python3 tools/make_zip.py
```

`dist/invent-on-the-way-upload.zip` の中の `upload` フォルダの中身を、サーバーの `public_html/invent.coembody.jp` に入れる（`.htaccess` 含む）。

## アクセス解析（GA4）

`data/site.json` の `ga4_id` に測定ID（`G-` から始まる）を入れて生成すると、本番の全ページに GA4 のタグが入る（/preview/ と /lab/ には入らない）。
クリックは `assets/analytics.js` がイベントとして送る：`line_click`（LINEボタン）、`tiktok_click`（TikTok）、`contact_click`（お問い合わせへのリンク）、`outbound_click`（その他の外部リンク）、`business_inquiry`（企業向けフォームの送信、対象ライバー付き）。

## お問い合わせフォーム（企業向け）

`public/contact/send.php` が、お名前.com のサーバー上で info@coembody.jp にメールを送る（PHP の mb_send_mail）。
送信元は info@coembody.jp、返信先（Reply-To）は入力されたメールアドレス。迷惑メール対策として、隠し入力欄・同じIPからの連続送信の制限（60秒）・他サイトからの送信の拒否を入れている。
PHP が動かない場所（Cloudflare の仮サイト）では、自動でメールアプリを開く方法に切り替わる。

## 掲載しないもの

確認できていない条件（報酬率・違約金・ノルマ・受付時間・対応地域など）は載せない。費用は「初期費用0円（登録料・運用費・研修費すべて無料）」が代表から確定済み（2026年12月1日）。報酬は「事務所はライバー本人の報酬に一切手をつけない」で確定（2026年12月28日）。確定したら `/join/` と `/conditions/` に追記する。

## ロゴ（原本）

ロゴの原本は `brand/` に置いてある（`brand-guidelines.pdf` から取り出した画像そのもの）。
サイトに出すロゴは、必ずこの原本の画像を使う。形を描き直したり、一部だけ切り出して動かしたりしない（ガイドライン：伸ばす・色を変える・影・切り取りは禁止）。
- `logo-basic.png`（基本ロゴ）→ `public/assets/logo-basic.png`（トップのFV・フッター・リンクのプレビュー画像）
- `logo-horizontal.png`（横組み）→ `public/assets/logo-horizontal.png`（ヘッダー）
- `logo-sns-1024.png`（SNSプロフィール用）→ ブラウザのタブ・ホーム画面のアイコンの元

## 本番（お名前.com）への自動アップ

`main` に `invent-on-the-way/public/` の変更が入ると、GitHub Actions（`.github/workflows/deploy-onamae.yml`）が FTPS でお名前.com にアップする。
- 中身は `tools/prepare_upload.py` が作る（ZIPと同じ：preview・lab・_headers は除き、`deploy/htaccess` を `.htaccess` として入れる）
- 接続情報は GitHub のシークレット `FTP_SERVER`・`FTP_USERNAME`・`FTP_PASSWORD` に保存（コードには書かない）
- 前回アップした内容をサーバーの `.ftp-deploy-sync-state.json` に記録し、変わったファイルだけ送る。サイトから消したファイルはサーバーからも消える（`.htaccess` でブラウザからは見えない）
- クライアントが置いた `sitemap.xml`・`robots.txt`・`google*.html`・`error/` は一度もアップしていないので、消されない
- 手で動かすとき：GitHub の Actions →「Deploy to onamae.com」→「Run workflow」
- 自動アップの前にサーバーから消したいもの（仕組みができる前から入っていた古いページや写真）は、`deploy/remove.txt` に1行ずつ書く。安全のため `livers/` と `assets/` の中だけ消せる
