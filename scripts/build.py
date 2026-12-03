#!/usr/bin/env python3
"""Build saimahitvaddadi.github.io from src/.

    python scripts/build.py --target prod      # -> dist/prod  (what github.io serves; see scripts/deploy_prod.py)
    python scripts/build.py --target dev       # -> dist/dev   (the private Claude artifact; full consulting hub,
                                               #    drafts, InteractiveRxn app under /interactiverxn/)

Sources (all under src/):
  site.json            routes, link map, series, threads, and the dev-only rules (one place)
  pages/*.dc.html      pages exported from the "Site Refresh — v3 design" canvas (template language:
                       {{ holes }}, <sc-for>, <sc-if>, onClick="{{ fn }}"; rendered in the browser by
                       assets/dc.js and pre-rendered to static HTML by scripts/prerender.py)
  posts/NN-slug.md     the blog posts: JSON front matter between --- lines, HTML body. Each post names its
                       series; site.json's "series" groups them, and a post's page, pager and aside only
                       ever show its own series (the first series listed is the primary one).
  posts/figures/<slug>/fig/*.json   rxfig figure specs
  templates/           Jinja2 templates for posts, the writing index and the page shell
  assets/              site.css, dc.js, writing.js, fonts, blog/rxfig.*
  icons.json           thread and post icons

Conventions follow Morphogen (the generator behind the design): design tokens in one place, pages as
data, self-hosted fonts, no third-party requests at runtime, a manifest of what was built, and a
critic-style check (scripts/check.py) for overflow and errors at phone and desktop widths.
"""
from __future__ import annotations

import argparse
import html
import json
import posixpath
import re
import shutil
import sys
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

sys.path.insert(0, str(Path(__file__).resolve().parent))
import content as page_content  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
FM = re.compile(r"^---\n(.*?)\n---\n", re.S)


# ---------------------------------------------------------------- URLs
def rel(from_route: str, to: str, file_style: bool) -> str:
    """Relative URL from a page (route ending in /) to an absolute site path, keeping #fragments."""
    if not to.startswith("/") or to.startswith("//"):
        return to
    path, frag = (to.split("#", 1) + [""])[:2]
    path, query = (path.split("?", 1) + [""])[:2]
    is_dir = path.endswith("/")
    target = path + ("index.html" if is_dir and file_style else "")
    r = posixpath.relpath(target if target != "" else "/", from_route if from_route.endswith("/") else posixpath.dirname(from_route) + "/")
    if is_dir and not file_style:
        r = (r + "/") if r != "." else "./"
    if r == ".":
        r = "./"
    return r + (("?" + query) if query else "") + (("#" + frag) if frag else "")


def rewrite_internal(markup: str, route: str, file_style: bool, origin: str) -> str:
    def fix(m):
        attr, q, url = m.group(1), m.group(2), m.group(3)
        u = url
        if u.startswith(origin):
            u = u[len(origin):] or "/"
        if u.startswith("/") and not u.startswith("//"):
            u = rel(route, u, file_style)
        return f"{attr}={q}{u}{q}"
    return re.sub(r'\b(href|src|data-rxfig)=(["\'])([^"\']*)\2', fix, markup)


# ---------------------------------------------------------------- design-canvas pages
def parse_dc(path: Path) -> dict:
    # page copy lives in src/content/pages/<Page>.json (editable in the CMS); see scripts/content.py
    s = page_content.apply(path.read_text(), page_content.load(path.name.removesuffix(".dc.html")))
    title = re.search(r"<title>(.*?)</title>", s, re.S).group(1).strip()
    helm = s[s.find("<helmet>") + 8: s.find("</helmet>")]
    style = "\n".join(re.findall(r"<style>(.*?)</style>", helm, re.S))
    markup = s[s.find("</helmet>") + 9: s.rfind("</x-dc>")].strip()
    m = re.search(r"<script type=\"text/x-dc\" data-dc-script(?: data-props='(.*?)')?>(.*?)</script>", s, re.S)
    props_spec = json.loads(html.unescape(m.group(1))) if m and m.group(1) else {}
    props = {k: v.get("default") for k, v in props_spec.items() if not k.startswith("$") and isinstance(v, dict) and "default" in v}
    code = m.group(2).strip() if m else "class Component extends DCLogic { renderVals() { return {}; } }"
    # the canvas fixes each frame's height; on the site the page just fills the window
    markup = re.sub(r"^(<div style=\"[^\"]*?)min-height: \d+px", r"\1min-height: 100vh", markup, count=1)
    return {"title": title, "style": style, "markup": markup, "code": code, "props": props}


def map_dc_links(markup: str, links: dict, target: str) -> str:
    def fix(m):
        name, frag = m.group(1), m.group(2) or ""
        dest = links.get(name)
        if isinstance(dest, dict):
            dest = dest.get(target) or dest.get("prod")
        if dest is None:
            return m.group(0)
        return f'href="{dest}{frag}"'
    return re.sub(r'href="([A-Za-z0-9_]+)\.dc\.html(#[^"]*)?"', fix, markup)


def fill_placeholders(markup: str, site: dict) -> str:
    return (markup.replace("mailto:[email]", "mailto:" + site["email"]).replace("Email [email]", "Email " + site["email"])
            .replace("https://www.linkedin.com/in/[handle]", site["linkedin"]))


# ---------------------------------------------------------------- prod / dev variants
def strip_marked(markup: str, attr: str) -> str:
    """Remove every element whose opening tag carries `attr` (with its whole subtree)."""
    while True:
        m = re.search(r"<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\s" + re.escape(attr) + r"(?=[\s>=])[^>]*>", markup)
        if not m:
            return markup
        tag, depth, i = m.group(1), 1, m.end()
        pat = re.compile(r"<(/?)" + tag + r"\b[^>]*?(/?)>", re.I)
        while depth and (n := pat.search(markup, i)):
            if n.group(1):
                depth -= 1
            elif not n.group(2):
                depth += 1
            i = n.end()
        markup = markup[:m.start()] + markup[i:]


def variant(markup: str, cfg: dict, target: str) -> str:
    """Apply the prod rules in site.json ("prod"); dev keeps everything except prod-only stand-ins."""
    if target != "prod":
        return strip_marked(markup, "data-prod-only").replace(" data-dev-only", "")
    rules = cfg.get("prod", {})
    markup = strip_marked(markup, "data-dev-only").replace(" data-prod-only", "")
    for pat, repl in rules.get("remove_text", []):
        markup = re.sub(pat, repl, markup)
    hide = rules.get("hide_links_to", [])
    if hide:
        markup = re.sub(r'<a\b[^>]*href="(?:' + "|".join(map(re.escape, hide)) + r')\.dc\.html[^"]*"[^>]*>.*?</a>', "", markup, flags=re.S)
    if not rules.get("posts", True):  # no links to individual posts while the series is dev-only
        markup = re.sub(r'<a\b[^>]*href="(?:' + re.escape(cfg["site"]["origin"]) + r')?/blog/[a-z0-9-]+/[^"]*"[^>]*>.*?</a>', "", markup, flags=re.S)
    return markup


def hidden_on_prod(route: str, cfg: dict) -> bool:
    return any(route.startswith(p) for p in cfg.get("prod", {}).get("hide_route_prefixes", []))


# ---------------------------------------------------------------- posts
def load_posts(target: str, dev_only: dict, cfg: dict | None = None) -> list[dict]:
    posts = []
    if target == "prod" and cfg is not None and not cfg.get("prod", {}).get("posts", True):
        return posts
    for p in sorted((SRC / "posts").glob("*.md")):
        s = p.read_text()
        m = FM.match(s)
        meta = json.loads(m.group(1))
        meta["body"] = s[m.end():]
        meta["n_figs"] = len(re.findall(r'data-rxfig="', meta["body"]))
        if meta.get("status", "published") != "published" and not (target == "dev" and dev_only.get("draft_posts")):
            continue
        posts.append(meta)
    posts.sort(key=lambda x: x["order"])
    return posts


def group_by_series(posts: list[dict], series: dict) -> list[dict]:
    """One group per series in site.json order: its config plus the posts that name it.

    Numbers each post inside its own series as `part`, so a post page reads "03 of 11" for its
    own series rather than "29 of 37" for the whole blog. For the primary series part == order,
    which keeps its 26 pages byte-identical to before this grouping existed.
    """
    groups = []
    for sid, cfg in series.items():
        if sid.startswith("_"):
            continue
        members = [p for p in posts if p.get("series") == cfg["title"]]
        for i, p in enumerate(members):
            p["part"] = i + 1
        groups.append({"id": sid, "title": cfg["title"], "lede": cfg.get("lede", ""),
                       "threads": cfg.get("threads", []), "posts": members})
    known = {g["title"] for g in groups}
    stray = sorted({p.get("series") for p in posts} - known)
    if stray:
        raise SystemExit(f"posts name a series that is not in site.json's \"series\": {stray}")
    return groups


# ---------------------------------------------------------------- build
def build(target: str, out: Path) -> dict:
    cfg = json.loads((SRC / "site.json").read_text())
    text = SRC / "content" / "site.json"  # site-wide copy edited in the CMS (labels only; rules stay in site.json)
    if text.exists():
        t = json.loads(text.read_text())
        cfg["site"].update({k: v for k, v in t.get("site", {}).items() if v})
        for th in t.get("threads", []):
            if th.get("id") in cfg["threads"]:
                cfg["threads"][th["id"]].update({k: th[k] for k in ("label", "blurb") if th.get(k)})
    site, dev_only = cfg["site"], cfg["dev_only"] if target == "dev" else {}
    file_style = target == "dev"
    icons = {k: v.replace("'", '"') for k, v in json.loads((SRC / "icons.json").read_text()).items() if not k.startswith("_")}
    threads = cfg["threads"]
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    env = Environment(loader=FileSystemLoader(str(SRC / "templates")), autoescape=select_autoescape(["html"]))
    partials = SRC / "templates" / "partials"
    built: list[str] = []

    def write(route: str, text: str):
        dest = out / route.lstrip("/") / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text)
        built.append(route)

    def shell(route):
        return {"site": site, "target": target, "route": route, "extra_css": [], "extra_head": [], "scripts": [], "tail": [],
                "u": lambda p: rel(route, p, file_style)}

    def nav_writing() -> str:
        """The Writing dropdown for the ribbon, built from site.json so it cannot drift.

        Dev lists the series; prod lists the topics shown on the overview, because the series
        names are themselves dev-only content and the ribbon is on every public page.
        """
        dot = lambda c: f'<i style="background:{c}"></i>'
        dev_items = "".join(
            f'<a data-dev-only href="/blog/#s-{g["id"]}">'
            f'{dot(threads[g["threads"][0]]["colour"]) if g.get("threads") else ""}'
            f'<span>{html.escape(g["title"])}</span><b>{len(g["posts"])}</b></a>'
            for g in groups if g["posts"]
        )
        prod_items = "".join(
            f'<a data-prod-only href="/blog/#t-{t}">{dot(threads[t]["colour"])}'
            f'<span>{html.escape(threads[t]["label"])}</span></a>'
            for t in primary["threads"]
        )
        total = sum(len(g["posts"]) for g in groups)
        allrow = (f'<a class="nv-all" href="Writing.dc.html"><span>All writing</span>'
                  f'<b data-dev-only>{total}</b></a>')
        return ('<button class="nv-tog" type="button" aria-expanded="false" aria-controls="nv-pop" '
                'aria-label="Writing sections"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" '
                'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
                '<path d="m6 9 6 6 6-6"/></svg></button>'
                f'<div class="nv-pop" id="nv-pop">{allrow}{dev_items}{prod_items}</div>')

    def prep(markup: str, route: str) -> str:
        markup = markup.replace("<!--nav-writing-->", nav_writing())
        # data-if-app / data-if-noapp: InteractiveRxn app links vs the "coming soon" stand-in
        markup = strip_marked(markup, "data-if-noapp" if app_avail else "data-if-app")
        markup = markup.replace(" data-if-app", "").replace(" data-if-noapp", "")
        markup = variant(markup, cfg, target)
        markup = map_dc_links(markup, cfg["links"], target)
        markup = fill_placeholders(markup, site)
        markup = re.sub(r"\b19([ -])post", lambda m: f"{n_posts}{m.group(1)}post", markup)  # the canvas was drawn at 19
        return rewrite_internal(markup, route, file_style, site["origin"])

    def dc_dest(name):
        d = cfg["links"].get(name)
        return d.get(target) or d.get("prod") if isinstance(d, dict) else d

    app_on = target == "dev" and dev_only.get("interactiverxn_app")
    # prod links to a hosted copy of the app only once site.json says it is public (prod.interactiverxn_public)
    app_avail = bool(app_on or (target == "prod" and cfg.get("prod", {}).get("interactiverxn_public")))
    posts = load_posts(target, dev_only, cfg)
    groups = group_by_series(posts, cfg["series"])
    primary, extra = groups[0], [g for g in groups[1:] if g["posts"]]
    all_groups = group_by_series(load_posts("dev", {"draft_posts": True}), cfg["series"])
    # Only the primary series was ever live on prod, so only its URLs need a redirect stub there --
    # and only the posts that were actually live then.  prod.stub_slugs freezes that set: deriving it
    # from the series would publish the slug of every primary-series post written after the split.
    all_slugs = cfg.get("prod", {}).get(
        "stub_slugs", [p["slug"] for p in all_groups[0]["posts"]]
    )
    # the canvas pages link to the primary series ("a 26-post series"), so count that one only
    n_posts = len(primary["posts"]) or len(all_groups[0]["posts"])

    # -- design-canvas pages
    (out / "assets" / "dc").mkdir(parents=True, exist_ok=True)
    for page in cfg["pages"]:
        if page.get("dev_only") and target != "dev":
            continue
        if target == "prod" and hidden_on_prod(page["route"], cfg):
            continue
        dc = page["dc"][target] if isinstance(page["dc"], dict) else page["dc"]
        d = parse_dc(SRC / "pages" / f"{dc}.dc.html")
        route = page["route"]
        code = re.sub(r"(['\"])([A-Za-z0-9_]+)\.dc\.html(#[^'\"]*)?\1",
                      lambda m: m.group(1) + rel(route, dc_dest(m.group(2)) + (m.group(3) or ""), file_style) + m.group(1) if dc_dest(m.group(2)) else m.group(0), d["code"])
        code = code.replace(site["origin"] + "/blog/", "/blog/")
        code = re.sub(r"(['\"])(/blog/[a-z0-9-]*/?)\1", lambda m: m.group(1) + rel(route, m.group(2), file_style) + m.group(1), code)
        jsname = f"{dc}--{route.strip('/').replace('/', '-') or 'home'}"
        (out / "assets" / "dc" / f"{jsname}.js").write_text(f"// {dc}: logic for the page's design-component template (see assets/dc.js)\nwindow.__DC = (function () {{\n{code}\nreturn Component;\n}})();\n")
        ctx = shell(route)
        first_p = re.search(r"<p[^>]*>([^<]{40,})", d["markup"])
        ctx.update(title=page.get("title", d["title"]), description=page.get("description") or (html.unescape(first_p.group(1)).strip()[:180] if first_p else site["description"]),
                   page_style=re.sub(r"body\{margin:0;?", "body{", d["style"]), markup=prep(d["markup"], route), prerender="",
                   props_json=json.dumps(d["props"]).replace("'", "&#39;"),
                   app_link=rel(route, "/interactiverxn/", file_style) if (app_avail and (page.get("app_banner") or route == "/projects/")) else None,
                   scripts=["/assets/dc.js", f"/assets/dc/{jsname}.js", "/assets/nav.js"])
        if target == "dev" and route.startswith("/consulting/") and dc == "ConsultPublic":
            ctx["dev_note"] = "this is the page visitors get on every /consulting/ route"
        write(route, env.get_template("dc_page.html").render(**ctx))

    # -- blog
    header = (partials / "header_writing.html").read_text()
    footer = (partials / "footer.html").read_text()
    theme = "window.RXFIG_THEME={ink:'#122323',muted:'#4D5F5F',rule:'#C5D5D5',bg:'#EEF8F8',accent:'#B33A1A'};"
    for g in groups:
        for i, p in enumerate(g["posts"]):
            route = f"/blog/{p['slug']}/"
            figsrc = SRC / "posts" / "figures" / p["slug"]
            if figsrc.exists():
                shutil.copytree(figsrc, out / route.lstrip("/"), dirs_exist_ok=True)
            ctx = shell(route)
            app_base = rel(route, "/interactiverxn/", file_style).replace("index.html", "") if (target == "dev" and dev_only.get("interactiverxn_app_links")) else None
            sp = g["posts"]
            ctx.update(title=f"{p['title']} — Mahit Vaddadi", description=p["description"], og_type="article", post=p, total=len(sp),
                       thread=threads[p["thread"]], icon=icons.get(p["slug"], ""), icons=icons, threads=threads, posts=sp,
                       prev=sp[i - 1] if i else None, next=sp[i + 1] if i + 1 < len(sp) else None,
                       body=rewrite_internal(p["body"], route, file_style, site["origin"]),
                       header=prep(header, route), footer=prep(footer, route),
                       app_link=None, extra_css=["/blog/assets/rxfig.css"],
                       extra_head=[f"<script>{theme}window.RXFIG_APP={json.dumps(app_base)};</script>"],
                       scripts=["/blog/assets/rxfig.mjs", "/assets/nav.js"])
            write(route, env.get_template("post.html").render(**ctx))
    # writing index (its copy is in src/content/writing.json, editable in the CMS)
    ctx = shell("/blog/")
    ctx["copy"] = json.loads((SRC / "content" / "writing.json").read_text())
    pp = primary["posts"]
    ctx.update(title="Writing — Mahit Vaddadi",
               description=f"{sum(len(g['posts']) for g in groups)} posts in {len([g for g in groups if g['posts']])} series: reaction data, Chemprop performance, molecular and antibody fingerprints, with interactive figures.",
               posts=pp, total=len(pp), threads=threads, thread_order=primary["threads"], icons=icons, extra_series=extra,
               series_groups=[g for g in groups if g["posts"]],
               all_threads=[t for t in threads if any(p["thread"] == t for g in groups for p in g["posts"])],
               all_total=sum(len(g["posts"]) for g in groups),
               all_minutes=sum(p["read_minutes"] for g in groups for p in g["posts"]),
               all_figures=sum(p["n_figs"] for g in groups for p in g["posts"]),
               n_figures=sum(p["n_figs"] for p in pp), total_minutes=sum(p["read_minutes"] for p in pp),
               header=prep(header, "/blog/"), footer=prep(footer, "/blog/"), extra_css=["/blog/assets/rxfig.css"],
               extra_head=[f"<script>{theme}window.RXFIG_APP=null;</script>"], scripts=["/blog/assets/rxfig.mjs", "/assets/nav.js", "/assets/writing.js"])
    if target == "prod" and cfg.get("prod", {}).get("writing") == "overview":
        ctx.update(title="Writing — Mahit Vaddadi",
                   description="Notes on reaction data, atom maps, kinetics and what 'similar reaction' means. First posts soon.",
                   extra_css=[], extra_head=[], scripts=[])
        write("/blog/", env.get_template("writing_overview.html").render(**ctx))
    else:
        write("/blog/", env.get_template("writing.html").render(**ctx))

    # -- redirects (old URLs keep working)
    redirects = dict(cfg["redirects"])
    if target == "prod":
        rh = cfg.get("prod", {}).get("redirect_hidden", {})
        for page in cfg["pages"]:
            r = page["route"]
            if hidden_on_prod(r, cfg) and not page.get("dev_only"):
                redirects[r] = next((v for k, v in rh.items() if r.startswith(k)), "/")
        if not cfg.get("prod", {}).get("posts", True):
            for slug in all_slugs:  # posts that were live from the old build now point at the overview
                redirects[f"/blog/{slug}/"] = rh.get("/blog/*", "/blog/")
    for old, new in redirects.items():
        tgt = rel(old, new, file_style)
        write(old, f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved</title><meta http-equiv="refresh" content="0; url={tgt}"><link rel="canonical" href="{site["origin"]}{new}"></head><body><p class="redirect">This page moved to <a href="{tgt}">{new}</a>.</p></body></html>')

    # -- assets
    shutil.copytree(SRC / "assets", out / "assets", dirs_exist_ok=True, ignore=shutil.ignore_patterns("blog"))
    shutil.copytree(SRC / "assets" / "blog", out / "blog" / "assets", dirs_exist_ok=True)
    rx = out / "blog" / "assets" / "rxfig.js"
    rx.rename(out / "blog" / "assets" / "rxfig.mjs")  # .mjs: loaded as a module by the shell
    for f in (SRC / "static").iterdir():
        if f.is_file():
            shutil.copy(f, out / f.name)

    # -- sitemap, llms.txt, manifest (on prod these list only public routes: hidden ones are
    #    redirect stubs, and naming them here would publish the names of unreleased work)
    public = [r for r in built if target == "dev" or r not in redirects]
    if target == "prod":
        (out / "sitemap-0.xml").write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
                                           + "".join(f"<url><loc>{site['origin']}{r}</loc></url>" for r in public) + "</urlset>\n")
        (out / "sitemap-index.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>{site["origin"]}/sitemap-0.xml</loc></sitemap></sitemapindex>\n')
        lines = [f"# {site['name']}", "", f"> {site['description']}", ""]
        for g in groups:
            if g["posts"]:
                lines += [f"## Writing: {g['title']}", ""]
                lines += [f"- [{p['title']}]({site['origin']}/blog/{p['slug']}/): {p['blurb']}" for p in g["posts"]]
                lines += [""]
        lines += ["", "## Pages", ""] + [f"- {site['origin']}{r}" for r in public if not r.startswith("/blog/")]
        (out / "llms.txt").write_text("\n".join(lines) + "\n")
    else:
        (out / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
    manifest = {"target": target, "routes": sorted(public), "built": len(built), "posts": [p["slug"] for p in posts], "external_origins": [],
                "dev_only_rules": dev_only, "file_style_links": file_style}
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    return manifest


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--target", choices=["prod", "dev"], required=True)
    ap.add_argument("--out", type=Path, default=None)
    a = ap.parse_args()
    out = a.out or ROOT / "dist" / a.target
    m = build(a.target, out)
    print(f"{a.target}: {m['built']} pages ({len(m['routes'])} public), {len(m['posts'])} posts -> {out}")


if __name__ == "__main__":
    main()
