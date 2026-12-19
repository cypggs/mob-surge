#!/usr/bin/env python3
import os, sys, json
sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright
url, out, wait_s = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 8
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 430, "height": 932}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: print("PAGEERROR", e))
    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(int(wait_s * 1000))
    print(json.dumps(page.evaluate("window.__game && window.__game.snapshot()")))
    page.screenshot(timeout=90000, path=out)
    ctx.close(); b.close()
print("shot", out)
