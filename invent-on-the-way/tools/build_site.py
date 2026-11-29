"""data/ の JSON から、トップ・ライバー一覧・個別紹介ページ・お問い合わせ・条件ページを作る。

使い方（invent-on-the-way フォルダで）:  python3 tools/build_site.py
  本番     : data/livers.json, data/news.json          → public/
  確認用   : data/livers.preview.json, news.preview.json → public/preview/（仮写真・架空データ）
所属について（public/join/index.html）は手で編集するページ。ヘッダーとフッターだけここで揃える。
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
DATA = ROOT / "data"
E = html.escape

SITE = json.loads((DATA / "site.json").read_text(encoding="utf-8"))

CAM = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" '
       'stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>')


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def filled(v):
    """（…）だけの仮テキストや空は「未入力」とみなす。"""
    if v is None:
        return False
    if isinstance(v, str):
        return v.strip() != ""
    return len(v) > 0


# ---------------------------------------------------------------- 共通パーツ
def head(title, desc, noindex=False):
    TYPEKIT = (f'\n<link rel="stylesheet" href="https://use.typekit.net/{E(SITE["typekit_id"])}.css">' if filled(SITE.get("typekit_id")) else "")
    robots = '\n<meta name="robots" content="noindex,nofollow">' if noindex else ""
    return f'''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">{robots}
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Zen+Kaku+Gothic+New:wght@700;900&display=swap" rel="stylesheet">{TYPEKIT}
<link rel="stylesheet" href="/assets/style.css">
<script>document.documentElement.classList.add("js")</script>
</head>
<body>
'''


def header(r, has_news, has_pickup):
    items = [(f"{r}/#livers", "ライバー")]
    if has_pickup:
        items.append((f"{r}/#pickup", "ピックアップ"))
    items.append((f"{r}/#support", "サポート"))
    if has_news:
        items.append((f"{r}/#news", "ニュース"))
    items.append(("/join/", "所属について"))
    links = "".join(f'<a href="{h}">{t}</a>' for h, t in items)
    return f'''<header>
  <div class="wrap hd">
    <a class="logo" href="{r}/"><img src="/assets/logo-horizontal.png" alt="Invent on the way" width="771" height="101"></a>
    <nav class="nav" aria-label="メインメニュー">{links}<a href="{r}/contact/">お問い合わせ</a><a class="btn" href="{r}/contact/#join">所属の相談</a></nav>
  </div>
</header>'''


def footer(r):
    s = SITE
    company = [f'<div>運営 {E(s["company"])} {E(s["company_motto"])}</div>']
    if filled(s.get("company_representative")):
        company.append(f'<div>代表取締役 {E(s["company_representative"])}</div>')
    if filled(s.get("company_founded")):
        company.append(f'<div>設立 {E(s["company_founded"])}</div>')
    if filled(s.get("company_address")):
        company.append(f'<div>所在地 {E(s["company_address"])}</div>')
    links = [f'<a href="{r}/contact/">お問い合わせ</a>', '<a href="/join/">所属について</a>']
    links.append(f'<a href="{E(s["privacy_url"])}">プライバシーポリシー</a>' if filled(s.get("privacy_url"))
                 else '<span class="muted">プライバシーポリシー（準備中）</span>')
    sns = [f'<a href="{E(u)}">{n}</a>' for n, u in
           [("TikTok", s["sns"].get("tiktok")), ("Instagram", s["sns"].get("instagram")), ("X", s["sns"].get("x"))] if filled(u)]
    return f'''<footer>
  <div class="wrap ft">
    <div>
      <img src="/assets/logo-basic.png" alt="Invent on the way" width="1428" height="433">
      <div>ライバー事務所 × コーチング</div>
      <div class="company"><b>会社概要</b>{"".join(company)}</div>
      <div style="margin-top:8px">© 2026 {E(s["company"])}</div>
    </div>
    <div class="ft-links">{"".join(links + sns)}</div>
  </div>
</footer>'''


def preview_banner():
    return ('<div class="pv-banner">デザイン確認用のページです。写真・活動名・文章・ニュースはすべて仮（架空）で、'
            '実在の所属ライバーではありません。写真はUnsplashのフリー素材です。</div>\n')


def photo(l, photos_dir, cls="", alt_suffix=""):
    if filled(l.get("photo")) and photos_dir:
        return (f'<img src="{photos_dir}/{E(l["photo"])}" alt="{E(l["name"])}{alt_suffix}" '
                f'width="800" height="1000" loading="lazy" class="{cls}">')
    return f'<div class="ph {cls}">{CAM}<span>写真：ライバー本人</span></div>'


def tags(items, cls="genres"):
    return f'<ul class="{cls}">' + "".join(f"<li>{E(t)}</li>" for t in items) + "</ul>" if items else ""


def line_btn(label="LINEで相談する", cls="btn line"):
    url = SITE.get("line_url") or "#TODO-line"
    return f'<a class="{cls}" href="{E(url)}">{label}</a>'


# ---------------------------------------------------------------- トップ
def liver_card(l, r, photos_dir):
    badge = '<span class="badge">NEW</span>' if l.get("is_new") else ""
    return f'''      <li>
        <a class="lcard" href="{r}/livers/{l["slug"]}/">
          <div class="lcard-photo">{photo(l, photos_dir)}{badge}</div>
          <div class="lcard-body">
            {tags(l.get("genres")) or '<ul class="genres"></ul>'}
            <h3>{E(l["name"])}</h3>
            <p class="lcard-catch">{E(l["catch"])}</p>
            <span class="lcard-more">プロフィールを見る <span aria-hidden="true">→</span></span>
          </div>
        </a>
      </li>'''


def news_list(news, livers_by_slug, r, limit=None):
    out = []
    for n in sorted(news, key=lambda x: x["date"], reverse=True)[:limit]:
        chips = "".join(f'<a class="chip-link" href="{r}/livers/{s}/">{E(livers_by_slug[s]["name"])}</a>'
                        for s in n.get("livers", []) if s in livers_by_slug)
        body = f'<p>{E(n["body"])}</p>' if filled(n.get("body")) else ""
        out.append(f'''      <li class="news-item">
        <div class="news-meta"><time datetime="{n["date"]}">{n["date"].replace("-", ".")}</time><span class="news-cat">{E(n["category"])}</span></div>
        <div><p class="news-title">{E(n["title"])}</p>{body}{f'<div class="news-livers">{chips}</div>' if chips else ""}</div>
      </li>''')
    return '<ul class="news">\n' + "\n".join(out) + "\n    </ul>"


WHY = (Path(__file__).resolve().parent / "partials" / "why.html").read_text(encoding="utf-8")

SUPPORT = [
    ("コーチがつく", "所属するライバーにコーチがつき、配信の悩みや状態を一緒に整理します。"),
    ("ライバー同士で振り返る", "ライバー同士がコーチとして対話し、状態を整え、次の配信で新しいやり方を試します。"),
    ("一人ひとりの紹介ページ", "新人も含めて、全員に紹介ページをつくります。ニュースや挑戦を重ねて、活動とともに育てていきます。"),
    ("信頼を、商品や仕事へ", "配信で育てた信頼を、自分の商品や仕事につなげられるよう、企業からのお仕事相談の窓口になります。"),
]



# SNSの丸いアプリロゴ（ラベルの小文字で選ぶ。該当がなければWebサイトのアイコン）
TIKTOK_PATH = ("M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03"
               "c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94"
               "-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49"
               ".18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37"
               "-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61"
               ".19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z")
SNS_ICONS = {
    "tiktok": ('#000', '<svg viewBox="-3.5 -3 31 30" aria-hidden="true">'
               f'<path d="{TIKTOK_PATH}" fill="#25F4EE" transform="translate(-1.2,-1)"/>'
               f'<path d="{TIKTOK_PATH}" fill="#FE2C55" transform="translate(1.2,1)"/>'
               f'<path d="{TIKTOK_PATH}" fill="#fff"/></svg>'),
    "instagram": ('radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285AEB 90%)',
                  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" aria-hidden="true">'
                  '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.8"/>'
                  '<circle cx="16.9" cy="7.1" r="1.1" fill="#fff" stroke="none"/></svg>'),
    "x": ('#000', '<svg viewBox="-1.5 -1.5 27 27" aria-hidden="true"><path fill="#fff" d="M17.75 3h3.07l-6.72 7.68L22 21h-6.19'
          'l-4.85-6.34L5.4 21H2.33l7.19-8.21L2 3h6.35l4.38 5.79L17.75 3zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2z"/></svg>'),
    "youtube": ('#ff0000', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12.5" rx="3.5" fill="#fff"/>'
                '<path d="M10.2 9.4v5.7l5-2.85z" fill="#ff0000"/></svg>'),
    "web": ('var(--blue)', '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" aria-hidden="true">'
            '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.4 2.3 3.5 5 3.5 8s-1.1 5.7-3.5 8c-2.4-2.3-3.5-5-3.5-8s1.1-5.7 3.5-8z"/></svg>'),
}


def sns_icon(label, url):
    key = label.lower()
    bg, svg = SNS_ICONS.get(key, SNS_ICONS["web"])
    return (f'<li><a href="{E(url)}" rel="noopener" aria-label="{E(label)}">'
            f'<span class="sns-ico" style="background:{bg}">{svg}</span><span class="sns-name">{E(label)}</span></a></li>')


def build_top(livers, news, r, photos_dir, preview):
    by = {l["slug"]: l for l in livers}
    picks = [l for l in livers if l.get("pickup")]
    has_news = bool(news)

    cards = "\n".join(liver_card(l, r, photos_dir) for l in livers)

    pickup = ""
    if picks:
        items = "\n".join(f'''      <article class="pick">
        <a href="{r}/livers/{l["slug"]}/">
          <div class="pick-photo">{photo(l, photos_dir)}</div>
          <div class="pick-body">
            <span class="pick-type">{E(l["pickup"]["type"])}</span>
            <h3>{E(l["pickup"]["title"])}</h3>
            <p>{E(l["pickup"]["text"])}</p>
            <span class="lcard-more">{E(l["name"])}のページへ <span aria-hidden="true">→</span></span>
          </div>
        </a>
      </article>''' for l in picks[:3])
        pickup = f'''<!-- PICKUP -->
<section id="pickup">
  <div class="wrap">
    <h2>今月のピックアップ</h2>
    <p class="lead">新しく仲間になった人、挑戦中の人、ジャンル別のおすすめを紹介します。</p>
    <div class="picks">
{items}
    </div>
  </div>
</section>
'''

    voice = next((l for l in livers if filled(l.get("support_voice"))), None)
    voice_html = ""
    if voice:
        voice_html = f'''    <figure class="support-voice">
      <div class="sv-photo">{photo(voice, photos_dir)}</div>
      <blockquote>{E(voice["support_voice"])}</blockquote>
      <figcaption><a href="{r}/livers/{voice["slug"]}/">{E(voice["name"])}</a></figcaption>
    </figure>'''
    support_items = "".join(f'<li><span class="s-num">{i+1:02d}</span><h3>{E(t)}</h3><p>{E(d)}</p></li>'
                            for i, (t, d) in enumerate(SUPPORT))

    news_sec = ""
    if has_news:
        news_sec = f'''<!-- NEWS -->
<section id="news">
  <div class="wrap">
    <h2>ニュース・イベント</h2>
    {news_list(news, by, r, limit=6)}
  </div>
</section>
'''

    faq = [
        ("配信をしたことがなくても大丈夫ですか？", "大丈夫です。配信の準備やテーマ選びから、コーチや仲間と一緒に考えられます。"),
        ("費用や報酬はどうなっていますか？", "費用や報酬の条件は、面談の際にご説明します。"),
        ("活動の条件はありますか？", "TikTok LIVE の報酬制度やイベントには、配信日数や時間などの条件があります。事務所としての活動条件は、面談の際にご説明します。"),
        ("仕事や学校と両立できますか？", "生活のペースをお聞きしたうえで、続け方を一緒に考えます。"),
        ("顔出しは必須ですか？", "顔出しは自由です。顔を出さない配信も選べます。どんな見せ方がよいかは、一緒に考えます。"),
        ("年齢の条件はありますか？", "未成年の方は、保護者の同意が必要です。また、TikTok の年齢条件を確認したうえでご案内します。"),
    ]
    faq_html = "\n".join(f'      <details><summary><span>{E(q)}</span></summary><div class="d-body">{E(a)}</div></details>' for q, a in faq)
    flow = [("相談", "LINEで、知りたいことや今の配信状況をお送りください。"), ("ご連絡", "内容を確認し、担当者から面談の日程をご連絡します。"),
            ("面談", "配信の経験や目標、生活のペースをお聞きします。"), ("条件の確認", "支援内容・報酬・契約・退所の条件を一緒に確認します。"),
            ("活動スタート", "ご本人の意思で所属を決めてから、TikTok LIVE の準備を進めます。")]
    flow_html = "".join(f'<li><span class="s-n">{i+1}</span><h3>{E(t)}</h3><p>{E(d)}</p></li>' for i, (t, d) in enumerate(flow))

    title = "Invent on the way｜TikTok LIVE 専門のライバー事務所"
    desc = "ライバー同士がコーチとして支え合い、配信で育てた信頼を、自分の商品や仕事につなげる事務所です。運営 CoEmbody株式会社"
    page = head(("【デザイン確認用】" if preview else "") + title, desc, noindex=preview)
    page += preview_banner() if preview else ""
    page += header(r, has_news, bool(picks))
    page += f'''

<main>
<!-- FV：背景は tsParticles（点と線のアニメーション）、文字は3段だけ -->
<section class="fv-full fv-particles" id="top">
  <div id="fv-particles" class="fv-bg" aria-hidden="true"></div>
  <div class="wrap fv-inner">
    <p class="fv-pill">ライバー事務所 × コーチング</p>
    <h1><span class="ib">なりたい自分に、</span><span class="ib">今日からなる。</span></h1>
    <p class="fv-band">TikTok LIVE 専門のライバー事務所</p>
  </div>
</section>

<!-- 2画面目：事務所の紹介と強み（FVから移動） -->
<section class="intro">
  <div class="wrap intro-grid">
    <div>
      <p class="intro-lead">ライバー同士がコーチとして支え合い、配信で育てた信頼を、自分の商品や仕事につなげる事務所です。</p>
      <div class="btns">
        <a class="btn" href="#livers">ライバーを見る</a>
        <a class="btn ghost" href="{r}/contact/#join">所属について相談する</a>
      </div>
    </div>
    <ul class="badges">
      <li><b>TikTok LIVE</b>専門</li>
      <li><b>コーチ</b>がつく</li>
      <li><b>顔出し</b>は自由</li>
    </ul>
  </div>
</section>

<!-- LIVERS -->
<section id="livers" class="livers-top">
  <div class="wrap">
    <div class="sec-head">
      <h2>所属ライバー</h2>
      <p class="sec-copy">あなたらしさが、誰かの楽しみになる。</p>
    </div>
    <ul class="liver-grid n{min(len(livers), 4)}">
{cards}
    </ul>
  </div>
</section>

{pickup}
<!-- SUPPORT -->
<section id="support">
  <div class="wrap">
    <h2>事務所のサポート</h2>
{WHY}
    <ol class="supports">{support_items}</ol>
{voice_html}
  </div>
</section>

{news_sec}
<!-- FLOW & FAQ -->
<section id="join-faq">
  <div class="wrap flow-faq">
    <div>
      <h2>所属までの流れ</h2>
      <ol class="steps-v">{flow_html}</ol>
    </div>
    <div id="faq">
      <h2>よくある質問</h2>
      <div class="faq">
{faq_html}
      </div>
    </div>
  </div>
</section>

<!-- CONTACT -->
<section id="contact" class="contact-sec">
  <div class="wrap">
    <h2>お問い合わせ</h2>
    <div class="contact-cards">
      <div class="ccard">
        <span class="ccard-k">ライバーとして活動したい方</span>
        <h3>所属についての相談</h3>
        <p>配信の経験がなくても大丈夫です。気になることから聞いてください。</p>
        <div class="btns">{line_btn()}<a class="textlink" href="/join/">所属について詳しく</a></div>
      </div>
      <div class="ccard">
        <span class="ccard-k">企業・団体の方</span>
        <h3>お仕事のご依頼・ご相談</h3>
        <p>PR配信やイベント出演など、所属ライバーへのお仕事のご相談はこちらから。</p>
        <div class="btns"><a class="btn" href="{r}/contact/#business">お仕事の相談をする</a></div>
      </div>
    </div>
  </div>
</section>
</main>

{footer(r)}

<a class="float-line" href="{E(SITE.get("line_url") or (r + "/contact/#join"))}">LINEで相談</a>
<script src="/assets/reveal.js"></script>
<script src="/assets/vendor/tsparticles.slim.bundle.min.js" defer></script>
<script src="/assets/fv-particles.js" defer></script>
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- 個別ページ
def build_liver(l, livers, news, r, photos_dir, preview):
    by = {x["slug"]: x for x in livers}
    noindex = preview or l.get("placeholder", False)
    links = [x for x in l.get("links", []) if filled(x.get("url"))]
    main_link = next((x for x in links if x["label"].lower() == "tiktok"), links[0] if links else None)
    watch = (f'<a class="btn" href="{E(main_link["url"])}" rel="noopener">{E(main_link["label"])}で配信を見る</a>'
             if main_link else '<span class="btn is-disabled" aria-disabled="true">配信アカウント（準備中）</span>')

    sec = []
    if l.get("video") == "mock" and preview:
        sec.append('''<section class="lp-sec">
    <h2>自己紹介動画</h2>
    <div class="video-mock"><span>デザイン確認用：ここに15〜30秒の自己紹介動画が入ります<br>（声・表情・話し方が伝わるもの）</span></div>
  </section>''')
    elif filled(l.get("video")) and l.get("video") != "mock":
        sec.append(f'''<section class="lp-sec">
    <h2>自己紹介動画</h2>
    <video class="video" src="{E(l["video"])}" controls playsinline preload="metadata"></video>
  </section>''')

    st = l.get("style") or {}
    rows = [("配信していること", st.get("content")), ("こんな人におすすめ", st.get("audience")),
            ("主な配信時間", st.get("time")), ("利用アプリ", st.get("app")), ("初めて見る人へ", st.get("first"))]
    rows = [(k, v) for k, v in rows if filled(v)]
    if rows:
        sec.append('<section class="lp-sec">\n    <h2>配信スタイル</h2>\n    <dl class="style-list">' +
                   "".join(f"<div><dt>{E(k)}</dt><dd>{E(v)}</dd></div>" for k, v in rows) + "</dl>\n  </section>")

    prof = [(k, v) for k, v in l.get("profile", []) if filled(v)]
    if prof:
        sec.append('<section class="lp-sec">\n    <h2>プロフィール</h2>\n    <dl class="prof-list">' +
                   "".join(f"<div><dt>{E(k)}</dt><dd>{E(v)}</dd></div>" for k, v in prof) + "</dl>\n  </section>")

    iv = [(q, a) for q, a in l.get("interview", []) if filled(a)]
    if iv:
        sec.append('<section class="lp-sec">\n    <h2>ミニインタビュー</h2>\n    <dl class="interview">' +
                   "".join(f'<div><dt><span aria-hidden="true">Q.</span>{E(q)}</dt><dd>{E(a)}</dd></div>' for q, a in iv) +
                   "</dl>\n  </section>")

    mine = [n for n in news if l["slug"] in n.get("livers", [])]
    if mine or filled(l.get("challenge")):
        ch = f'<p class="challenge">{E(l["challenge"])}</p>' if filled(l.get("challenge")) else ""
        nl = news_list(mine, by, r) if mine else ""
        sec.append(f'<section class="lp-sec">\n    <h2>活動ニュース・挑戦</h2>\n    {ch}\n    {nl}\n  </section>')

    if links:
        sec.append('<section class="lp-sec">\n    <h2>配信・SNS</h2>\n    <ul class="sns-icons">' +
                   "".join(sns_icon(x["label"], x["url"]) for x in links) + "</ul>\n  </section>")

    works = l.get("works") or []
    works_html = ("<p>対応できるお仕事の例</p>" + tags(works, "work-list")) if works else "<p>PR配信やイベント出演など、お仕事のご相談を受け付けています。</p>"
    sec.append(f'''<section class="lp-sec lp-work">
    <h2>お仕事のご依頼</h2>
    {works_html}
    <div class="btns"><a class="btn" href="{r}/contact/?liver={l["slug"]}#business">{E(l["name"])}へのお仕事を相談する</a></div>
  </section>''')

    others = [x for x in livers if x["slug"] != l["slug"]]
    others_html = "\n".join(liver_card(x, r, photos_dir) for x in others[:4])

    title = f'{l["name"]}｜所属ライバー｜Invent on the way'
    page = head(("【デザイン確認用】" if preview else "") + title, f'{l["name"]}：{l["catch"]}', noindex=noindex)
    page += preview_banner() if preview else ""
    page += header(r, bool(news), any(x.get("pickup") for x in livers))
    body_sections = "\n  ".join(sec)
    page += f'''

<main class="liver-page">
  <div class="wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ <a href="{r}/#livers">所属ライバー</a> ／ {E(l["name"])}</p>
  </div>
  <section class="lp-hero">
    <div class="wrap lp-hero-grid">
      <div class="lp-photo">{photo(l, photos_dir)}</div>
      <div class="lp-text">
        {tags(l.get("genres"))}
        <h1>{E(l["name"])}</h1>
        <p class="lp-catch">{E(l["catch"])}</p>
        <p class="lp-intro">{E(l["intro"])}</p>
        <div class="btns">{watch}<a class="textlink" href="#work">お仕事の相談</a></div>
      </div>
    </div>
  </section>

  <div class="wrap lp-body">
  {body_sections.replace('<section class="lp-sec lp-work">', '<section class="lp-sec lp-work" id="work">')}
  </div>

  <section class="lp-others">
    <div class="wrap">
      <h2>ほかのライバー</h2>
      <ul class="liver-grid small">
{others_html}
      </ul>
    </div>
  </section>
</main>

{footer(r)}

<div class="fixbar is-show">
  {watch.replace('class="btn"', 'class="btn"') if main_link else f'<a class="btn" href="{r}/#livers">ほかのライバーを見る</a>'}
  <a class="textlink" href="{r}/contact/?liver={l["slug"]}#business">お仕事の相談</a>
</div>
<script src="/assets/reveal.js"></script>
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- お問い合わせ
def build_contact(livers, r, preview):
    opts = "".join(f'<option value="{l["slug"]}">{E(l["name"])}</option>' for l in livers)
    email = SITE.get("contact_email") or ""
    page = head(("【デザイン確認用】" if preview else "") + "お問い合わせ｜Invent on the way",
                "所属の相談、企業からのお仕事のご依頼はこちら。", noindex=preview)
    page += preview_banner() if preview else ""
    page += header(r, False, False)
    page += f'''

<main>
<section class="subpage-head" style="border-top:0">
  <div class="wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ お問い合わせ</p>
    <h1>お問い合わせ</h1>
    <p class="lead">ご用件に合わせて、窓口をお選びください。</p>
  </div>
</section>

<section id="join" style="border-top:0;padding-top:24px">
  <div class="wrap">
    <div class="ccard wide">
      <span class="ccard-k">ライバーとして活動したい方</span>
      <h2>所属についての相談</h2>
      <p>LINEで、知りたいことや今の配信状況をお送りください。担当者からご連絡します。</p>
      <div class="btns">{line_btn("LINEで相談する")}<a class="textlink" href="/join/">所属について詳しく見る</a></div>
    </div>
  </div>
</section>

<section id="business" style="border-top:0;padding-top:0">
  <div class="wrap">
    <div class="ccard wide">
      <span class="ccard-k">企業・団体の方</span>
      <h2>お仕事のご依頼・ご相談</h2>
      <p>PR配信やイベント出演など、所属ライバーへのお仕事のご相談を受け付けています。</p>
      <form class="biz-form" id="biz-form" data-email="{E(email)}">
        <label>会社名・団体名<input name="company" required autocomplete="organization"></label>
        <label>ご担当者名<input name="person" required autocomplete="name"></label>
        <label>メールアドレス<input name="email" type="email" required autocomplete="email"></label>
        <label>ご相談したいライバー<select name="liver"><option value="">未定・おまかせ</option>{opts}</select></label>
        <label>ご相談内容<textarea name="body" rows="6" required placeholder="内容、時期、ご予算の目安など"></textarea></label>
        <button class="btn" type="submit">メールで送る</button>
        <p class="note form-msg" role="status"></p>
      </form>
    </div>
  </div>
</section>
</main>

{footer(r)}
<script>
// ?liver=slug で来たとき、対象ライバーを選んだ状態にする。送信はメールアプリで行う
(function(){{
  var f=document.getElementById('biz-form'),q=new URLSearchParams(location.search).get('liver');
  if(q){{f.liver.value=q;}}
  f.addEventListener('submit',function(e){{
    e.preventDefault();
    var to=f.dataset.email,msg=f.querySelector('.form-msg');
    if(!to){{msg.textContent='送信先のメールアドレスを設定中のため、現在は送信できません。';return;}}
    var liver=f.liver.options[f.liver.selectedIndex].text;
    var body='会社名：'+f.company.value+'\\nご担当者：'+f.person.value+'\\nメール：'+f.email.value+'\\n対象ライバー：'+liver+'\\n\\n'+f.body.value;
    location.href='mailto:'+to+'?subject='+encodeURIComponent('【お仕事のご相談】'+liver)+'&body='+encodeURIComponent(body);
  }});
}})();
</script>
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- 条件ページ（未確定のため項目のみ）
def build_conditions():
    items = [("報酬", "報酬の仕組みと、受け取り方"), ("費用", "登録や所属にかかる費用の有無"),
             ("活動条件", "配信日数や時間など、事務所としての活動条件（TikTok LIVE 側の条件も含めて）"),
             ("契約期間・手続き", "契約期間、途中で終了するときの手続き、更新について"),
             ("退所・その後の活動", "退所するときの手続きと、契約終了後の活動について")]
    lis = "".join(f'<li><b>{E(k)}</b><span>{E(v)}</span></li>' for k, v in items)
    page = head("報酬・費用・契約の条件｜Invent on the way", "Invent on the way の所属条件について、面談でご説明する項目。")
    page += header("", False, False)
    page += f'''

<main>
<section class="subpage-head" style="border-top:0">
  <div class="wrap">
    <p class="crumb"><a href="/join/">所属について</a> ／ 報酬・費用・契約の条件</p>
    <h1>報酬・費用・契約の条件</h1>
    <p class="lead">条件は、面談の際にご説明します。次の項目をお伝えし、ご本人に確認していただいてから進めます。</p>
  </div>
</section>
<section style="border-top:0;padding-top:24px">
  <div class="wrap">
    <ul class="explain-list">{lis}</ul>
  </div>
</section>
<section class="subpage-cta">
  <div class="wrap">
    <div class="apply-row">
      <div>
        <h3 style="font-size:22px">わからないところは、LINEで聞いてください</h3>
        <p class="body">条件を一緒に確認してから進めます。</p>
      </div>
      <div class="btns">{line_btn("LINEで相談する")}<a class="textlink" href="/join/">所属についてに戻る</a></div>
    </div>
  </div>
</section>
</main>

{footer("")}
</body>
</html>
'''
    return page


def liver_list_page(livers, r, photos_dir, preview):
    page = head(("【デザイン確認用】" if preview else "") + "所属ライバー｜Invent on the way", "Invent on the way の所属ライバー一覧。", noindex=preview)
    page += preview_banner() if preview else ""
    page += header(r, False, False)
    cards = "\n".join(liver_card(l, r, photos_dir) for l in livers)
    page += f'''
<main>
<section class="subpage-head" style="border-top:0">
  <div class="wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ 所属ライバー</p>
    <h1>所属ライバー</h1>
    <p class="lead">あなたらしさが、誰かの楽しみになる。</p>
  </div>
</section>
<section style="border-top:0;padding-top:24px"><div class="wrap"><ul class="liver-grid">
{cards}
</ul></div></section>
</main>
{footer(r)}
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- 出力
def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def build(livers, news, out, r, photos_dir, preview):
    write(out / "index.html", build_top(livers, news, r, photos_dir, preview))
    write(out / "livers" / "index.html", liver_list_page(livers, r, photos_dir, preview))
    for l in livers:
        write(out / "livers" / l["slug"] / "index.html", build_liver(l, livers, news, r, photos_dir, preview))
    write(out / "contact" / "index.html", build_contact(livers, r, preview))


def sync_join():
    """手編集の「所属について」ページのヘッダーとフッターを、共通のものに揃える。"""
    p = PUB / "join" / "index.html"
    s = p.read_text(encoding="utf-8")
    s = re.sub(r"<header>.*?</header>", header("", bool(load("news.json")["news"]),
                                               any(l.get("pickup") for l in load("livers.json")["livers"])), s, count=1, flags=re.S)
    s = re.sub(r"<footer>.*?</footer>", footer(""), s, count=1, flags=re.S)
    s = re.sub(r'<link href="https://fonts.googleapis.com/css2\?[^"]*" rel="stylesheet">(\n<link rel="stylesheet" href="https://use.typekit.net/[^"]*">)?',
               lambda m: head("", "").split("<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n")[1].split("\n<link rel=\"stylesheet\" href=\"/assets/style.css\">")[0], s, count=1)
    p.write_text(s, encoding="utf-8")


if __name__ == "__main__":
    prod_l, prod_n = load("livers.json")["livers"], load("news.json")["news"]
    build(prod_l, prod_n, PUB, "", "/assets/livers", preview=False)
    write(PUB / "conditions" / "index.html", build_conditions())
    sync_join()
    pv_l, pv_n = load("livers.preview.json")["livers"], load("news.preview.json")["news"]
    build(pv_l, pv_n, PUB / "preview", "/preview", "/preview/photos", preview=True)
    print("本番:", len(prod_l), "人 / 確認用:", len(pv_l), "人 を出力しました")
