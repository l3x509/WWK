#!/usr/bin/env python3
"""Puts the "Check a movie" button (links to /title) in the top bar of every article and info page.

Usage (from app/):   python3 tools/add_nav_search.py
Also makes sure the page loads /wwk-core.css, which styles the button and the search box.
It also turns every plain-text site name (byline, footer) into a link home.
Safe to re-run: pages that already have both are left alone. The homepage and /title are hand-built.
"""
import pathlib, re

BTN = """<a href="/title" class="nav-find" aria-label="Check a movie"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Check<span class="nf-x"> a movie</span></span></a>"""
CSS = '<link rel="stylesheet" href="/wwk-core.css"/>'
HOME = '<a class="brand-home" href="/" aria-label="WatchWithKids home">'
BRAND = [  # plain text -> linked
    ('<span>🍿 WatchWithKids</span>', '<span>' + HOME + '🍿 WatchWithKids</a></span>'),
    ('🍿 <strong>WatchWithKids</strong>', HOME + '🍿 <strong>WatchWithKids</strong></a>'),
    ('<p class="footer-sub">🍿 WATCHWITHKIDS ·', '<p class="footer-sub">' + HOME + '🍿 WATCHWITHKIDS</a> ·'),
]
SKIP = {"index.html", "title.html", "list.html", "404.html"}

def link_brand(s):
    for plain, linked in BRAND:
        if linked not in s: s = s.replace(plain, linked)
    return s

def main():
    pub = pathlib.Path("public"); done = 0
    for f in sorted(pub.glob("*.html")) + sorted((pub / "blog").glob("*.html")):
        if f.name in SKIP: continue
        s = old = f.read_text(encoding="utf-8")
        if 'href="/wwk-core.css' not in s: s = s.replace("</head>", CSS + "\n</head>", 1)
        nav = re.search(r"<nav>.*?</nav>", s, re.S)
        if nav and "nav-find" not in nav.group(0):
            n = nav.group(0)
            if '<div class="nav-links">' in n:
                n2 = re.sub(r"(\n?)(\s*)</div>\s*</nav>$", lambda m: "\n    " + BTN + "\n  </div>\n</nav>", n)
            else:  # logo left, one link right
                n2 = re.sub(r'(<a class="nav-back" href="/">[^<]*</a>)\s*</nav>$', lambda m: '<div class="nav-right">' + m.group(1) + BTN + "</div>\n</nav>", n)
            assert n2 != n, f
            s = s.replace(n, n2, 1)
        s = link_brand(s)
        if s != old: f.write_text(s, encoding="utf-8"); done += 1
    home = pub / "index.html"
    s = home.read_text(encoding="utf-8")
    if link_brand(s) != s: home.write_text(link_brand(s), encoding="utf-8"); done += 1
    print(f"nav search: updated {done}")

if __name__ == "__main__":
    main()
