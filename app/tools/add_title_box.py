#!/usr/bin/env python3
"""Adds a "Check any movie" box (links into /title?q=) to every blog article.

Usage (from app/):   python3 tools/add_title_box.py public/blog
Inserted just before the Friday signup block (<!--wwk-signup-->). Safe to re-run:
files that already contain the marker are skipped. Run add_signup_block.py first.
"""
import sys, pathlib

MARK = "<!--wwk-titlebox-->"
CSS = """
/* wwk-titlebox */
.titlebox{background:#10101e;border:1px solid #2a2a3a;border-radius:16px;padding:22px 24px;margin:36px 0 8px}
.titlebox h2{font-family:'Playfair Display',serif;font-size:21px;color:#fff;margin:0 0 6px;line-height:1.2}
.titlebox p{font-size:14px;color:#c8c8de;margin:0 0 14px}
.titlebox form{display:flex;gap:8px;max-width:460px}
.titlebox input{flex:1;min-width:0;background:#0a0a14;border:1px solid #2a2a3a;border-radius:100px;padding:11px 18px;color:#fff;font:inherit;font-size:15px}
.titlebox input:focus{outline:2px solid #f59e0b;outline-offset:1px}
.titlebox button{background:#f59e0b;color:#0a0a14;border:0;border-radius:100px;padding:11px 20px;font:inherit;font-size:15px;font-weight:700;cursor:pointer}
@media(max-width:480px){.titlebox form{flex-direction:column}.titlebox{padding:20px 18px}}
"""
HTML = """<!--wwk-titlebox-->
<div class="titlebox" id="wwk-titlebox">
  <h2>Is it OK for my kids?</h2>
  <p>Type any movie or show to see its age rating, scary and sad levels, runtime and where to stream it.</p>
  <form action="/title" method="get" role="search" onsubmit="try{gtag('event','blog_title_search',{page:location.pathname})}catch(e){}">
    <input type="search" name="q" placeholder="Try &ldquo;Coco&rdquo; or &ldquo;Frozen&rdquo;" aria-label="Search a movie or show" maxlength="80" required/>
    <button type="submit">Check it</button>
  </form>
</div>
"""

def main(folder):
    done = skipped = 0
    for f in sorted(pathlib.Path(folder).glob("*.html")):
        s = f.read_text(encoding="utf-8")
        if MARK in s or "<!--wwk-signup-->" not in s:
            skipped += 1
            continue
        s = s.replace("<!--wwk-signup-->", HTML + "<!--wwk-signup-->", 1)
        s = s.replace("</style>", CSS + "</style>", 1)
        f.write_text(s, encoding="utf-8")
        done += 1
    print(f"titlebox: added {done}, skipped {skipped}")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "public/blog")
