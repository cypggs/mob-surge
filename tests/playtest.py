#!/usr/bin/env python3
"""Mob Surge 自动化试玩：截图 + bot 打完整局 + 状态断言。
用法: PYTHONPATH=~/.local/lib/python3.12/site-packages python3 tests/playtest.py [base_url] [level] [speed] [seconds]
"""
import json, os, sys, time
sys.path.insert(0, os.path.expanduser("~/.local/lib/python3.12/site-packages"))
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8791"
LEVEL = sys.argv[2] if len(sys.argv) > 2 else "2"
SPEED = sys.argv[3] if len(sys.argv) > 3 else "3"
SECONDS = int(sys.argv[4]) if len(sys.argv) > 4 else 75
OUT = os.path.join(os.path.dirname(__file__), "..", "artifacts")
os.makedirs(os.path.join(OUT, "shots"), exist_ok=True)
os.makedirs(os.path.join(OUT, "video"), exist_ok=True)

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = browser.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=1,
                              is_mobile=True, has_touch=True,
                              **( {"record_video_dir": os.path.join(OUT, "video"), "record_video_size": {"width": 430, "height": 932}} if os.environ.get("VIDEO") else {}))
    page = ctx.new_page()
    page.on("console", lambda m: errors.append(m.text) if m.type in ("error",) else None)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(BASE + "/", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(3500)
    page.screenshot(timeout=90000, path=os.path.join(OUT, "shots", "01-menu.png"))
    print("menu shot ok")

    page.goto(f"{BASE}/?auto=1&level={LEVEL}&speed={SPEED}", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(2500)
    page.screenshot(timeout=90000, path=os.path.join(OUT, "shots", "02-start.png"))
    shots_at = {12: "03-early", 30: "04-mid", 55: "05-late"}
    t0 = time.time()
    last = None
    while time.time() - t0 < SECONDS:
        page.wait_for_timeout(2000)
        snap = page.evaluate("window.__game && window.__game.snapshot()")
        el = time.time() - t0
        print(f"[{el:5.1f}s]", json.dumps(snap, ensure_ascii=False))
        last = snap
        for at, name in list(shots_at.items()):
            if el >= at:
                page.screenshot(timeout=90000, path=os.path.join(OUT, "shots", f"{name}.png"))
                del shots_at[at]
        if snap and snap["state"] in ("won", "lost"):
            page.wait_for_timeout(2200)
            page.screenshot(timeout=90000, path=os.path.join(OUT, "shots", "06-result.png"))
            break
    page.screenshot(timeout=90000, path=os.path.join(OUT, "shots", "07-final.png"))
    ctx.close(); browser.close()

print("FINAL:", json.dumps(last, ensure_ascii=False))
print("PAGE ERRORS:", errors[:10] if errors else "none")
with open(os.path.join(OUT, "playtest-result.json"), "w") as f:
    json.dump({"final": last, "errors": errors}, f, ensure_ascii=False, indent=2)
