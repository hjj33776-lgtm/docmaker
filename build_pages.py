"""서식별 정적 페이지(/slug/index.html) 생성기.

index.html(앱)을 기준으로 서식마다 제목·설명·canonical·og와
자바스크립트 없이도 읽히는 안내(noscript)를 넣은 페이지를 만든다.
사용: python3 build_pages.py
"""
import asyncio
import html
import pathlib
import re
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).parent.resolve()
BASE = "https://forms.pickteller.com"
PORT = 8791


def serve():
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    httpd = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def load(rows):
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        await page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
        await page.wait_for_timeout(400)
        data = await page.evaluate(
            """() => ({
                routes: window.DOC_ROUTES,
                docs: window.DOCS.map(d => ({id: d.id, name: d.name, one: d.one, desc: d.desc})),
                guides: Object.fromEntries(Object.entries(window.GUIDES).map(([k, g]) => [k, {
                    title: g.title, time: g.time, cost: g.cost,
                    steps: g.steps.map(s => [s.t, s.d.replace(/<[^>]+>/g, '')]),
                    glossary: g.glossary || []
                }]))
            })"""
        )
        await browser.close()
    return data


def esc(s):
    return html.escape(str(s), quote=False)


def noscript_block(doc, guide, routes):
    others = [d for d in routes if d["id"] != doc["id"]]
    parts = [
        '<noscript class="seo-fallback" style="display:block;padding:16px 18px;font-size:13px;line-height:1.7;color:#344054">',
        f'<h2 style="font-size:15px;margin:0 0 6px">{esc(doc["name"])} — {esc(doc["one"])}</h2>',
        f'<p style="margin:0 0 6px">{esc(doc["desc"])}</p>',
        '<p style="margin:0 0 10px">작성 화면을 쓰려면 브라우저에서 자바스크립트를 켜 주세요. '
        '입력값은 서버로 전송·저장되지 않고, 만든 문서는 A4로 인쇄하거나 PDF로 저장하면 됩니다.</p>',
    ]
    if guide:
        parts.append(f'<h3 style="font-size:14px;margin:12px 0 4px">{esc(guide["title"])}</h3>')
        parts.append(f'<p style="margin:0 0 6px">걸리는 시간 · {esc(guide["time"])} / 드는 비용 · {esc(guide["cost"])}</p>')
        parts.append("<ol style='margin:0 0 10px;padding-left:18px'>")
        for t, d in guide["steps"]:
            parts.append(f"<li><b>{esc(t)}</b> — {esc(d)}</li>")
        parts.append("</ol>")
        if guide["glossary"]:
            parts.append('<h3 style="font-size:14px;margin:12px 0 4px">자주 나오는 어려운 말</h3><dl style="margin:0">')
            for term, definition in guide["glossary"]:
                parts.append(f"<dt><b>{esc(term)}</b></dt><dd style='margin:0 0 6px'>{esc(definition)}</dd>")
            parts.append("</dl>")
    parts.append('<h3 style="font-size:14px;margin:12px 0 4px">다른 서식</h3><ul style="margin:0;padding-left:18px">')
    for o in others:
        parts.append(f'<li><a href="/{esc(o["slug"])}/">{esc(o["name"])}</a> — {esc(o["one"])}</li>')
    parts.append("</ul>")
    parts.append(
        '<p style="margin:12px 0 0;color:#667085">1분 서식 자판기는 법률 자문·대리 서비스가 아닙니다. '
        '공개된 법령과 표준 서식 구조를 참고해 문서 작성을 돕는 도구이며, 구체적인 사안의 판단·소송 수행은 '
        '전문가와 상담하시기 바랍니다.</p>'
    )
    parts.append("</noscript>")
    return "\n".join(parts)


def build(base_html, doc, guide, routes):
    route = next(r for r in routes if r["id"] == doc["id"])
    url = f'{BASE}/{route["slug"]}/'
    out = base_html
    out = re.sub(r"<title>.*?</title>", f"<title>{esc(route['title'])}</title>", out, count=1, flags=re.S)
    out = re.sub(r'<meta name="description" content="[^"]*">',
                 f'<meta name="description" content="{html.escape(route["desc"], quote=True)}">', out, count=1)
    out = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', out, count=1)
    out = re.sub(r'<meta property="og:title" content="[^"]*">',
                 f'<meta property="og:title" content="{html.escape(route["title"], quote=True)}">', out, count=1)
    out = re.sub(r'<meta property="og:description" content="[^"]*">',
                 f'<meta property="og:description" content="{html.escape(route["desc"], quote=True)}">', out, count=1)
    out = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', out, count=1)
    out = out.replace("<body>", f'<body data-doc="{doc["id"]}">', 1)
    out = re.sub(r'(<h1 id="docTitle">).*?(</h1>)', lambda m: m.group(1) + esc(doc["name"]) + m.group(2), out, count=1)
    out = out.replace('<main class="app" id="app" data-pane="form">',
                      '<main class="app" id="app" data-pane="form">\n' + noscript_block(doc, guide, routes), 1)
    # 앱 스크립트가 붙기 전 상태에서도 제목이 맞도록 ld+json 이름도 서식명으로
    return out


def main():
    httpd = serve()
    try:
        data = asyncio.run(load(None))
    finally:
        httpd.shutdown()
    routes = data["routes"]
    order = [d["id"] for d in data["docs"]]
    by_id = {d["id"]: d for d in data["docs"]}
    routes_list = [dict(id=order_id, slug=routes[order_id]["slug"], title=routes[order_id]["title"],
                        desc=routes[order_id]["desc"], name=by_id[order_id]["name"],
                        one=by_id[order_id]["one"]) for order_id in order]
    base_html = (ROOT / "index.html").read_text(encoding="utf-8")
    for doc in data["docs"]:
        route = next(r for r in routes_list if r["id"] == doc["id"])
        page = build(base_html, doc, data["guides"].get(doc["id"]), routes_list)
        target = ROOT / route["slug"] / "index.html"
        target.parent.mkdir(exist_ok=True)
        target.write_text(page, encoding="utf-8")
        print("wrote", target.relative_to(ROOT))

    # 별칭(?doc=cert 등)으로 들어와도 404가 나지 않게: 별칭 경로는 대표 페이지로 안내
    alias_map = {"cert": "content-certified", "payment": "payment-order", "contract": "service-contract"}
    for alias, slug in alias_map.items():
        d = ROOT / alias
        d.mkdir(exist_ok=True)
        (d / "index.html").write_text(
            f'<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">'
            f'<title>이동 중…</title><link rel="canonical" href="{BASE}/{slug}/">'
            f'<meta name="robots" content="noindex,follow">'
            f'<meta http-equiv="refresh" content="0; url=/{slug}/"></head>'
            f'<body><p><a href="/{slug}/">여기로 이동합니다</a></p>'
            f'<script>location.replace("/{slug}/");</script></body></html>',
            encoding="utf-8")
        print("wrote alias", alias, "->", slug)


if __name__ == "__main__":
    main()
