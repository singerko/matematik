"""Render the standalone map benchmark in three isolated Chromium viewports."""
import json
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    print("Chromium", browser.version, flush=True)
    for width, height, dpr in [(360, 740, 2), (820, 1180, 2), (1366, 768, 1)]:
        page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=dpr)
        page.on("pageerror", lambda e: print(e, flush=True))
        page.goto("http://127.0.0.1:5173/tests/express-performance.html")
        page.wait_for_function("() => !!window.measurement", timeout=45000)
        print(json.dumps(page.evaluate("window.measurement"), ensure_ascii=False), flush=True)
        page.close()
    browser.close()
