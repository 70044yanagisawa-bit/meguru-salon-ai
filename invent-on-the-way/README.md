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

確認できていない条件（報酬率・費用・違約金・ノルマ・受付時間・対応地域など）は載せない。確定したら `/join/` と `/conditions/` に追記する。

## ロゴ（原本）

ロゴの原本は `brand/` に置いてある（`brand-guidelines.pdf` から取り出した画像そのもの）。
サイトに出すロゴは、必ずこの原本の画像を使う。形を描き直したり、一部だけ切り出して動かしたりしない（ガイドライン：伸ばす・色を変える・影・切り取りは禁止）。
- `logo-basic.png`（基本ロゴ）→ `public/assets/logo-basic.png`（トップのFV・フッター・リンクのプレビュー画像）
- `logo-horizontal.png`（横組み）→ `public/assets/logo-horizontal.png`（ヘッダー）
- `logo-sns-1024.png`（SNSプロフィール用）→ ブラウザのタブ・ホーム画面のアイコンの元

## フォント（軽さのため）

`tools/build_site.py` の `apply_fonts()` が、生成のたびに全ページのフォント読み込みを書き換える。
- 見出し（Zen Kaku Gothic New）：サイトの見出しで使っている文字だけを集めた小さなファイル（Google Fonts の `text=`）。見出しの文言を変えても、生成し直せば自動で文字が追加される
- 本文（Noto Sans JP）：PC（幅761px以上）だけ読み込む。スマホは端末の標準フォント（iPhoneはヒラギノ）
- 理由：日本語Webフォント全体を読み込むと、iPhoneのSafariで縦スクロールがカクつくため（2026年12月に実機で確認）
