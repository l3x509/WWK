#!/usr/bin/env python3
"""Adds a "Check any movie" box (links into /title?q=) to every blog article.

Usage (from app/):   python3 tools/add_title_box.py public/blog
Inserted just before the Friday signup block (<!--wwk-signup-->). Safe to re-run:
an existing box is replaced with the current version. Run add_signup_block.py first.
"""
import re, sys, pathlib

CSS = """
/* wwk-titlebox */
.titlebox{background:#10101e;border:1px solid #2a2a3a;border-radius:16px;padding:22px 24px;margin:36px 0 8px}
.titlebox h2{font-family:'Playfair Display',serif;font-size:21px;color:#fff;margin:0 0 6px;line-height:1.2}
.titlebox p{font-size:14px;color:#c8c8de;margin:0 0 14px}
.titlebox .wwk-searchbox{margin:0}
@media(max-width:480px){.titlebox{padding:20px 18px}}
"""
HTML = """<!--wwk-titlebox-->
<div class="titlebox" id="wwk-titlebox">
  <h2>Is it OK for my kids?</h2>
  <p>Type any movie or show to see its age rating, scary and sad levels, runtime and where to stream it.</p>
  <form class="wwk-searchbox has-btn" action="/title" method="get" role="search" data-wwk-search="blog" data-event="blog_title_search">
    <input type="search" name="q" enterkeyhint="search" placeholder="Type a movie or show" aria-label="Search a movie or show" maxlength="80" autocomplete="off" required/>
    <button type="submit">Check it</button>
  </form>
  <script defer src="/wwk-core.js"></script>
  <script defer src="/wwk-search.js"></script>
</div>
"""

def main(folder):
    done = skipped = 0
    for f in sorted(pathlib.Path(folder).glob("*.html")):
        s = f.read_text(encoding="utf-8")
        if "<!--wwk-signup-->" not in s:
            skipped += 1
            continue
        old = s
        s = re.sub(r"<!--wwk-titlebox-->.*?(?=<!--wwk-signup-->)", "", s, flags=re.S)
        s = re.sub(r"\n/\* wwk-titlebox \*/\n(?:(?:\.titlebox|@media\(max-width:480px\)\{\.titlebox)[^\n]*\n)*", "", s)
        s = s.replace("<!--wwk-signup-->", HTML + "<!--wwk-signup-->", 1)
        s = s.replace("</style>", CSS + "</style>", 1)
        if s == old:
            skipped += 1
            continue
        f.write_text(s, encoding="utf-8")
        done += 1
    print(f"titlebox: added {done}, skipped {skipped}")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "public/blog")
