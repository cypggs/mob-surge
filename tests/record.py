#!/usr/bin/env python3
"""录制试玩视频（软件渲染帧率低，成片加速处理）。用法 record.py [seconds] [level]"""
import os, sys, glob
sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright
seconds = int(sys.argv[1]) if len(sys.argv) > 1 else 55
level = sys.argv[2] if len(sys.argv) > 2 else "2"
base = os.environ.get("BASE", "http://127.0.0.1:8791")
out = os.path.join(os.path.dirname(__file__), "..", "artifacts", "video")
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 360, "height": 780}, is_mobile=True, has_touch=True,
                        record_video_dir=out, record_video_size={"width": 360, "height": 780})
    page = ctx.new_page()
    page.goto(f"{base}/?auto=1&level={level}&speed=3&lowfx=1", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(seconds * 1000)
    print(page.evaluate("window.__game.snapshot()"))
    ctx.close(); b.close()
print(sorted(glob.glob(os.path.join(out, "*.webm")), key=os.path.getmtime)[-1])
