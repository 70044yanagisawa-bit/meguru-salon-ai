"""data/ の JSON から、トップ・ライバー一覧・個別紹介ページ・お問い合わせ・条件ページを作る。

使い方（invent-on-the-way フォルダで）:  python3 tools/build_site.py
  本番     : data/livers.json, data/news.json          → public/
  確認用   : data/livers.preview.json, news.preview.json → public/preview/（仮写真・架空データ）
所属について（public/join/index.html）は手で編集するページ。ヘッダーとフッターだけここで揃える。
"""
import html
import json
import sys
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from phrase_wrap import wrap_html  # noqa: E402
PUB = ROOT / "public"
DATA = ROOT / "data"
E = html.escape

SITE = json.loads((DATA / "site.json").read_text(encoding="utf-8"))

CAM = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" '
       'stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>')


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


COLUMN_NAV = False  # 公開する記事があるときだけ、メニューとフッターに「コラム」を出す


def columns(preview):
    """data/column.json の記事を新しい順に。"draft": true の記事は確認用（/preview/）にだけ出す。"""
    items = [c for c in load("column.json")["column"] if preview or not c.get("draft")]
    return sorted(items, key=lambda c: c["date"], reverse=True)


def filled(v):
    """（…）だけの仮テキストや空は「未入力」とみなす。"""
    if v is None:
        return False
    if isinstance(v, str):
        return v.strip() != ""
    return len(v) > 0


# ---------------------------------------------------------------- 共通パーツ
def ga4_tag():
    gid = SITE.get("ga4_id") or ""
    if not re.fullmatch(r"G-[A-Z0-9]+", gid):
        return ""
    return (f'<!-- GA4 -->\n<script async src="https://www.googletagmanager.com/gtag/js?id={gid}"></script>\n'
            f"<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}"
            f"gtag('js',new Date());gtag('config','{gid}');</script>\n<script src=\"/assets/analytics.js\" defer></script>\n")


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
<meta property="og:type" content="website">
<meta property="og:site_name" content="Invent on the way">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:image" content="https://invent.coembody.jp/assets/ogp.png?v=2">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://invent.coembody.jp/assets/ogp.png?v=2">
<link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&family=Zen+Kaku+Gothic+New:wght@700;900&display=swap" rel="stylesheet">{TYPEKIT}
<link rel="stylesheet" href="/assets/style.css?v=20261226a">
<script>document.documentElement.classList.add("js");(function(){{var r=document.documentElement,w=0;function f(){{if(innerWidth===w)return;w=innerWidth;r.style.setProperty("--vh100",innerHeight+"px")}}f();addEventListener("resize",f)}})()</script>
{"" if noindex else ga4_tag()}</head>
<body>
'''


def header(r, has_news, has_pickup):
    items = [(f"{r}/#livers", "ライバー")]
    if has_pickup:
        items.append((f"{r}/#pickup", "ピックアップ"))
    items.append((f"{r}/#support", "サポート"))
    if has_news:
        items.append((f"{r}/#news", "ニュース"))
    if COLUMN_NAV:
        items.append((f"{r}/column/", "コラム"))
    items.append(("/join/", "所属について"))
    links = "".join(f'<a href="{h}">{t}</a>' for h, t in items)
    return f'''<header>
  <div class="wrap hd">
    <a class="logo" href="{r}/"><img src="/assets/logo-horizontal.png" alt="Invent on the way" width="771" height="101"></a>
    <nav class="nav" id="site-nav" aria-label="メインメニュー">{links}<a href="{r}/contact/">お問い合わせ</a><a class="btn nav-cta" href="{r}/contact/#join">所属の相談</a></nav>
    <a class="btn hd-cta" href="{r}/contact/#join">所属の相談</a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="メニューを開く"
      onclick="var o=this.closest('header').classList.toggle('menu-open');this.setAttribute('aria-expanded',o);this.setAttribute('aria-label',o?'メニューを閉じる':'メニューを開く')"><span></span><span></span><span></span></button>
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
    if COLUMN_NAV:
        links.insert(1, f'<a href="{r}/column/">コラム</a>')
    links.append(f'<a href="{E(s["privacy_url"])}">プライバシーポリシー</a>' if filled(s.get("privacy_url"))
                 else '<span class="muted">プライバシーポリシー（準備中）</span>')
    sns = [f'<a href="{E(u)}">{n}</a>' for n, u in
           [("TikTok", s["sns"].get("tiktok")), ("Instagram", s["sns"].get("instagram")), ("X", s["sns"].get("x"))] if filled(u)]
    return f'''<footer>
  <div class="wrap ft">
    <div>
      <img src="/assets/logo-basic.png" alt="Invent on the way" width="1428" height="433" loading="lazy" decoding="async">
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
                f'width="800" height="1000" loading="lazy" decoding="async" class="{cls}">')
    return f'<div class="ph {cls}">{CAM}<span>写真：ライバー本人</span></div>'


def tags(items, cls="genres"):
    return f'<ul class="{cls}">' + "".join(f"<li>{E(t)}</li>" for t in items) + "</ul>" if items else ""


def line_btn(label="LINEで相談する", cls="btn line"):
    url = SITE.get("line_url") or "#TODO-line"
    ext = ' target="_blank" rel="noopener"' if url.startswith("http") else ""
    return f'<a class="{cls}" href="{E(url)}"{ext}>{label}</a>'


# ---------------------------------------------------------------- トップ
def tiktok_btn(l):
    """カードの右下に置く TikTok のアイコンリンク（プロフィールへのリンクとは別のリンク）"""
    t = next((x for x in l.get("links", []) if x.get("label", "").lower() == "tiktok" and filled(x.get("url"))), None)
    if not t:
        return ""
    bg, svg = SNS_ICONS["tiktok"]
    return (f'<a class="lcard-tt" href="{E(t["url"])}" target="_blank" rel="noopener" '
            f'aria-label="{E(l["name"])}のTikTokを見る"><span class="sns-ico" style="background:{bg}">{svg}</span>'
            f'<span class="lcard-tt-label">TikTok</span></a>')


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
        {tiktok_btn(l)}
      </li>'''


def guide_faq_html():
    """事務所提供のQ&A（data/faq_guide.json）を、よくある質問の形にする。トップと「所属について」で共通。"""
    out = []
    for it in load("faq_guide.json")["faq"]:
        body = "".join(f"<p>{E(x)}</p>" for x in it["a"])
        ck = it.get("check")
        if ck:
            body += (f'<div class="faq-check"><b>{E(ck["title"])}</b><ul>'
                     + "".join(f"<li>{E(x)}</li>" for x in ck["items"]) + "</ul></div>")
        if it.get("line"):
            body += f'<div class="btns faq-btns">{line_btn("公式LINEで相談する")}</div>'
        out.append(f'      <details><summary><span>{E(it["q"])}</span></summary><div class="d-body">{body}</div></details>')
    return "\n".join(out)


def news_list(news, livers_by_slug, r, limit=None):
    out = []
    for n in sorted(news, key=lambda x: x["date"], reverse=True)[:limit]:
        chips = "".join(f'<a class="chip-link" href="{r}/livers/{s}/">{E(livers_by_slug[s]["name"])}</a>'
                        for s in n.get("livers", []) if s in livers_by_slug)
        body = f'<p>{E(n["body"])}</p>' if filled(n.get("body")) else ""
        meta = f'<div class="news-meta"><time datetime="{n["date"]}">{n["date"].replace("-", ".")}</time><span class="news-cat">{E(n["category"])}</span></div>'
        if filled(n.get("slug")):
            # 詳しいページがあるニュース：見出し画像つきのカードにして、詳しいページへリンク
            img = (f'<div class="news-thumb"><img src="{E(n["image"])}" alt="" width="1200" height="630" loading="lazy" decoding="async"></div>'
                   if filled(n.get("image")) else "")
            out.append(f'''      <li class="news-item news-card">
        <a href="{r}/news/{n["slug"]}/">{img}<div class="news-card-body">{meta}<p class="news-title">{E(n["title"])}</p><span class="lcard-more">詳しく見る <span aria-hidden="true">→</span></span></div></a>
      </li>''')
            continue
        out.append(f'''      <li class="news-item">
        {meta}
        <div><p class="news-title">{E(n["title"])}</p>{body}{f'<div class="news-livers">{chips}</div>' if chips else ""}</div>
      </li>''')
    return '<ul class="news">\n' + "\n".join(out) + "\n    </ul>"


def build_news(n, livers, news, r):
    """ニュースの詳しいページ（/news/<slug>/）"""
    title = n["title"]
    desc = n.get("lead") or title
    page = head(f"{title}｜Invent on the way", desc)
    if filled(n.get("image")):
        page = page.replace('content="https://invent.coembody.jp/assets/ogp.png?v=2"',
                            f'content="https://invent.coembody.jp{E(n["image"])}"')
    page += header(r, True, any(x.get("pickup") for x in livers))
    sched = "".join(f"<li>{E(d)}</li>" for d in n.get("schedule", []))
    method = ""
    if n.get("method"):
        method = '<h2 class="nd-h2-2">開催方法</h2><div class="nd-method">' + "".join(f"<p>{E(x)}</p>" for x in n["method"]) + "</div>"
    st = n.get("stream")
    if st and filled(st.get("url")):
        # 配信するアカウント：TikTokのアイコンつきで、アカウントへのリンクにする
        method += (f'<div class="nd-stream"><p class="nd-stream-k">{E(st.get("label") or "配信アカウント")}</p>'
                   f'<a class="nd-stream-a" href="{E(st["url"])}" target="_blank" rel="noopener">'
                   f'<span class="sns-ico" style="background:#000">{SNS_ICONS["tiktok"][1]}</span>'
                   f'<span><b>{E(st.get("name") or "")}</b><span class="nd-handle">{E(st.get("handle") or "")}</span></span>'
                   f'<span class="nd-stream-go">TikTokで見る →</span></a></div>')
    topics = "".join(f'<li><span class="s-num">{i+1:02d}</span><div><h3>{E(t)}</h3><p>{E(d)}</p></div></li>'
                     for i, (t, d) in enumerate(n.get("topics", [])))
    # 見出しは「TikTok LIVE」と、その後ろの言葉を、それぞれ途中で切れないかたまりにする
    if "LIVE " in title:
        a, b = title.split("LIVE ", 1)
        title_html = f'<span class="ib">{E(a)}LIVE</span> <span class="ib">{E(b)}</span>'
    else:
        title_html = E(title)
    img = (f'<figure class="nd-img"><img src="{E(n["image"])}" alt="{E(title)}" width="1200" height="630"></figure>'
           if filled(n.get("image")) else "")
    page += f'''<main class="news-detail">
<section class="nd-head">
  <div class="wrap nd-wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ <a href="{r}/#news">ニュース・イベント</a></p>
    <div class="news-meta"><time datetime="{n["date"]}">{n["date"].replace("-", ".")}</time><span class="news-cat">{E(n["category"])}</span></div>
    <h1 class="nd-title">{title_html}</h1>
    {img}
    {f'<p class="nd-lead">{E(n["lead"])}</p>' if filled(n.get("lead")) else ""}
  </div>
</section>
{f'''<section class="nd-sec">
  <div class="wrap nd-wrap">
    <h2>日程</h2>
    <ul class="nd-schedule">{sched}</ul>
    {method}
  </div>
</section>''' if sched else ""}
{f'''<section class="nd-sec">
  <div class="wrap nd-wrap">
    <h2>{E(n.get("topics_title") or "説明会でお話しすること")}</h2>
    <ol class="nd-topics">{topics}</ol>
  </div>
</section>''' if topics else ""}
{f'''<section class="nd-sec nd-apply">
  <div class="wrap nd-wrap">
    <h2>参加のお申し込み</h2>
    <p>{E(n["apply"])}</p>
    <div class="btns">{line_btn(E(n.get("apply_label") or "LINEで申し込む"))}</div>
    <p class="note pp-link">お申し込みの前に、<a href="/privacy/">プライバシーポリシー</a>をご確認ください。</p>
  </div>
</section>''' if filled(n.get("apply")) else ""}
</main>

{footer(r)}
<a class="float-line" href="{E(SITE.get("line_url") or (r + "/contact/#join"))}" target="_blank" rel="noopener">LINEで相談</a>
</body>
</html>
'''
    return page


def column_list(items, r):
    out = "\n".join(f'''      <li class="col-item">
        <a href="{r}/column/{c["slug"]}/">
          <div class="news-meta"><time datetime="{c["date"]}">{c["date"].replace("-", ".")}</time><span class="news-cat">{E(c["category"])}</span></div>
          <h3>{E(c["title"])}</h3>
          <p>{E(c["lead"])}</p>
          <span class="lcard-more">読む <span aria-hidden="true">→</span></span>
        </a>
      </li>''' for c in items)
    return f'<ul class="col-list">\n{out}\n    </ul>'


def column_index(items, livers, news, r, preview):
    page = head(("【デザイン確認用】" if preview else "") + "コラム｜Invent on the way",
                "TikTok LIVE を始める前の疑問や、配信のコツをまとめています。", noindex=preview)
    page += preview_banner() if preview else ""
    page += header(r, bool(news), any(x.get("pickup") for x in livers))
    page += f'''
<main>
<section class="subpage-head" style="border-top:0">
  <div class="wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ コラム</p>
    <h1>コラム</h1>
    <p class="lead">TikTok LIVE を始める前の疑問や、配信のコツをまとめています。</p>
  </div>
</section>
<section style="border-top:0;padding-top:24px"><div class="wrap">
    {column_list(items, r)}
</div></section>
</main>
{footer(r)}
</body>
</html>
'''
    return page


def column_section(h, paragraphs, extra=None):
    """記事の1区切り（白い枠）。extra の cards は例の紹介、points はチェックつきの一覧。"""
    extra = extra or {}
    out = f'<div class="col-sec"><h2>{E(h)}</h2>' + "".join(f"<p>{E(x)}</p>" for x in paragraphs)
    if extra.get("cards"):
        out += '<ul class="col-cards">' + "".join(f"<li><h3>{E(t)}</h3><p>{E(x)}</p></li>" for t, x in extra["cards"]) + "</ul>"
    if extra.get("points"):
        out += '<ul class="col-points">' + "".join(f"<li>{E(x)}</li>" for x in extra["points"]) + "</ul>"
    return out + "</div>"


def column_page(c, livers, news, r, preview):
    page = head(("【下書き】" if c.get("draft") else "") + f'{c["title"]}｜Invent on the way', c["lead"], noindex=preview)
    page += preview_banner() if preview else ""
    page += header(r, bool(news), any(x.get("pickup") for x in livers))
    body = "".join(column_section(*sec) for sec in c["sections"])
    page += f'''
<main class="news-detail col-detail">
<section class="nd-head">
  <div class="wrap nd-wrap">
    <p class="crumb"><a href="{r}/">トップ</a> ／ <a href="{r}/column/">コラム</a></p>
    <div class="news-meta"><time datetime="{c["date"]}">{c["date"].replace("-", ".")}</time><span class="news-cat">{E(c["category"])}</span></div>
    <h1 class="nd-title">{E(c["title"])}</h1>
    <p class="nd-lead">{E(c["lead"])}</p>
  </div>
</section>
<section class="nd-sec">
  <div class="wrap nd-wrap">
    {body}
  </div>
</section>
<section class="nd-sec nd-apply">
  <div class="wrap nd-wrap">
    <h2>気になることは、LINEで聞いてください</h2>
    <p>配信の経験がなくても大丈夫です。</p>
    <div class="btns">{line_btn()}</div>
    <p class="note pp-link">ご相談の前に、<a href="/privacy/">プライバシーポリシー</a>をご確認ください。</p>
  </div>
</section>
</main>

{footer(r)}
</body>
</html>
'''
    return page


WHY = (Path(__file__).resolve().parent / "partials" / "why.html").read_text(encoding="utf-8")
FV = (Path(__file__).resolve().parent / "partials" / "fv.html").read_text(encoding="utf-8")
STAFF = (Path(__file__).resolve().parent / "partials" / "staff.html").read_text(encoding="utf-8")

SUPPORT = [
    ("コーチがつく", "所属するライバーにコーチがつき、配信の悩みや状態を一緒に整理します。"),
    ("ライバー同士で振り返る", "ライバー同士がコーチとして対話し、状態を整え、次の配信で新しいやり方を試します。"),
    ("一人ひとりの紹介ページ", "ご希望の方には、掲載内容を一緒に確認し、ご本人の同意を得たうえで紹介ページを作成します。活動報告や新しい挑戦を掲載し、紹介ページを更新していきます。"),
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

    column_sec = ""
    cols = columns(preview)
    if cols:
        column_sec = f'''<!-- COLUMN -->
<section id="column">
  <div class="wrap">
    <h2>コラム</h2>
    {column_list(cols[:3], r)}
    <div class="btns"><a class="textlink" href="{r}/column/">コラムをすべて見る</a></div>
  </div>
</section>
'''

    faq = [
        ("配信をしたことがなくても大丈夫ですか？", "大丈夫です。配信の準備やテーマ選びから、コーチや仲間と一緒に考えられます。"),
        ("費用や報酬はどうなっていますか？", "初期費用は0円です。登録料・運用費・研修費は、すべて無料です。報酬の条件は、面談の際にご説明します。"),
        ("活動の条件はありますか？", "TikTok LIVE の報酬制度やイベントには、配信日数や時間などの条件があります。事務所としての活動条件は、面談の際にご説明します。"),
        ("仕事や学校と両立できますか？", "生活のペースをお聞きしたうえで、続け方を一緒に考えます。"),
        ("顔出しは必須ですか？", "顔出しは自由です。顔を出さない配信も選べます。どんな見せ方がよいかは、一緒に考えます。"),
        ("年齢の条件はありますか？", "所属のお申し込みは、満18歳以上の方が対象です。TikTok LIVEの利用条件も事前に確認します。"),
    ]
    faq_html = "\n".join(f'      <details><summary><span>{E(q)}</span></summary><div class="d-body">{E(a)}</div></details>' for q, a in faq)
    faq_html += "\n" + guide_faq_html()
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
<!-- FV：青い波が覆って引き、ロゴの線・見出し・ライム。下の波にときどきクジラ（部品は tools/partials/fv.html） -->
{FV}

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
      <li><b>初期費用</b>0円</li>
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
    <ul class="liver-grid n{min(len(livers), 4)}" data-autoflow="3500">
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

<!-- 相談にのる担当者・コーチ（部品は tools/partials/staff.html） -->
{STAFF}
{news_sec}
{column_sec}<!-- FLOW & FAQ -->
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
        <p class="note pp-link">ご相談の前に、<a href="/privacy/">プライバシーポリシー</a>をご確認ください。</p>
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

<a class="float-line" href="{E(SITE.get("line_url") or (r + "/contact/#join"))}" target="_blank" rel="noopener">LINEで相談</a>
<script src="/assets/reveal.js"></script>
<script src="/assets/autoflow.js?v=20261209a"></script>
<script src="/assets/lab-anim.js?v=20261209a"></script>
<script src="/assets/lab-critters.js?v=20261209a"></script>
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
      <p class="note pp-link">ご相談の前に、<a href="/privacy/">プライバシーポリシー</a>をご確認ください。</p>
    </div>
  </div>
</section>

<section id="business" style="border-top:0;padding-top:0">
  <div class="wrap">
    <div class="ccard wide">
      <span class="ccard-k">企業・団体の方</span>
      <h2>お仕事のご依頼・ご相談</h2>
      <p>PR配信やイベント出演など、所属ライバーへのお仕事のご相談を受け付けています。</p>
      <form class="biz-form" id="biz-form" action="/contact/send.php" method="post" data-email="{E(email)}">
        <input type="hidden" name="liver_name" value="">
        <div class="hp" aria-hidden="true"><label>ウェブサイト（入力しないでください）<input name="website" tabindex="-1" autocomplete="off"></label></div>
        <label><span class="lb">会社名・団体名<span class="req">必須</span></span><input name="company" required autocomplete="organization"></label>
        <label><span class="lb">ご担当者名<span class="req">必須</span></span><input name="person" required autocomplete="name"></label>
        <label><span class="lb">メールアドレス<span class="req">必須</span></span><input name="email" type="email" required autocomplete="email"></label>
        <label><span class="lb">ご相談したいライバー<span class="opt">任意</span></span><select name="liver"><option value="">未定・おまかせ</option>{opts}</select></label>
        <label><span class="lb">ご相談内容<span class="req">必須</span></span><textarea name="body" rows="6" required placeholder="内容、時期、ご予算の目安など"></textarea></label>
        <p class="note">送信前に、<a href="/privacy/">プライバシーポリシー</a>をご確認ください。</p>
        <button class="btn" type="submit">送信する</button>
        <p class="note form-msg" role="status"></p>
      </form>
    </div>
  </div>
</section>
</main>

{footer(r)}
<script>
// ?liver=slug で来たとき、対象ライバーを選んだ状態にする。
// 送信はサーバー（/contact/send.php）から info@coembody.jp にメールで届ける。
// サーバーがPHPを動かせない場所（仮サイトなど）では、メールアプリを開く方法に切り替える。
(function(){{
  var f=document.getElementById('biz-form'),q=new URLSearchParams(location.search).get('liver');
  if(q){{f.liver.value=q;}}
  var msg=f.querySelector('.form-msg'),btn=f.querySelector('button[type=submit]');
  function liverName(){{return f.liver.value?f.liver.options[f.liver.selectedIndex].text:'';}}
  function viaMailApp(){{
    var to=f.dataset.email,liver=liverName()||'未定・おまかせ';
    var body='会社名：'+f.company.value+'\\nご担当者：'+f.person.value+'\\nメール：'+f.email.value+'\\n対象ライバー：'+liver+'\\n\\n'+f.body.value;
    location.href='mailto:'+to+'?subject='+encodeURIComponent('【お仕事のご相談】'+liver)+'&body='+encodeURIComponent(body);
  }}
  f.addEventListener('submit',function(e){{
    e.preventDefault();
    f.liver_name.value=liverName();
    btn.disabled=true;btn.textContent='送信中…';msg.className='note form-msg';msg.textContent='';
    fetch(f.action,{{method:'POST',body:new FormData(f),headers:{{'Accept':'application/json'}}}})
      .then(function(r){{return r.json().then(function(j){{return {{status:r.status,j:j}};}},function(){{throw new Error('no-php');}});}})
      .then(function(res){{
        if(res.j.ok){{
          msg.className='form-msg ok';msg.textContent=res.j.message;f.reset();
          if(typeof gtag==='function')gtag('event','business_inquiry_sent',{{liver:f.liver_name.value||'none'}});
        }}else{{msg.className='form-msg ng';msg.textContent=res.j.message;}}
      }})
      .catch(function(){{viaMailApp();}})
      .then(function(){{btn.disabled=false;btn.textContent='送信する';}});
  }});
}})();
</script>
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- 条件ページ（未確定のため項目のみ）
def build_conditions():
    items = [("報酬", "報酬の仕組みと、受け取り方"), ("費用", "初期費用は0円。登録料・運用費・研修費は、すべて無料です"),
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
      <div class="btns">{line_btn("LINEで相談する")}<a class="textlink" href="/join/">所属案内に戻る</a></div>
    </div>
  </div>
</section>
</main>

{footer("")}
</body>
</html>
'''
    return page


# ---------------------------------------------------------------- プライバシーポリシー
def build_privacy():
    c = SITE
    email = c.get("contact_email") or ""
    contact_lines = [f"事業者名：{E(c['company'])}"]
    if filled(c.get("company_address")):
        contact_lines.append(f"所在地：{E(c['company_address'])}")
    if filled(c.get("company_representative")):
        contact_lines.append(f"代表取締役：{E(c['company_representative'])}")
    contact_lines.append(f"メールアドレス：<a href=\"mailto:{E(email)}\">{E(email)}</a>" if email
                         else '窓口：<a href="/contact/">お問い合わせページ</a>')
    sec = [
        ("1. 取得する情報", [
            "当社は、本サイトおよび本サイトから案内するLINE公式アカウントを通じて、次の情報を取得することがあります。",
            ["所属に関するご相談：LINEの表示名、プロフィール画像、メッセージの内容、ご本人が送信した年齢・配信状況などの情報",
             "お仕事のご依頼・ご相談：会社名・団体名、ご担当者名、メールアドレス、ご相談内容",
             "本サイトへのアクセス情報：IPアドレス、ブラウザの種類、閲覧したページ、閲覧日時など"],
        ]),
        ("2. 利用目的", [
            "取得した個人情報は、次の目的のために利用します。",
            ["所属に関するご相談への回答、面談の日程調整およびご案内",
             "お仕事のご依頼・ご相談への回答、所属ライバーとの調整",
             "当社のサービスに関するご案内",
             "本サイトおよびサービスの改善",
             "法令に基づく対応"],
        ]),
        ("3. 年齢について", [
            "所属のお申し込みは、満18歳以上の方を対象としています。",
        ]),
        ("4. 第三者提供", [
            "当社は、法令に定める場合を除き、あらかじめご本人の同意を得ることなく、個人情報を第三者に提供しません。",
        ]),
        ("5. 委託", [
            "当社は、利用目的の達成に必要な範囲で、個人情報の取り扱いを外部の事業者に委託することがあります。その場合は、個人情報を適切に取り扱う事業者を選び、必要かつ適切な監督を行います。",
        ]),
        ("6. 外部サービスの利用", [
            "本サイトでは、次の外部サービスを利用しています。これらのサービスにおける情報の取り扱いは、各事業者のプライバシーポリシーに従います。",
            ["LINE公式アカウント（LINEヤフー株式会社）：所属に関するご相談の窓口として",
             "Cloudflare（Cloudflare, Inc.）：本サイトの配信のため。配信の過程でアクセス情報が処理されます",
             "Google Fonts（Google LLC）：本サイトの文字表示のため。表示の際に、閲覧者のIPアドレスなどがGoogleに送信されます"],
            "これらの事業者は外国にサーバーを置いている場合があり、その場合は外国にある第三者のもとで情報が取り扱われることがあります。",
        ]),
        ("7. Cookie・アクセス解析", [
            "本サイトでは、サービスの改善を目的として、Googleアナリティクス（Google LLC）等のアクセス解析ツールを使用することがあります。これらのツールはCookieを使用してアクセス情報を収集しますが、個人を特定する情報は含まれません。収集された情報は、各ツール提供事業者のプライバシーポリシーに従って管理されます。Cookieは、ブラウザの設定により無効にすることができます。",
        ]),
        ("8. 安全管理措置", [
            "当社は、取得した個人情報の漏えい・滅失・毀損を防ぐため、次のような措置を講じます。",
            ["個人情報を取り扱う者を必要な範囲に限定し、取り扱いのルールを定める",
             "個人情報を取り扱う機器・アカウントへのアクセス制限と、認証の管理を行う",
             "個人情報を取り扱う者に対し、適切な取り扱いについて周知する"],
        ]),
        ("9. 開示・訂正・利用停止等のご請求", [
            "ご本人から、保有個人データの利用目的の通知、開示、内容の訂正・追加・削除、利用の停止・消去、第三者への提供の停止のご請求があった場合は、ご本人であることを確認したうえで、法令に従い遅滞なく対応します。ご請求は、下記のお問い合わせ窓口までご連絡ください。",
        ]),
        ("10. お問い合わせ窓口", [
            "個人情報の取り扱いに関するご質問・ご相談、苦情のお申し出は、次の窓口までご連絡ください。",
            "<br>".join(contact_lines),
        ]),
        ("11. 改定", [
            "当社は、法令の変更やサービス内容の変更に応じて、本ポリシーを改定することがあります。改定後のポリシーは、本ページに掲載した時点から効力を生じます。",
        ]),
    ]
    body = []
    for h, parts in sec:
        inner = []
        for x in parts:
            if isinstance(x, list):
                inner.append("<ul>" + "".join(f"<li>{E(i)}</li>" for i in x) + "</ul>")
            elif x.startswith("事業者名"):
                inner.append(f'<p class="pp-contact">{x}</p>')
            else:
                inner.append(f"<p>{E(x)}</p>")
        body.append(f"<section class=\"pp-sec\"><h2>{E(h)}</h2>{''.join(inner)}</section>")
    page = head("プライバシーポリシー｜Invent on the way", "Invent on the way（CoEmbody株式会社）のプライバシーポリシー。")
    page += header("", False, False)
    page += f'''

<main>
<section class="subpage-head" style="border-top:0">
  <div class="wrap">
    <p class="crumb"><a href="/">トップ</a> ／ プライバシーポリシー</p>
    <h1>プライバシーポリシー</h1>
    <p class="lead">{E(c["company"])}（以下「当社」）は、当社が運営するライバー事務所「Invent on the way」のウェブサイト（以下「本サイト」）において、ご利用者の個人情報を適切に取り扱うため、以下のとおりプライバシーポリシーを定めます。</p>
  </div>
</section>
<section style="border-top:0;padding-top:16px">
  <div class="wrap pp">
    {"".join(body)}
    <p class="pp-date">制定日：2026年11月30日<br>{E(c["company"])}</p>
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
    if path.suffix == ".html":
        text = wrap_html(text)      # 日本語を文節の切れ目だけで改行させる（iPhone対策）
    path.write_text(text, encoding="utf-8")


def column_sitemap(cols):
    """公開コラムだけをGoogle向けの別サイトマップにする。既存 sitemap.xml は変更しない。"""
    urls = ["https://invent.coembody.jp/column/"]
    urls += [f"https://invent.coembody.jp/column/{c['slug']}/" for c in cols]
    entries = "\n".join(f"  <url><loc>{E(url)}</loc></url>" for url in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + entries + '\n</urlset>\n')


def build(livers, news, out, r, photos_dir, preview):
    global COLUMN_NAV
    cols = columns(preview)
    COLUMN_NAV = bool(cols)
    if cols:
        write(out / "column" / "index.html", column_index(cols, livers, news, r, preview))
        for c in cols:
            write(out / "column" / c["slug"] / "index.html", column_page(c, livers, news, r, preview))
        if not preview:
            write(out / "sitemap-column.xml", column_sitemap(cols))
    write(out / "index.html", build_top(livers, news, r, photos_dir, preview))
    write(out / "livers" / "index.html", liver_list_page(livers, r, photos_dir, preview))
    for l in livers:
        write(out / "livers" / l["slug"] / "index.html", build_liver(l, livers, news, r, photos_dir, preview))
    write(out / "contact" / "index.html", build_contact(livers, r, preview))
    for n in news:
        if filled(n.get("slug")):
            write(out / "news" / n["slug"] / "index.html", build_news(n, livers, news, r))


def sync_join():
    """手編集の「所属について」ページのヘッダーとフッターを、共通のものに揃える。"""
    p = PUB / "join" / "index.html"
    s = p.read_text(encoding="utf-8")
    s = re.sub(r"<header>.*?</header>", header("", bool(load("news.json")["news"]),
                                               any(l.get("pickup") for l in load("livers.json")["livers"])), s, count=1, flags=re.S)
    s = re.sub(r"<footer>.*?</footer>", footer(""), s, count=1, flags=re.S)
    s = re.sub(r"<!-- FAQ-GUIDE -->.*?<!-- /FAQ-GUIDE -->",
               lambda m: "<!-- FAQ-GUIDE -->\n" + guide_faq_html() + "\n      <!-- /FAQ-GUIDE -->", s, count=1, flags=re.S)
    fonts = re.search(r'<link href="https://fonts.googleapis.com/css2\?[^"]*" rel="stylesheet">(\n<link rel="stylesheet" href="https://use.typekit.net/[^"]*">)?', head("", "")).group(0)
    s = re.sub(r'<link href="https://fonts.googleapis.com/css2\?[^"]*" rel="stylesheet">(\n<link rel="stylesheet" href="https://use.typekit.net/[^"]*">)?',
               lambda m: fonts, s, count=1)
    s = re.sub(r"<!-- GA4 -->.*?analytics\.js\" defer></script>\n", "", s, flags=re.S)
    s = s.replace("</head>", ga4_tag() + "</head>", 1)
    p.write_text(wrap_html(s), encoding="utf-8")
    lab = PUB / "lab" / "index.html"
    if lab.exists():
        lab.write_text(wrap_html(lab.read_text(encoding="utf-8")), encoding="utf-8")


if __name__ == "__main__":
    prod_l, prod_n = load("livers.json")["livers"], load("news.json")["news"]
    build(prod_l, prod_n, PUB, "", "/assets/livers", preview=False)
    COLUMN_NAV = bool(columns(False))
    write(PUB / "conditions" / "index.html", build_conditions())
    write(PUB / "privacy" / "index.html", build_privacy())
    sync_join()
    pv_l, pv_n = load("livers.preview.json")["livers"], load("news.preview.json")["news"]
    build(pv_l, pv_n, PUB / "preview", "/preview", "/preview/photos", preview=True)
    print("本番:", len(prod_l), "人 / 確認用:", len(pv_l), "人 を出力しました")
