"""Transactional recovery and two independent tabs on the Vite test server."""
from playwright.sync_api import sync_playwright


def exercise(browser):
    context = browser.new_context(timezone_id="Europe/Bratislava")
    main, other = context.new_page(), context.new_page()
    errors = []
    for page in [main, other]:
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.clock.set_fixed_time("2026-10-24T21:59:55Z")
        page.goto("http://127.0.0.1:5173/")
        page.get_by_text("Nový profil", exact=True).wait_for()
        page.evaluate("""async () => {
            const storage = await import('/src/lib/storage.ts');
            const { updateWorld, inspectWorld } = await import('/src/lib/express/store.ts');
            const orders = await import('/src/lib/express/missions.ts');
            const { build } = await import('/src/lib/express/network.ts');
            window.testRail = { storage, orders, updateWorld, inspectWorld, build };
        }""")
    ids = main.evaluate("""async () => {
        const {storage, updateWorld} = testRail;
        const {createDefaultSchoolSettings} = await import('/src/lib/schoolRules.ts');
        const make = () => storage.createProfile('Ela', {
            mode:'school', schoolSettings:createDefaultSchoolSettings('grade3')
        });
        const a = make(), b = make();
        await updateWorld(a.id);
        await updateWorld(b.id);
        return [a.id, b.id];
    }""")
    a, b = ids
    assert a != b

    def read(who=a):
        return main.evaluate("id => testRail.inspectWorld(id, 'grade3')", who)

    untouched = read(b)
    original = read()
    # Abort after a successful put request, before the transaction commits.
    assert main.evaluate("""async id => {
        const {updateWorld, build} = testRail;
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function(...args) {
            const request = put.apply(this, args);
            request.addEventListener('success', () => this.transaction.abort());
            return request;
        };
        try {
            await updateWorld(id, w => build(w,w.revision,{type:'buy',material:'wood'},Date.now()));
            return false;
        } catch { return true; }
        finally { IDBObjectStore.prototype.put = put; }
    }""", a)
    assert read() == original

    # Both tabs saw the same revision. Only one purchase may commit.
    for page in [main, other]:
        page.evaluate("""([id, rev]) => {
            const {updateWorld, build} = testRail;
            window.purchase = updateWorld(id, w => build(w,rev,{type:'buy',material:'wood'},Date.now()))
                .then(() => true, () => false);
        }""", [a, original["revision"]])
    assert sorted(p.evaluate("purchase") for p in (main, other)) == [False, True]
    paid = read()
    assert paid["wallet"]["coins"] == 150 and paid["wallet"]["stock"]["wood"] == 3

    main.evaluate("""async id => {
        const {firstLine} = await import('/tools/express/simulation.ts');
        const {orders, updateWorld} = testRail;
        await updateWorld(id, w => {
            firstLine(w, Date.now());
            orders.accept(w,orders.offers(w,Date.now())[0].id,Date.now());
            orders.sendMission(w,Date.now());
        });
    }""", a)
    running = read()
    assert running["mission"]["phase"] == "travelling"
    main.clock.set_fixed_time("2026-10-24T22:00:01Z")
    assert main.evaluate("async id => (await testRail.updateWorld(id)).mission.phase", a) == "travelling"
    # The second tab reopens after the Sunday daylight saving switch.
    other.clock.set_fixed_time("2026-10-25T01:15:00Z")
    assert other.evaluate("async id => (await testRail.updateWorld(id)).mission.phase", a) == "ready"
    assert main.evaluate("async id => (await testRail.updateWorld(id)).mission.phase", a) == "ready"

    # Quota failure between world commit and saving the profile report.
    assert other.evaluate("""async id => {
        const {orders, updateWorld} = testRail;
        const save = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (key === 'matematik_profiles') throw new DOMException('Full','QuotaExceededError');
            return save.call(this,key,value);
        };
        try {
            await updateWorld(id, w => {
                const job = w.mission;
                const results = Array.from({length:job.count},(_,i) => ({
                    problem:{id:String(i),expression:'4 × 5', result:20, steps:[], schoolTopic:job.topic},
                    userAnswer:20, correct:true
                }));
                orders.submitMission(w,job.attempt,job.round,results,Date.now());
            });
            return false;
        } catch(e) { return e.name === 'QuotaExceededError'; }
        finally { Storage.prototype.setItem = save; }
    }""", a)
    pending = read()
    assert pending["report"]["coins"] == 24 and pending["wallet"]["coins"] == 174
    for page in [main, other]:
        page.evaluate("async id => { await testRail.updateWorld(id); }", a)
    recovered = read()
    assert "report" not in recovered and recovered["wallet"] == pending["wallet"]
    sessions = main.evaluate("id => testRail.storage.getProfiles().find(p=>p.id===id).progress.sessionHistory", a)
    assert [s["id"] for s in sessions] == [pending["report"]["id"]]
    for page in [main, other]:
        page.evaluate("""id => {
            const {orders, updateWorld} = testRail;
            window.claimed = updateWorld(id,w => orders.claim(w,Date.now())).then(()=>true,()=>false);
        }""", a)
    assert sorted(p.evaluate("claimed") for p in (main, other)) == [False, True]
    assert read()["wallet"]["coins"] == 324
    assert read(b) == untouched

    # Import a pre-shop world directly so the normal writer cannot auto-upgrade it first.
    main.evaluate("""async id => {
        const old = await testRail.inspectWorld(id, 'grade3');
        for (const field of ['wallet','train','growthReady','rocks','tracks']) delete old[field];
        old.cities[0].name = 'Starý domov';
        const db = await new Promise((ok,fail) => {
            const req = indexedDB.open('matematik-express');
            req.onsuccess = () => ok(req.result);
            req.onerror = () => fail(req.error);
        });
        try {
            await new Promise((ok, fail) => {
                const tx = db.transaction('worlds', 'readwrite');
                tx.oncomplete = () => ok();
                tx.onabort = () => fail(tx.error);
                tx.objectStore('worlds').put(old, [id,'grade3']);
            });
        } finally { db.close(); }
    }""", b)
    migrated = other.evaluate("id => testRail.updateWorld(id)", b)
    assert migrated["cities"][0]["name"] == "Starý domov"
    assert migrated["seed"] == untouched["seed"] and migrated["tiles"] == untouched["tiles"]
    assert migrated["growthReady"] and migrated["rocks"] and migrated["train"]["station"] == "home"
    assert migrated["wallet"]["coins"] == 200 and migrated["wallet"]["stock"]["wood"] == 2
    assert migrated["revision"] == untouched["revision"] + 1
    assert other.evaluate("id => testRail.updateWorld(id)", b) == migrated
    assert read()["wallet"]["coins"] == 324
    context.close()
    assert not errors, errors


with sync_playwright() as pw:
    with pw.chromium.launch() as browser:
        exercise(browser)
    print("Express tab isolation and recovery OK")
