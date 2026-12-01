"""日本語の文章に、文節の切れ目だけで改行するための目印（<wbr>）を入れる。

iPhone の Safari は CSS の「文節で改行」（word-break: auto-phrase）に対応していないため、
Google の BudouX で文節を区切り、切れ目に <wbr> を入れる。
CSS 側は word-break: keep-all（<wbr> と句読点の位置以外では改行しない）。
"""
import re
import budoux

_parser = budoux.load_default_japanese_parser()
_JA = re.compile(r"[぀-ヿ㐀-鿿]")
# 文字として扱わない要素（中身を触らない）
_SKIP = re.compile(r"(<(script|style|title|textarea|option|svg)\b.*?</\2>)", re.S | re.I)
_TEXT = re.compile(r">([^<>]+)<")
_ENT = re.compile(r"(&[#\w]+;)")


_WJ = "\u2060"  # WORD JOINER：この位置では改行させない
_CLOSE_THEN = re.compile(r"([」』）】])(?=[^\s」』）】、。])")
_LAT_JA = re.compile(r"([A-Za-z0-9]) (?=[\u3040-\u30ff\u3400-\u9fff])")
_JA_LAT = re.compile(r"(?<=[\u3040-\u30ff\u3400-\u9fff]) ([A-Za-z0-9])")


def _glue(c):
    """文節の中で、閉じかっこの直後・英字と日本語の間の空白では改行させない"""
    c = _CLOSE_THEN.sub(lambda m: m.group(1) + _WJ, c)
    c = _LAT_JA.sub(lambda m: m.group(1) + "\u00a0", c)
    c = _JA_LAT.sub(lambda m: "\u00a0" + m.group(1), c)
    return c


def _merge_brackets(chunks, limit=12):
    """「…」の中が短いときは、かっこの中で改行しないよう1つにまとめる"""
    out, buf = [], ""
    for c in chunks:
        if buf:
            buf += c
            if "」" in c or "』" in c or len(buf) > limit:
                out.append(buf); buf = ""
            continue
        if ("「" in c and "」" not in c.split("「")[-1]) or ("『" in c and "』" not in c.split("『")[-1]):
            buf = c
        else:
            out.append(c)
    if buf:
        out.append(buf)
    return out


def _merge_no(chunks, head=5, total=10):
    """「今の｜配信状況を」のように、短い「〇〇の」は次の言葉とひとまとまりにする"""
    out = []
    for c in chunks:
        if out and out[-1].endswith("の") and len(out[-1]) <= head and len(out[-1]) + len(c) <= total \
                and not c.startswith(("、", "。")):
            out[-1] += c
        else:
            out.append(c)
    return out


# 改行させない英語のまとまり
_KEEP = [("TikTok LIVE", "TikTok\u00a0LIVE"), ("Invent on the way", "Invent\u00a0on\u00a0the\u00a0way"), ("Invent on the Way", "Invent\u00a0on\u00a0the\u00a0Way")]


def _wrap_text(t):
    for a, b in _KEEP:
        t = t.replace(a, b)
    if not _JA.search(t):
        return t
    out = []
    for part in _ENT.split(t):
        if not part or _ENT.fullmatch(part) or not _JA.search(part):
            out.append(part)
            continue
        lead = part[: len(part) - len(part.lstrip())]
        tail = part[len(part.rstrip()):]
        core = part.strip()
        chunks = [_glue(c) for c in _merge_no(_merge_brackets(_parser.parse(core)))]
        out.append(lead + "<wbr>".join(chunks) + tail)
    return "".join(out)


def wrap_html(html):
    html = html.replace("<wbr>", "").replace("\u2060", "")   # 作り直しのたびに入れ直す
    # <body> の中だけを対象にする
    m = re.search(r"(<body[^>]*>)(.*)(</body>)", html, re.S)
    if not m:
        return html
    body = m.group(2)
    # split の結果は [文章, スキップ要素全体, 要素名, 文章, ...] の3つ組の繰り返し
    pieces = _SKIP.split(body)
    res = []
    for i, seg in enumerate(pieces):
        kind = i % 3
        if kind == 0:
            res.append(_TEXT.sub(lambda x: ">" + _wrap_text(x.group(1)) + "<", ">" + seg + "<")[1:-1])
        elif kind == 1:
            res.append(seg)                    # script・style などはそのまま
    return html[: m.start(2)] + "".join(res) + html[m.end(2):]
