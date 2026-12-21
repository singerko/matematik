"""Interactive world checks against make dev."""
import re
from playwright.sync_api import sync_playwright


def monitor_audio(page):
    page.add_init_script("""
        window.expAudio = [];
        window.AudioContext = class extends AudioContext {
            constructor(...args) {
                super(...args);
                this.played = [];
                expAudio.push(this);
            }
            createBufferSource() {
                const node = super.createBufferSource();
                const start = node.start.bind(node);
                node.start = (...args) => {
                    this.played.push(Math.round(node.buffer.duration * 1000));
                    start(...args);
                };
                return node;
            }
        };
    """)


def monitored_page(context):
    page = context.new_page()
    external = []

    def check(url):
        if url.startswith(("http:", "https:", "ws:", "wss:")) and not url.startswith(
            ("http://127.0.0.1:5173/", "ws://127.0.0.1:5173/")
        ):
            external.append(url)

    context.on("request", lambda request: check(request.url))
    page.on("websocket", lambda socket: check(socket.url))
    return page, external


def scenery(browser):
    context = browser.new_context(viewport={"width":360,"height":740}, reduced_motion="reduce")
    page, external = monitored_page(context)
    page.set_default_timeout(10000)
    page.clock.set_fixed_time("2027-01-15T13:00:00Z")
    page.goto("http://127.0.0.1:5173/")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def click(text):
        page.get_by_text(text,exact=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Jana")
    click("1. ročník")
    click("Vytvoriť")
    click("Matematický expres")
    canvas = page.locator(".express-map canvas")
    canvas.wait_for()
    read = """async () => {
        const {inspectWorld} = await import('/src/lib/express/store.ts');
        return inspectWorld(localStorage.getItem('matematik_active_profile_id'),'grade1');
    }"""
    before = page.evaluate(read)
    def frame():
        return canvas.evaluate("c => c.toDataURL()")
    def appearance(season, light):
        page.get_by_role("button", name="Vzhľad krajiny").click()
        page.get_by_role("combobox", name="Ročné obdobie").select_option(season)
        page.get_by_role("combobox", name="Osvetlenie").select_option(light)
        click("Hotovo")
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))")
        return frame()

    page.wait_for_function("""() => {
        const c = document.querySelector('.express-map canvas');
        return c.width === c.clientWidth && c.height === c.clientHeight;
    }""")
    winter = frame()
    images = []
    for season in ["spring","summer","autumn","winter"]:
        images.append(appearance(season,"day"))
        page.screenshot(path="/tmp/express-"+season+".png")
    assert len(set(images)) == 4 and winter == images[-1]
    night = appearance("winter","night")
    assert night not in images and frame() == night
    page.screenshot(path="/tmp/express-night.png")
    # Keep season and light fixed. Returning to the tab refreshes the local date.
    def december(day):
        page.clock.set_fixed_time(f"2027-12-{day}T13:00:00Z")
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        return frame()

    assert december(20) == night
    trees = december(21)
    assert trees != night and december(22) == december(23) == trees
    eve = december(24)
    assert eve not in (night, trees)
    page.screenshot(path="/tmp/express-christmas.png")
    assert frame() == eve
    assert december(25) == december(27) == trees
    assert december(28) == night
    page.get_by_role("button", name="Vzhľad krajiny").click()
    quality = page.get_by_role("combobox", name="Kvalita grafiky")
    assert quality.input_value() == "auto"
    frames = {}
    for preset in ["high", "medium", "low"]:
        quality.select_option(preset)
        page.wait_for_function("q => document.querySelector('.express-map canvas').dataset.quality === q", arg=preset)
        frames[preset] = frame()
    assert frames["high"] == night and len(set(frames.values())) == 3
    page.screenshot(path="/tmp/express-quality.png")
    click("Hotovo")
    assert december(24) != frames["low"]
    assert december(28) == frames["low"]
    assert page.evaluate(read) == before
    page.reload()
    click("Jana")
    click("Matematický expres")
    page.get_by_role("button", name="Vzhľad krajiny").click()
    assert page.get_by_role("combobox", name="Osvetlenie").input_value() == "night"
    assert quality.input_value() == "low"
    # The first visit shows a discovery notice, so the viewport can grow on reload.
    page.wait_for_function("() => document.querySelector('.express-map canvas').dataset.quality === 'low'")
    restored = frame()
    quality.select_option("high")
    page.wait_for_function("() => document.querySelector('.express-map canvas').dataset.quality === 'high'")
    assert frame() != restored
    quality.select_option("low")
    page.wait_for_function("() => document.querySelector('.express-map canvas').dataset.quality === 'low'")
    assert frame() == restored
    click("Hotovo")
    samples = page.evaluate("""async () => {
        const {createWorld} = await import('/src/lib/express/world.ts');
        const {paint} = await import('/src/components/express/landscape.ts');
        const {planScenery} = await import('/src/components/express/scenery.ts');
        const w = createWorld('grade3',['addition'],41);
        const town = w.cities[1];
        town.growth={correct:200,examples:[],days:Array(14).fill('day'),deliveries:0};
        const plan = planScenery(w);
        const before = JSON.stringify(w);
        const c = document.createElement('canvas');
        c.width=960; c.height=780;
        const ctx = c.getContext('2d');
        const render=(t,night)=>{
            paint(ctx,w,{...w.cities[0],zoom:56},town,960,780,t,undefined,undefined,
                {season:'spring',night},plan,1);
            return c.toDataURL();
        };
        const first=render(1,false), later=render(2,false);
        if(first===later || first!==render(1,false) || before!==JSON.stringify(w)) throw Error('scene');
        return [first,render(1,true)];
    }""")
    import base64
    for i, data in enumerate(samples):
        with open(f"/tmp/express-valley-{i}.png","wb") as file:
            file.write(base64.b64decode(data.split(",")[1]))
    assert not errors, errors
    context.close()
    assert not external, external


def challenges(browser):
    context = browser.new_context(viewport={"width":360,"height":740},has_touch=True)
    page, external = monitored_page(context)
    page.set_default_timeout(10000)
    monitor_audio(page)
    page.clock.set_fixed_time("2026-12-20T13:00:00Z")
    page.goto("http://127.0.0.1:5173/")
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))

    def click(text):
        page.get_by_text(text,exact=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Tomáš")
    click("3. ročník")
    click("Vytvoriť")
    click("Nastavenia pre rodiča")
    click("5")
    page.get_by_label("Zvuky Expresu").check()
    click("← Domov")
    worlds = page.get_by_label("Železničný svet")
    wallet = page.get_by_role("button", name="História mincí")
    click("Matematický expres")
    click("📦 Zákazky")
    click("⭐ Výzvy")
    click("Prijať stavbu · +60 🪙")
    click("Obchod")
    click("Kúpiť 1 dielik za 50 🪙")
    page.get_by_text("Drevo × 3",exact=True).wait_for()
    click("Späť na trať")
    for remaining in [2,1,0]:
        click("Položiť")
        if remaining:
            page.get_by_text(f"Drevo × {remaining}",exact=True).wait_for()
    register = "expAudio.flatMap(a=>a.played).filter(d=>d===840).length"
    assert page.evaluate(register) == 0
    assert not wallet.locator("[data-credit]").count()
    click("Prevziať za stavbu · 60 🪙")
    page.locator(".express-map").wait_for()
    wallet.locator('[data-credit="+60"]').wait_for()
    assert wallet.inner_text().endswith("210")
    assert page.evaluate(register) == 1
    assert wallet.locator(".rail-digit").evaluate_all(
        "digits => digits.length === 3 && digits.every(d => d.getAnimations().some(a=>a.animationName==='express-digit'))")
    page.wait_for_timeout(300)
    page.screenshot(path="/tmp/express-register.png")
    wallet.locator("[data-credit]").wait_for(state="detached")
    assert page.evaluate(register) == 1
    click("📦 Zákazky")
    click("🏆 Udalosti a expedícia")
    page.get_by_role("button", name="Júnová expedícia").click()
    click("Začať expedíciu")
    page.get_by_text("Hotové etapy · 0 z najmenej 3").wait_for()
    click("Späť na zákazky")
    click("⭐ Výzvy")
    page.screenshot(path="/tmp/express-weekly.png")
    click("Prijať výpravu · +400 🪙")
    for i,arrival in enumerate(["2026-12-21T08:00:00Z","2026-12-21T10:00:00Z"]):
        click("Vypraviť vlak")
        page.get_by_label("Priebeh jazdy").wait_for()
        page.clock.set_fixed_time(arrival)
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        click("Otvoriť zásielku")
        click("Riešiť zákazku")
        for number in range(1,4):
            page.get_by_text(f"{number} z 3",exact=True).wait_for()
            task=page.locator(".game-stage").inner_text()
            a,b=map(int,re.search(r"(\d+)\s*×\s*(\d+)",task).groups())
            for digit in str(a*b):
                page.locator(".keypad-grid").get_by_text(digit,exact=True).click()
            page.get_by_role("button",name="Skontrolovať").click()
        page.get_by_text(f"Hotové etapy · {i+1} z 2",exact=True).wait_for()
        if i==0:
            page.reload()
            click("Tomáš")
            click("Nastavenia pre rodiča")
            click("5. ročník")
            click("← Domov")
            click("Matematický expres")
            page.locator(".express-map").wait_for()
            assert worlds.input_value() == "grade5"
            assert wallet.inner_text().endswith("200")
            assert worlds.locator("option").count() == 2
            worlds.select_option("grade3")
            page.locator(".express-map").wait_for()
            assert int(wallet.inner_text().split()[-1]) >= 234
            click("📦 Zákazky")
            page.screenshot(path="/tmp/express-stages.png")
            assert page.locator(".tour li[aria-current=step]").inner_text().find("Domov")>=0
            assert not page.get_by_text("Prevziať odmenu · 400 🪙").count()
            click("Pozrieť trasu")
    wallet=page.get_by_role("button",name="História mincí")
    before=int(wallet.inner_text().split()[-1])
    click("Prevziať odmenu · 400 🪙")
    page.locator(".express-map").wait_for()
    assert int(wallet.inner_text().split()[-1])==before+400
    # A normal practice launched during a visit also belongs to the old grade.
    click("Stanice")
    click("Poďme počítať")
    for number in range(1, 6):
        page.get_by_text(f"{number} z 5", exact=True).wait_for()
        task = page.locator(".game-stage").inner_text()
        a,b = map(int,re.search(r"(\d+)\s*×\s*(\d+)",task).groups())
        for digit in str(a*b):
            page.locator(".keypad-grid").get_by_text(digit,exact=True).click()
        page.get_by_role("button", name="Skontrolovať").click()
    click("Späť na mapu")
    page.locator(".express-map").wait_for()
    assert worlds.input_value() == "grade3"
    earned = int(wallet.inner_text().split()[-1])
    assert earned >= before + 440
    page.screenshot(path="/tmp/express-worlds.png")
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    worlds.select_option("grade5")
    page.locator(".express-map").wait_for()
    assert wallet.inner_text().endswith("200")
    assert page.evaluate("""async () => {
        const {getProfiles} = await import('/src/lib/storage.ts');
        const {inspectWorld} = await import('/src/lib/express/store.ts');
        const [p] = getProfiles();
        const old = await inspectWorld(p.id,'grade3'), fresh = await inspectWorld(p.id,'grade5');
        return p.schoolSettings.grade === 'grade5' && old.enabled.join() === 'multiplication'
            && fresh.enabled.includes('division') && fresh.wallet.history.length === 1
            && old.occupied.length === 3 && !fresh.occupied.length && !old.mission
            && p.progress.sessionHistory.slice(0,2).every(s => s.express.region === 'grade3');
    }""")
    page.reload()
    click("Tomáš")
    click("Matematický expres")
    page.locator(".express-map").wait_for()
    assert worlds.input_value() == "grade5"
    worlds.select_option("grade3")
    page.locator(".express-map").wait_for()
    assert int(wallet.inner_text().split()[-1]) == earned
    # Simulate an older save that has only world.enabled, including a deliberate empty list.
    assert page.evaluate("""async () => {
        const {getProfiles,saveProfile} = await import('/src/lib/storage.ts');
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const [p] = getProfiles();
        await updateWorld(p.id, w => { w.enabled = []; }, false, 'grade3');
        delete p.previousGrades;
        saveProfile(p);
        return true;
    }""")
    page.reload()
    click("Tomáš")
    click("Matematický expres")
    worlds.select_option("grade3")
    page.locator(".express-map").wait_for()
    assert int(wallet.inner_text().split()[-1]) == earned
    click("Stanice")
    assert page.get_by_text("Násobilkovo", exact=True).count() == 1
    assert not page.get_by_text("Poďme počítať", exact=True).count()
    page.get_by_role("button", name="Späť do ponuky").click()
    click("Nastavenia pre rodiča")
    click("3. ročník")
    multiplication = page.get_by_role("checkbox", name="Malá násobilka", exact=True)
    multiplication.wait_for()
    assert not multiplication.is_checked()
    multiplication.check()
    click("5. ročník")
    click("← Domov")
    click("Matematický expres")
    worlds.select_option("grade3")
    page.locator(".express-map").wait_for()
    click("Stanice")
    page.get_by_text("Poďme počítať", exact=True).wait_for()
    assert int(wallet.inner_text().split()[-1]) == earned
    # Finish a December expedition in July, after changing grade and restoring permissions.
    click("Späť na mapu")
    click("📦 Zákazky")
    click("🏆 Udalosti a expedícia")
    page.get_by_text("Hotové etapy · 2 z najmenej 3").wait_for()
    page.get_by_role("button", name="Vianočný expres").click()
    click("Prevziať · 50 🪙")
    click("Ozdobiť vlak · Iskrička")
    click("Vyvesiť vlajky doma")
    page.get_by_text("Odložiť vlajky").wait_for()
    page.screenshot(path="/tmp/express-festival.png")
    click("Späť na zákazky")
    click("Späť na mapu")
    page.screenshot(path="/tmp/express-flags.png")
    click("📦 Zákazky")
    click("Prijať · +150 🪙")
    click("Vypraviť vlak")
    page.get_by_label("Priebeh jazdy").wait_for()
    page.clock.set_fixed_time("2027-07-12T10:00:00Z")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    click("Otvoriť zásielku")
    click("Riešiť zákazku")
    for number in range(1,4):
        page.get_by_text(f"{number} z 3",exact=True).wait_for()
        task = page.locator(".game-stage").inner_text()
        a,b = map(int,re.search(r"(\d+)\s*×\s*(\d+)",task).groups())
        for digit in str(a*b):
            page.locator(".keypad-grid").get_by_text(digit,exact=True).click()
        page.get_by_role("button",name="Skontrolovať").click()
    click("Prevziať odmenu · 150 🪙")
    click("📦 Zákazky")
    click("🏆 Udalosti a expedícia")
    balance = int(wallet.inner_text().split()[-1])
    click("Prevziať · 500 🪙")
    diploma = page.get_by_role("img", name="Diplom a zlatá trofej")
    diploma.wait_for()
    assert "Tomáš" in diploma.text_content()
    assert int(wallet.inner_text().split()[-1]) == balance + 500
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    diploma.scroll_into_view_if_needed()
    page.screenshot(path="/tmp/express-diploma.png")
    with page.expect_download() as downloaded:
        click("Stiahnuť diplom")
    assert downloaded.value.suggested_filename == "diplom-grade3.svg"
    from xml.etree import ElementTree
    document = ElementTree.parse(downloaded.value.path())
    assert document.getroot().tag == "{http://www.w3.org/2000/svg}svg"
    assert "Tomáš" in "".join(document.getroot().itertext())
    assert page.evaluate("""async () => {
        const {inspectWorld} = await import('/src/lib/express/store.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        const w = await inspectWorld(id,'grade3');
        return w.train.theme === 'christmas' && w.festival.decoration === 'christmas'
            && w.others.some(s => s.train.name === 'Korunka' && s.train.theme === 'june')
            && w.festival.expedition.diploma.stages === 3 && !(await inspectWorld(id,'grade5')).festival;
    }""")
    click("Späť na zákazky")
    click("Späť na mapu")
    read_maps = """async () => {
        const {inspectWorld} = await import('/src/lib/express/store.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        return Promise.all(['grade3', 'grade5'].map(grade => inspectWorld(id,grade)));
    }"""
    before_maps = page.evaluate(read_maps)
    page.get_by_role("button", name="Sieň slávy").click()
    hall = page.locator(".glory")
    hall.locator(".express-map canvas").wait_for()
    assert hall.locator("dd").all_text_contents() == ["14", "1 z 1", "3", "0", "3", "2"]
    assert "Korunka" in hall.inner_text() and "Násobilkovo" in hall.inner_text()
    assert "Vianočný expres" in hall.inner_text()
    assert "Tomáš" in diploma.text_content()
    click("Mapa pri diplome")
    hall.locator(".express-map canvas").wait_for()
    page.get_by_text("Takto vyzerala železnica pri prevzatí diplomu.").wait_for()
    page.get_by_role("button", name="Priblížiť").click()
    page.get_by_role("button", name="Vzdialiť").click()
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    frame = hall.locator(".express-map").bounding_box()
    drawing = hall.locator(".express-map canvas").bounding_box()
    assert abs(frame["x"] - drawing["x"]) <= 3 and abs(frame["y"] - drawing["y"]) <= 3
    page.screenshot(path="/tmp/express-honors.png")
    click("5. ročník")
    assert hall.locator("dd").all_text_contents() == ["0", "0 z 6", "0", "0", "0", "1"]
    assert not diploma.count()
    page.get_by_role("button", name="Späť zo siene slávy").click()
    assert worlds.input_value() == "grade3"
    assert page.evaluate(read_maps) == before_maps
    page.reload()
    click("Tomáš")
    click("Moje úspechy")
    page.get_by_role("button", name="Sieň slávy").click()
    hall.get_by_role("button", name=re.compile("3. ročník")).click()
    diploma.wait_for()
    assert page.evaluate(read_maps) == before_maps
    assert not errors,errors
    context.close()
    assert not external, external


def fleet(browser):
    context = browser.new_context(viewport={"width": 360, "height": 740}, has_touch=True)
    page, external = monitored_page(context)
    page.set_default_timeout(9000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.set_fixed_time("2026-12-19T13:00:00Z")
    page.goto("http://127.0.0.1:5173/")

    def click(text):
        page.get_by_text(text, exact=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Rušňovodič")
    click("3. ročník")
    click("Vytvoriť")
    page.get_by_text("Matematický expres", exact=True).first.wait_for()
    page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const {build} = await import('/src/lib/express/network.ts');
        await updateWorld(localStorage.getItem('matematik_active_profile_id'),w=>{
            const {x,y}=w.cities[0];
            w.wallet.coins=3150;
            w.introMissionUsed=true;
            w.wallet.stock.fast=3;
            for(let i=1;i<=3;i++)build(w,w.revision,{type:'place',point:{x,y:y-i},
                track:{material:'fast',shape:'straight',rotation:0}},0);
        });
    }""")
    click("Matematický expres")
    click("📦 Zákazky")
    assert "Skús prvú jazdu" in page.locator(".order-tip").inner_text()
    click("Prijať · +150 🪙")
    assert "Skús prvú jazdu" in page.locator(".train-panel .order-tip").inner_text()
    click("Depo")
    click("Kúpiť vlak")
    page.screenshot(path="/tmp/express-depot.png", full_page=True)
    assert page.locator(".depot canvas").evaluate_all("(els)=>new Set(els.map(c=>c.toDataURL())).size")==7
    assert page.get_by_role("progressbar", name="Sporenie · Blesk").get_attribute("value")=="3150"
    click("Kúpiť · 2000 🪙")
    click("Potvrdiť · 2000 🪙")
    click("Vylepšiť · 1000 🪙")
    click("Potvrdiť · 1000 🪙")
    page.get_by_text("30 dielikov/h · Vagóny 4", exact=True).wait_for()
    assert page.get_by_role("button", name="História mincí").inner_text().split()[-1]=="150"
    click("Iskrička")
    selector = page.get_by_label("Vlak pre zásielku")
    selector.select_option("diesel-1")
    page.get_by_text("Čmeliak", exact=True).wait_for()
    assert "6 min" in page.locator(".train-panel").inner_text()
    selector.select_option("steam-1")
    page.get_by_text("Iskrička", exact=True).wait_for()
    assert "15 min" in page.locator(".train-panel").inner_text()
    click("Vypraviť vlak")
    page.locator(".train-panel progress").wait_for()
    click("Depo")
    click("Čmeliak")
    click("📦 Zákazky")
    assert not page.get_by_text("Prijať · +150 🪙", exact=True).count()
    click("Prijať · +250 🪙")
    click("Vypraviť vlak")
    page.locator(".train-panel progress").wait_for()
    assert page.evaluate("""async () => {
        const {fleetPoints}=await import('/src/components/express/locomotive.ts');
        const {updateWorld}=await import('/src/lib/express/store.ts');
        const w=await updateWorld(localStorage.getItem('matematik_active_profile_id'));
        const [a,b]=fleetPoints(w,Date.now());
        return a.dx!==b.dx && a.x===b.x && a.y===b.y;
    }""")
    page.clock.set_fixed_time("2026-12-19T13:03:00Z")
    click("Depo")
    assert page.get_by_role("progressbar", name=re.compile("^Jazda ·")).count()==2
    assert page.evaluate("document.documentElement.scrollWidth")<=360
    page.screenshot(path="/tmp/express-fleet.png", full_page=True)
    page.clock.set_fixed_time("2026-12-19T13:07:00Z")
    page.reload()
    click("Rušňovodič")
    click("Matematický expres")
    click("Depo")
    page.get_by_text("Čaká na príklady",exact=False).wait_for()
    assert page.get_by_role("progressbar", name=re.compile("^Jazda ·")).count()==1
    click("Iskrička")
    page.locator(".train-panel progress").wait_for()
    assert "150 🪙" in page.locator(".train-panel").inner_text()
    assert not errors, errors
    context.close()
    assert not external, external


def structures(browser):
    # A disposable profile with both obstacles on the first straight line.
    context = browser.new_context(viewport={"width": 360, "height": 740}, has_touch=True)
    page, external = monitored_page(context)
    page.set_default_timeout(8000)
    page.goto("http://127.0.0.1:5173/")
    def click(text):
        page.get_by_text(text, exact=True).first.click()
    click("Nový profil")
    page.locator("input").first.fill("Staviteľ")
    click("3. ročník")
    click("Vytvoriť")
    page.get_by_text("Matematický expres", exact=True).first.wait_for()
    page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        await updateWorld(localStorage.getItem('matematik_active_profile_id'),w=>{
            const {x,y}=w.cities[0];
            w.tiles[y-1][x]='river';
            w.tiles[y-2][x]='mountain';
            w.wallet.coins=450;
            w.wallet.stock.wood=3;
        });
    }""")
    click("Matematický expres")
    canvas = page.locator(".express-map canvas")
    canvas.wait_for()
    position = canvas.evaluate("""c => ({
        x:c.clientWidth/2 + 2*Math.min(60,c.clientWidth/3,c.clientHeight/7),
        y:c.clientHeight/2
    })""")
    canvas.tap(position=position)
    page.get_by_text("Skalu treba obísť zákrutou.", exact=True).wait_for()
    click("Stavať")
    page.get_by_text("Skalu treba obísť zákrutou.", exact=True).wait_for()
    assert page.get_by_role("button", name="Položiť", exact=True).is_disabled()
    page.screenshot(path="/tmp/express-rock.png")
    page.reload()
    click("Staviteľ")
    click("Matematický expres")
    click("Stavať")
    for price in [150,300]:
        button = page.get_by_role("button", name=f"Postaviť · {price} 🪙", exact=True)
        button.wait_for()
        assert button.bounding_box()["x"] + button.bounding_box()["width"] <= 360
        page.screenshot(path=f"/tmp/express-structure-{price}.png")
        button.click()
    click("Položiť")
    page.get_by_text("Spojené · 90 min", exact=True).wait_for()
    assert page.get_by_role("button",name="História mincí").inner_text().split()[-1]=="0"
    page.reload()
    click("Staviteľ")
    click("Matematický expres")
    page.get_by_role("button",name="Ďalšie mesto").click()
    page.get_by_text("Spojené · 90 min", exact=True).wait_for()
    page.screenshot(path="/tmp/express-structures.png")
    click("Stavať")
    page.locator(".express canvas").tap()
    click("Odstrániť")
    click("Nechať na mieste")
    click("Odstrániť")
    click("Zničiť dielik")
    page.get_by_text("Drevo × 0", exact=True).wait_for()
    click("Počítať za mince")
    page.locator(".game-stage").wait_for()
    context.close()
    assert not external, external


def exercise(browser):
    context = browser.new_context(viewport={"width": 360, "height": 740}, has_touch=True)
    page, external = monitored_page(context)
    monitor_audio(page)
    # Keep the JS clock deterministic across reloads while UI animations still run.
    page.clock.set_fixed_time("2026-12-19T13:00:00Z")
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:5173/")

    def click(text):
        page.get_by_text(text, exact=True).first.click()

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def back():
        button("Späť do ponuky").click()

    def open_map():
        click("Matematický expres")
        page.locator(".express canvas").wait_for()

    click("Nový profil")
    page.locator("input").first.fill("Ela")
    click("3. ročník")
    click("Vytvoriť")
    click("Nastavenia pre rodiča")
    sounds = page.get_by_label("Zvuky Expresu")
    animations = page.get_by_label("Animácie na mape")
    voices = [page.get_by_label(name) for name in ["Čítať zadania a nápovedy", "Hlasové povzbudzovanie"]]
    speech = [v.is_checked() for v in voices]
    assert not sounds.is_checked() and animations.is_checked()
    animations.uncheck()
    assert not sounds.is_checked()
    assert speech == [v.is_checked() for v in voices]
    click("5")
    click("← Domov")
    open_map()
    click("📦 Zákazky")
    click("Poďme počítať")
    for number in range(1,6):
        page.get_by_text(f"{number} z 5", exact=True).wait_for()
        expression = page.locator(".game-stage").inner_text()
        match = re.search(r"(\d+)\s*×\s*(\d+)", expression)
        assert match, expression
        a,b = map(int, match.groups())
        for digit in str(a*b):
            page.locator(".keypad-grid").get_by_text(digit,exact=True).click()
        button("Skontrolovať").click()
    page.get_by_text("Správne 5 z 5", exact=True).wait_for()
    extra = int(re.search(r"\+(\d+)",page.get_by_text(re.compile(r"Matematický expres · \+\d+")).inner_text()).group(1))
    click("Späť na mapu")
    page.locator(".express canvas").wait_for()
    balance = button("História mincí")
    balance.locator(f'[data-credit="+{extra}"]').wait_for()
    assert not balance.locator("[data-bounce]").count()
    assert not page.evaluate("expAudio.some(a=>a.played.includes(840))")
    assert int(balance.inner_text().split()[-1]) == 200+extra
    button("Ďalšie mesto").click()
    page.get_by_text("Násobilkovo", exact=True).wait_for()
    button("Priblížiť").tap()
    button("Vzdialiť").tap()
    page.locator(".express canvas").tap(position={"x": 70, "y": 120})
    button("Ďalšie mesto").click()
    assert page.locator(".express").bounding_box()["width"] <= 360
    page.screenshot(path="/tmp/express-map.png")
    # Use a separate canvas so these samples never change the child's map.
    # Sample the actual Canvas layers at the middle of a bridge and a tunnel.
    checks = page.evaluate("""async () => {
        const {paint} = await import('/src/components/express/landscape.ts');
        const {paintTrain} = await import('/src/components/express/locomotive.ts');
        const {createWorld,key} = await import('/src/lib/express/world.ts');
        const {depart} = await import('/src/lib/express/journey.ts');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 240;
        const c = canvas.getContext('2d',{willReadFrequently:true});
        const w = createWorld('grade1',['addition'],41);
        const [home,city] = w.cities;
        for(let i=1;i<=3;i++){
            const p={x:home.x,y:home.y-i};
            w.tiles[p.y][p.x]=['','river','mountain','grass'][i];
            w.tracks[key(p)]={...p,shape:'straight',rotation:0,material:'wood',
                structure:['','bridge','tunnel',undefined][i]};
            w.occupied.push(key(p));
        }
        depart(w,city.id,0,true);
        const [bridge,tunnel] = w.occupied.map(k=>w.tracks[k]);
        const scene=(tile,time)=>{
            const cam={...tile,zoom:90};
            paint(c,w,cam,home,240,240,1);
            const center=()=>c.getImageData(110,110,20,20).data.join();
            const before=center();
            paintTrain(c,w,cam,240,240,1,time);
            return before!==center();
        };
        const variants = new Set();
        for(const m of ['wood','iron','steel','modern']){
            bridge.material=m;
            scene(bridge,6000);
            variants.add(canvas.toDataURL());
        }
        return [variants.size,scene(bridge,1300),scene(tunnel,6000)];
    }""")
    assert checks == [4, True, False], checks
    samples = page.evaluate("""async () => {
        const {paint} = await import('/src/components/express/landscape.ts');
        const {createWorld} = await import('/src/lib/express/world.ts');
        const {catalog} = await import('/src/lib/express/topics.ts');
        const canvas = document.createElement('canvas');
        canvas.width = 360;
        canvas.height = 600;
        const c = canvas.getContext('2d');
        return ['grade1','grade5'].map(region => {
            const w = createWorld(region, catalog(region), 42);
            const cam = {...w.cities[0], zoom:region === 'grade1'?55:16};
            const start = performance.now();
            for(let i=0;i<30;i++) paint(c,w,cam,w.cities[0],360,600,i/30);
            c.getImageData(0,0,1,1);
            return [region, ((performance.now()-start)/30).toFixed(2), JSON.stringify(w).length];
        });
    }""")
    print("Scene, ms per frame, serialized characters", samples)
    click("Stavať")
    button("Otočiť").click()
    button("Otočiť").click()
    page.screenshot(path="/tmp/express-build.png")
    click("Obchod")
    button("Kúpiť 1 dielik za 50 🪙").dblclick()
    page.get_by_text("Drevo × 3", exact=True).wait_for()
    click("Späť na trať")
    for number in [2, 1, 0]:
        button("Položiť").click()
        if number:
            page.get_by_text(f"Drevo × {number}", exact=True).wait_for()
    page.get_by_text("Spojené · 90 min", exact=True).wait_for()
    assert int(button("História mincí").inner_text().split()[-1]) == 150+extra
    page.screenshot(path="/tmp/express-finished.png")
    page.reload()
    click("Ela")
    open_map()
    button("Ďalšie mesto").click()
    page.get_by_text("Spojené · 90 min", exact=True).wait_for()
    assert int(button("História mincí").inner_text().split()[-1]) == 150+extra
    click("Stavať")
    page.locator(".express canvas").tap()
    page.get_by_text("Domov → Násobilkovo · ušetríš 15 min", exact=True).wait_for()
    button("Železo · 100 🪙").click()
    page.get_by_text("Rovná · Železo · 15 min", exact=True).wait_for()
    assert int(button("História mincí").inner_text().split()[-1]) == 50+extra
    click("Mapa")
    click("Stanice")
    page.get_by_text("75 min", exact=True).wait_for()
    town = page.locator(".station-card").filter(has_text="Násobilkovo")
    assert "Správne 5 · Zákazky 0" in town.inner_text()
    assert town.locator("progress").count() == 1
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    page.screenshot(path="/tmp/express-stations.png")
    assert page.evaluate("""async () => {
        const {settlement}=await import('/src/components/express/landscape.ts');
        const canvas=document.createElement('canvas');
        canvas.width=156;canvas.height=176;
        const c=canvas.getContext('2d');
        c.translate(78,116);c.scale(2,2);
        return new Set([1,2,3,4,5].map(level=>{
            c.clearRect(-39,-58,78,88);
            settlement(c,false,level,0);
            return canvas.toDataURL();
        })).size;
    }""")==5
    click("Späť na mapu")
    # Simulate an existing E3 profile without a locomotive. Migration must
    # preserve the upgraded line and wallet and grant the train exactly once.
    back()
    assert page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        const before = await updateWorld(id,w=>{delete w.train});
        const migrated = await updateWorld(id);
        const again = await updateWorld(id);
        return migrated.train.station === 'home' && again.revision === migrated.revision
            && JSON.stringify(before.wallet) === JSON.stringify(migrated.wallet)
            && JSON.stringify(before.tracks) === JSON.stringify(migrated.tracks);
    }""")
    assert not page.evaluate("expAudio.length")
    open_map()
    toggle = button("Zvuky Expresu")
    assert toggle.get_attribute("aria-pressed") == "false"
    toggle.click()
    page.wait_for_function("() => expAudio.some(a => a.state === 'running')")
    assert toggle.get_attribute("aria-pressed") == "true"
    back()
    click("Nastavenia pre rodiča")
    assert sounds.is_checked()
    sounds.check()
    assert not animations.is_checked() and speech == [v.is_checked() for v in voices]
    click("← Domov")
    open_map()
    canvas = page.locator(".express-map canvas")
    still = canvas.evaluate("c => c.toDataURL()")
    page.wait_for_timeout(300)
    assert still == canvas.evaluate("c => c.toDataURL()")
    click("Vlak")
    intro = page.get_by_role("checkbox", name="Krátka úvodná jazda")
    intro.uncheck()
    assert "75 min" in page.locator(".train-panel").inner_text()
    intro.check()
    page.screenshot(path="/tmp/express-depart.png")
    button("Vypraviť vlak").click()
    progress = page.get_by_label("Priebeh jazdy")
    progress.wait_for()
    page.wait_for_function("() => expAudio.some(a => a.played.includes(900) && a.played.includes(320))")
    assert page.evaluate("expAudio.flatMap(a=>a.played).filter(d=>d===900).length") == 1
    assert button("Sledovať").get_attribute("aria-pressed") == "true"
    departure_frame = canvas.evaluate("c => c.toDataURL()")
    page.clock.set_fixed_time("2026-12-19T13:00:06Z")
    page.get_by_text("50 %", exact=True).wait_for()
    page.wait_for_function(
        "before => document.querySelector('.express-map canvas').toDataURL() !== before",
        arg=departure_frame, polling=150, timeout=3000)
    page.screenshot(path="/tmp/express-moving.png")
    button("Sledovať").click()
    toggle.click()
    page.wait_for_function("() => expAudio.every(a => a.state === 'closed')")
    assert toggle.get_attribute("aria-pressed") == "false"
    assert progress.is_visible()
    back()
    page.wait_for_function("() => expAudio.every(a => a.state === 'closed')")
    click("Nastavenia pre rodiča")
    assert not sounds.is_checked() and not animations.is_checked()
    sounds.check()
    sounds.uncheck()
    assert speech == [v.is_checked() for v in voices]
    click("← Domov")
    open_map()
    click("Vlak")
    assert not button("Vypraviť vlak").count()
    page.reload()
    click("Ela")
    open_map()
    page.locator(".express canvas").tap()
    page.get_by_text("50 %", exact=True).wait_for()
    assert not button("Vypraviť vlak").count()
    click("Mapa")
    click("Stavať")
    page.locator(".express canvas").tap()
    page.get_by_text("Po tejto trati ide vlak.", exact=False).wait_for()
    back()
    # Viewing the parent report and changing pace must not touch the running trip.
    read_world = """async () => {
        const {inspectWorld} = await import('/src/lib/express/store.ts');
        return inspectWorld(localStorage.getItem('matematik_active_profile_id'), 'grade3');
    }"""
    running = page.evaluate(read_world)
    assert running['train']['journey']
    click("Nastavenia pre rodiča")
    pace = page.get_by_role("combobox", name="Tempo hry")
    daily = page.get_by_label("Odporúčaný denný počet príkladov")
    assert pace.input_value() == "standard" and daily.input_value() == "15"
    pace.select_option("fast")
    daily.fill("22")
    click("Mapa, výsledky a odmeny")
    report = page.locator(".rail-report")
    report.locator("canvas").scroll_into_view_if_needed()
    assert "Správne 5/5" in report.inner_text()
    assert "Počítanie" in report.inner_text()
    assert "Násobenie" in report.inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 360
    page.screenshot(path="/tmp/express-parent.png")
    assert page.evaluate(read_world) == running
    page.reload()
    click("Ela")
    click("Nastavenia pre rodiča")
    assert pace.input_value() == "fast" and daily.input_value() == "22"
    click("← Domov")
    open_map()
    click("Vlak")
    page.get_by_text("50 %", exact=True).wait_for()
    back()
    page.clock.set_fixed_time("2026-12-19T13:00:15Z")
    open_map()
    click("Vlak")
    page.get_by_text("V cieli · Násobilkovo", exact=True).wait_for()
    assert not intro.count()
    assert page.get_by_label("Cieľová stanica").input_value() == "home"
    button("Vypraviť vlak").click()
    progress.wait_for()
    page.clock.set_fixed_time("2026-12-19T14:16:00Z")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.get_by_text("V cieli · Domov", exact=True).wait_for()
    click("Mapa")
    click("📦 Zákazky")
    page.screenshot(path="/tmp/express-orders.png")
    click("Prijať · +150 🪙")
    assert "12 s" in page.locator(".train-panel").inner_text()
    click("Vypraviť vlak")
    progress.wait_for()
    page.clock.set_fixed_time("2026-12-19T14:16:06Z")
    # A running delivery must leave the ordinary five-task practice available.
    click("Mapa")
    click("📦 Zákazky")
    travelling = page.evaluate(read_world)
    click("Poďme počítať")
    page.get_by_text("1 z 5", exact=True).wait_for()
    assert page.evaluate(read_world) == travelling
    page.reload()
    click("Ela")
    open_map()
    click("📦 Zákazky")
    assert not button("Riešiť zákazku").count()
    click("Sledovať jazdu")
    page.get_by_text("50 %", exact=True).wait_for()
    page.clock.set_fixed_time("2026-12-20T08:03:00Z")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    click("Otvoriť zásielku")
    click("Riešiť zákazku")
    for number in range(1,4):
        page.get_by_text(f"{number} z 3", exact=True).wait_for()
        if number == 2:
            page.reload()
            click("Ela")
            open_map()
            click("📦 Zákazky")
            click("Riešiť zákazku")
            page.get_by_text("2 z 3", exact=True).wait_for()
        task = page.locator(".game-stage").inner_text()
        match = re.search(r"(\d+)\s*×\s*(\d+)", task)
        assert match, task
        a,b = map(int, match.groups())
        for digit in str(a*b):
            page.locator(".keypad-grid").get_by_text(digit,exact=True).click()
        button("Skontrolovať").click()
    reward = button("Prevziať odmenu · 150 🪙")
    reward.wait_for()
    page.screenshot(path="/tmp/express-claim.png")
    before = int(button("História mincí").inner_text().split()[-1])
    assert before > 50+extra
    reward.click()
    page.locator(".express canvas").wait_for()
    balance.locator('[data-credit="+150"]').wait_for()
    assert int(balance.inner_text().split()[-1]) == before+150
    page.reload()
    click("Ela")
    open_map()
    assert int(balance.inner_text().split()[-1]) == before+150
    assert not balance.locator("[data-credit]").count()
    click("Stanice")
    page.get_by_text("Na dnes odporúčame 22 príkladov.").wait_for()
    assert "Správne 8 · Zákazky 1" in town.inner_text()
    assert "Dedina" in town.inner_text()
    assert "Miesta 1/3" in town.inner_text()
    click("Späť na mapu")
    click("📦 Zákazky")
    assert not reward.count()
    assert "Domov" in page.locator(".orders").inner_text()
    click("Späť na mapu")
    back()
    # Simulate a pre-update world with no reserved sites for future subjects.
    page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        await updateWorld(id,w=>{w.cities=w.cities.filter(c=>c.revealed)});
    }""")
    click("Nastavenia pre rodiča")
    page.get_by_role("checkbox", name="Indické násobenie").check()
    click("← Domov")
    open_map()
    page.get_by_text("Mriežkovo", exact=True).wait_for()
    button("Premenovať mesto").click()
    page.get_by_label("Názov mesta").fill("Líškovo")
    click("Uložiť")
    page.get_by_text("Líškovo", exact=True).wait_for()
    back()
    # Extend the same network with the production validators and the earned coins.
    assert page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const {build,routes} = await import('/src/lib/express/network.ts');
        const {key} = await import('/src/lib/express/world.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        const w = await updateWorld(id);
        const home = w.cities[0], target = w.cities.find(c=>c.id==='indian_multiplication');
        const direction = Math.sign(target.x-home.x);
        for(let i=1;i<=3;i++) {
            await updateWorld(id,w=>build(w,w.revision,{type:'buy',material:'wood'},Date.now()));
            const point = {x:home.x+direction*i,y:home.y};
            const track = {shape:'straight',material:'wood',rotation:1};
            await updateWorld(id,w=>build(w,w.revision,{type:'place',point,track},Date.now()));
        }
        const updated=await updateWorld(id);
        return routes(updated).has(key(target)) && Object.keys(w.tracks).every(k=>
            JSON.stringify(updated.tracks[k])===JSON.stringify(w.tracks[k]));
    }""")
    open_map()
    click("📦 Zákazky")
    page.locator(".order-card").filter(has_text="Líškovo").first.get_by_role("button").click()
    page.get_by_text(re.compile("📦 Indické násobenie")).wait_for()
    back()
    click("Nastavenia pre rodiča")
    lattice = page.get_by_role("checkbox", name="Indické násobenie")
    lattice.uncheck()
    click("← Domov")
    open_map()
    click("📦 Zákazky")
    assert not button("Pozrieť trasu").count()
    page.get_by_text("Rodič túto tému vypol.", exact=False).wait_for()
    back()
    click("Nastavenia pre rodiča")
    lattice.check()
    click("← Domov")
    open_map()
    click("📦 Zákazky")
    click("Pozrieť trasu")
    click("Vypraviť vlak")
    progress.wait_for()
    back()
    page.clock.set_fixed_time("2026-12-20T14:00:00Z")
    open_map()
    click("📦 Zákazky")
    click("Riešiť zákazku")
    page.locator(".lattice-card").wait_for()
    page.reload()
    click("Ela")
    click("Nastavenia pre rodiča")
    before_disable = page.evaluate(read_world)
    assert before_disable["mission"]["phase"] == "ready"
    page.get_by_role("checkbox", name="Povoliť Matematický expres").uncheck()
    click("← Domov")
    assert not button("Matematický expres").count()
    assert page.evaluate(read_world) == before_disable
    click("Nastavenia pre rodiča")
    page.get_by_role("checkbox", name="Povoliť Matematický expres").check()
    click("← Domov")
    page.reload()
    click("Ela")
    page.set_viewport_size({"width": 740, "height": 360})
    assert page.evaluate(read_world) == before_disable
    open_map()
    click("Stanice")
    page.get_by_role("button", name=re.compile("Líškovo")).click()
    page.get_by_text("Líškovo", exact=True).wait_for()
    assert page.locator(".express footer").bounding_box()["height"] < 360
    # Opening the map acknowledges notifications in a new revision.
    reopened = page.evaluate(read_world)
    assert reopened["revision"] > before_disable["revision"]
    assert reopened == {**before_disable, "revision": reopened["revision"]}
    # Concurrent writes must merge and a failed transaction must leave no partial changes.
    assert page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        await Promise.all(['a','b'].map(marker => updateWorld(id,w=>w.occupied.push(marker))));
        try {
            await updateWorld(id,w=>{w.occupied.push('bad'); throw Error('abort');});
            return false;
        } catch {
            return (await updateWorld(id)).occupied.slice(-2).sort().join() === 'a,b';
        }
    }""")
    # An unapplied receipt must survive an aborted write, then be paid exactly once.
    assert page.evaluate("""async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const {getProfiles,saveProfile} = await import('/src/lib/storage.ts');
        const [profile] = getProfiles();
        const receipt = {id:'replay-test',region:'grade3',amount:17,time:1};
        const before = await updateWorld(profile.id);
        saveProfile({...profile,pendingCoins:[receipt]});
        try { await updateWorld(profile.id,()=>{throw Error('interrupted')}); } catch {}
        if(!getProfiles()[0].pendingCoins.length) return false;
        const recovered = await updateWorld(profile.id);
        saveProfile({...profile,pendingCoins:[receipt]});
        const replay = await updateWorld(profile.id);
        return recovered.wallet.coins === before.wallet.coins+17
            && replay.wallet.coins === recovered.wallet.coins && !getProfiles()[0].pendingCoins.length;
    }""")
    # Offline income is atomic across simultaneous visits, even after an aborted write.
    snapshot = """async () => {
        const {updateWorld} = await import('/src/lib/express/store.ts');
        const {reserve} = await import('/src/lib/express/income.ts');
        const id = localStorage.getItem('matematik_active_profile_id');
        try { await updateWorld(id,()=>{throw Error('interrupted')}); } catch {}
        const [a,b] = await Promise.all([updateWorld(id), updateWorld(id)]);
        if(a.wallet.coins !== b.wallet.coins) throw Error('different balances');
        return [a.wallet.coins,reserve(a)];
    }"""
    coins, limit = page.evaluate(snapshot)
    assert limit > 0
    before_break = page.evaluate(read_world)
    page.clock.set_fixed_time("2027-03-20T14:00:00Z")
    assert page.evaluate(snapshot) == [coins+limit, 0]
    after_break = page.evaluate(read_world)
    for field in ("cities", "tracks", "train", "mission", "successes"):
        assert before_break[field] == after_break[field], field
    assert before_break["wallet"]["stock"] == after_break["wallet"]["stock"]
    assert before_break["wallet"]["history"] == after_break["wallet"]["history"][:-1]
    page.reload()
    click("Ela")
    open_map()
    assert int(button("História mincí").inner_text().split()[-1]) == coins+limit
    click("Stanice")
    page.get_by_text(re.compile("Príjem zo siete ·")).wait_for()
    assert not errors, errors
    context.close()
    assert not external, external


with sync_playwright() as pw:
    chromium = pw.chromium.launch()
    scenery(chromium)
    challenges(chromium)
    fleet(chromium)
    structures(chromium)
    exercise(chromium)
    chromium.close()
    print("Express OK")
