#!/usr/bin/env python3
"""无渲染平衡模拟：bot 打完整局，输出时间序列与结局。用法 sim.py [level] [speed]"""
import os, sys, json, time
sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright
level = sys.argv[1] if len(sys.argv) > 1 else "2"
speed = sys.argv[2] if len(sys.argv) > 2 else "4"
base = os.environ.get("BASE", "http://127.0.0.1:8791")
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = b.new_page(viewport={"width": 430, "height": 932})
    page.on("pageerror", lambda e: print("PAGEERROR", e))
    page.goto(f"{base}/?auto=1&level={level}&speed={speed}&sim=1", wait_until="domcontentloaded", timeout=60000)
    t0 = time.time(); last = None
    while time.time() - t0 < 90:
        page.wait_for_timeout(1500)
        snap = page.evaluate("window.__game && window.__game.snapshot()")
        print(json.dumps(snap), flush=True)
        last = snap
        if snap and snap["state"] in ("won", "lost"):
            break
    print("FINAL", json.dumps(last))
    b.close()
