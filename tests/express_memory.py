"""Repeat map entry and exit in a disposable profile on make dev."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 820, "height": 900}, device_scale_factor=2)
    session = page.context.new_cdp_session(page)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(10000)
    page.goto("http://127.0.0.1:5173/")
    page.get_by_text("Nový profil", exact=True).click()
    page.locator("input").first.fill("Test")
    page.get_by_text("5. ročník", exact=True).click()
    page.get_by_text("Vytvoriť", exact=True).click()
    page.evaluate("""() => {
        localStorage.setItem('matematik.express.appearance',
            JSON.stringify({season:'summer',light:'day',quality:'high'}));
        window.mapFrames = 0;
        window.copies = 0;
        const copy = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function(...args) {
            if (this.canvas.matches('.express-map canvas')) window.copies++;
            return copy.apply(this, args);
        };
        window.surfaces = new Set();
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(...args) {
            if (!this.observed) {
                this.observed = true;
                surfaces.add(new WeakRef(this));
            }
            return get.apply(this, args);
        };
        const mark = CanvasRenderingContext2D.prototype.fillRect;
        CanvasRenderingContext2D.prototype.fillRect = function(...args) {
            if (this.fillStyle === '#60c8db') window.mapFrames++;
            return mark.apply(this, args);
        };
    }""")

    def snapshot(turn):
        session.send("HeapProfiler.collectGarbage")
        session.send("HeapProfiler.collectGarbage")
        heap = session.send("Runtime.getHeapUsage")["usedSize"]
        counts = session.send("Memory.getDOMCounters")
        live = page.evaluate("() => Array.from(surfaces).filter(r => r.deref()?.width).length")
        print(turn, "JS bytes", heap, "canvases", live, counts, flush=True)
        return heap, counts["jsEventListeners"], live

    samples = []
    for i in range(1, 24):
        page.evaluate("""async () => {
            const frame = () => new Promise(requestAnimationFrame);
            const menu = () => [...document.querySelectorAll('button')].find(b => b.textContent.includes('Matematický expres'));
            const until = async predicate => {
                const end = performance.now() + 10000;
                while (!predicate()) {
                    if (performance.now() > end) throw Error('Map timeout');
                    await frame();
                }
            };
            await until(menu);
            menu().click();
            await until(() => document.querySelector('.express-map canvas[data-quality=high]'));
            const out = document.querySelector('button[aria-label="Vzdialiť"]');
            const before = copies;
            for (let i=0; i<3; i++) out.click();
            await until(() => copies > before);
            const once = mapFrames;
            await until(() => copies > before + 4);
            if (mapFrames !== once) throw Error('Static layer was redrawn');
            Object.defineProperty(document, 'hidden', {configurable:true, value:true});
            document.dispatchEvent(new Event('visibilitychange'));
            const paused = copies;
            await frame();
            await frame();
            if (copies !== paused || mapFrames !== once) throw Error('Rendering while hidden');
            delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
            await until(() => copies > paused);
            if (mapFrames <= once) throw Error('Layer was not restored');
            document.querySelector('button[aria-label="Späť do ponuky"]').click();
            await until(menu);
            await frame();
        }""")
        if i in (3, 13, 23):
            samples.append(snapshot(i))
    start, end = samples[0], samples[-1]
    assert end[0] - start[0] < 2 * 1024 * 1024, samples
    assert end[1] - start[1] < 10, samples
    assert end[2] == 0, samples
    assert not errors, errors
    browser.close()
