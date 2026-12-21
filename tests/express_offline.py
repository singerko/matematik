"""Install two cache generations from a disposable copy of the production web build."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


class LocalBuild(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        # A normal HTTP cache must not mask a missing service-worker response.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def exercise(browser, url, root):
    manifest = (root / "offline-worker.js").read_text().splitlines()[0]
    assets = json.loads(manifest.split(" = ", 1)[1].removesuffix(";"))
    missing = [asset for asset in assets if not (root / asset).is_file()]
    assert not missing, f"Missing offline assets: {missing}"
    context = browser.new_context(viewport={"width": 360, "height": 740})
    context.set_default_timeout(15000)
    errors = []
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-12-21T12:00:00Z")
    page.goto(url)
    page.get_by_text("Nový profil", exact=True).click()
    page.locator("input").first.fill("Ela")
    page.get_by_text("3. ročník", exact=True).click()
    page.get_by_text("Vytvoriť", exact=True).click()
    page.get_by_text("Matematický expres", exact=True).wait_for()
    page.wait_for_function("() => !!navigator.serviceWorker.controller")
    initial = page.evaluate("caches.keys()")
    assert len(initial) == 1, initial

    # Load even the lazy game module for the first time without a network.
    context.set_offline(True)
    page.reload()
    # Resolve the installed app and its icons under /web/ while offline.
    app = page.evaluate("""async () => {
        const href = document.querySelector('link[rel="manifest"]').href;
        const manifest = await (await fetch(href)).json();
        const sizes = await Promise.all(manifest.icons.map(async icon => {
            const response = await fetch(new URL(icon.src, href));
            const blob = await response.blob();
            const image = await createImageBitmap(blob);
            const size = image.width + 'x' + image.height;
            if (size !== icon.sizes || blob.type !== icon.type) throw Error(icon.src);
            return size;
        }));
        return [new URL(manifest.start_url, href).href, new URL(manifest.scope, href).href, sizes];
    }""")
    assert app[:2] == [url, url], app
    assert {"192x192", "512x512"} <= set(app[2]), app
    page.get_by_text("Ela", exact=True).click()
    page.get_by_text("Matematický expres", exact=True).click()
    page.locator(".express-map canvas").wait_for()
    page.get_by_text("Stavať", exact=True).click()
    page.get_by_text("Obchod", exact=True).click()
    page.get_by_role("button", name="Kúpiť 1 dielik za 50 🪙").click()
    page.get_by_text("Drevo × 3", exact=True).wait_for()
    page.get_by_text("Späť na trať", exact=True).click()
    for remaining in [2, 1, 0]:
        page.get_by_role("button", name="Položiť", exact=True).click()
        if remaining:
            page.get_by_text(f"Drevo × {remaining}", exact=True).wait_for()
    page.get_by_text("Spojené · 90 min", exact=True).wait_for()
    read = """async () => {
        const db = await new Promise((ok, fail) => {
            const r = indexedDB.open('matematik-express');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => fail(r.error);
        });
        try {
            const id = localStorage.getItem('matematik_active_profile_id');
            const r = db.transaction('worlds').objectStore('worlds').get([id, 'grade3']);
            return await new Promise((ok, fail) => {
                r.onsuccess = () => ok(r.result);
                r.onerror = () => fail(r.error);
            });
        } finally { db.close(); }
    }"""
    before = page.evaluate(read)
    assert before["wallet"]["coins"] == 150 and len(before["tracks"]) == 3

    # Only the test copy changes. The old tab must keep its assets until closed.
    worker = root / "offline-worker.js"
    index = root / "index.html"
    original = worker.read_text()
    changed = original.replace("const buildVersion = '", "const buildVersion = 'updated-", 1)
    assert changed != original
    worker.write_text(changed)
    index.write_text(index.read_text().replace('<html ', '<html data-release="updated" ', 1))
    context.set_offline(False)
    page.evaluate("async () => { const r = await navigator.serviceWorker.ready; await r.update(); }")
    page.evaluate("""async () => {
        const r = await navigator.serviceWorker.ready;
        const next = r.installing ?? r.waiting;
        if (!next) throw Error('Missing update');
        if (next.state !== 'installed') await new Promise((ok,fail) => {
            const timer = setTimeout(() => fail(Error('Installation timeout')), 15000);
            next.onstatechange = () => {
                if (next.state === 'installed') { clearTimeout(timer); ok(); }
                if (next.state === 'redundant') fail(Error('Update rejected'));
            };
        });
    }""")
    assert page.evaluate("caches.keys().then(keys => keys.length)") == 2
    assert not page.locator("html").get_attribute("data-release")
    probe = context.new_page()
    probe.clock.set_fixed_time("2026-12-21T12:00:00Z")
    # Observe cache activation outside the worker scope. A client under /web/
    # could keep the previous generation alive while waiting for it to leave.
    probe.goto(url + "../probe.html")
    page.close()
    probe.evaluate("""async () => {
        const end = performance.now() + 15000;
        while (performance.now() < end) {
            const keys = await caches.keys();
            const r = await navigator.serviceWorker.getRegistration('/web/');
            if (keys.length === 1 && keys[0].includes(':updated-')
                && r?.active?.state === 'activated' && !r.waiting) return;
            await new Promise(requestAnimationFrame);
        }
        throw Error('Cache activation timeout');
    }""")
    keys = probe.evaluate("caches.keys()")
    assert len(keys) == 1 and ":updated-" in keys[0], keys
    context.set_offline(True)
    probe.on("pageerror", lambda e: errors.append(str(e)))
    response = probe.goto(url)
    assert response.from_service_worker
    assert probe.locator("html").get_attribute("data-release") == "updated"
    probe.get_by_text("Ela", exact=True).click()
    probe.get_by_text("Matematický expres", exact=True).click()
    probe.locator(".express-map canvas").wait_for()
    after = probe.evaluate(read)
    for field in ("seed", "cities", "tracks", "train", "wallet", "rocks"):
        assert after[field] == before[field], field
    assert not errors, errors
    context.close()


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    (Path(tmp) / "probe.html").write_text("<!doctype html><title>Cache test</title>")
    root = copytree("dist", Path(tmp) / "web")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalBuild, directory=tmp)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with pw.chromium.launch() as browser:
                exercise(browser, f"http://127.0.0.1:{server.server_port}/web/", root)
        finally:
            server.shutdown()
    print("Express offline and cache update OK")
