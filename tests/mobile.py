"""Run against make dev with Python Playwright and Chromium installed."""
import re
from playwright.sync_api import sync_playwright


def exercise(browser, grade):
    page = browser.new_page(viewport={"width": 360, "height": 740})
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    if grade == 1:
        page.add_init_script("""
            window.spoken = [];
            window.speechSynthesis.speak = utterance => {
                window.spoken.push(utterance.text);
                utterance.onend();
            };
        """)
    page.goto("http://127.0.0.1:5173/")

    def click(label):
        page.get_by_text(label, exact=True).filter(visible=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Ela")
    click(f"{grade}. ročník")
    click("Vytvoriť")
    start = page.locator(".launch")
    start.wait_for()
    assert start.bounding_box()["y"] < 600
    if grade == 1:
        click("Nastavenia pre rodiča")
        for label in ["Počet príkladov", "Režim tréningu"]:
            assert page.get_by_text(label, exact=True).bounding_box()["y"] < 500
        reading = page.get_by_role("checkbox", name="Čítať zadania a nápovedy")
        praise = page.get_by_role("checkbox", name="Hlasové povzbudzovanie")
        assert reading.is_checked() and praise.is_checked()
        reading.uncheck()
        assert praise.is_checked()
        click("5")
        click("← Domov")
        assert "5 príkladov · Učím sa" in start.inner_text()
        start.click()
        page.locator(".keypad-grid").wait_for()
        assert page.locator(".keypad-grid button").count() == 12
        for i in range(5):
            if i == 2:
                assert page.evaluate("window.spoken") == []
                page.reload()
                click("Ela")
                click("Pokračovať · 3 z 5")
                page.get_by_text("3 z 5", exact=True).wait_for()
            stage = page.locator(".game-stage")
            match = re.search(r"(\d+)\s*([+−-])\s*(\d+)", stage.inner_text())
            assert match, stage.inner_text()
            a, op, b = match.groups()
            result = int(a) + (int(b) if op == "+" else -int(b))
            if i == 1:
                page.locator(".keypad-grid").get_by_text("9" if result != 9 else "8", exact=True).click()
                page.get_by_role("button", name="Skontrolovať").click()
                click("Skúsim to")
            if i == 0:
                click("💡 Pomôž mi")
                click("Ďalšia pomoc")
                click("Ďalšia pomoc")
                click("Ukáž postup")
                click("Skúsim to")
            for digit in str(result):
                page.locator(".keypad-grid").get_by_text(digit, exact=True).click()
            page.get_by_role("button", name="Skontrolovať").click()
            if i < 4:
                page.get_by_text(f"{i+2} z 5", exact=True).wait_for()
        page.wait_for_function("window.spoken.some(text => text.includes('Gratulujem'))")
        assert len(page.evaluate("window.spoken")) == 2
        click("📊 Výsledky pre rodiča")
        assert "Po ukážke" in page.locator("body").inner_text()
        assert "S pomocou" in page.locator("body").inner_text()
        reward = page.get_by_text(re.compile(r"Matematický expres · \+\d+")).inner_text()
        coins = int(re.search(r"\+(\d+)", reward).group(1))
        assert coins > 0
        click("Domov")
        click("Matematický expres")
        page.locator(".express canvas").wait_for()
        assert str(200 + coins) in page.get_by_label("História mincí").inner_text()
        page.get_by_label("Späť do ponuky").click()
        click("Nastavenia pre rodiča")
        assert not reading.is_checked() and praise.is_checked()
        reading.check()
        praise.uncheck()
        page.evaluate("window.spoken = []")
        click("Testujem sa")
        page.get_by_role("checkbox", name="Povoliť Matematický expres").uncheck()
        click("← Domov")
        assert not page.get_by_role("button", name="Matematický expres").count()
        assert "5 príkladov · Testujem sa" in start.inner_text()
        start.click()
        page.locator(".keypad-grid").wait_for()
        assert not page.locator(".help-trigger").count()
        assert not page.locator(".bead-board").count()
        for i in range(5):
            page.wait_for_function("count => window.spoken.length >= count", arg=i+1)
            match = re.search(r"(\d+)\s*\+\s*(\d+)", page.locator(".game-stage").inner_text())
            assert match
            for digit in str(sum(map(int, match.groups()))):
                page.locator(".keypad-grid").get_by_text(digit, exact=True).click()
            page.get_by_role("button", name="Skontrolovať").click()
        page.get_by_text("Správne 5 z 5", exact=True).wait_for()
        click("📊 Výsledky pre rodiča")
        assert not page.get_by_text(re.compile(r"Matematický expres · \+")).count()
        assert page.evaluate("""() => {
            const [p] = JSON.parse(localStorage.getItem('matematik_profiles'));
            const [latest, previous] = p.progress.sessionHistory;
            return p.expressEnabled === false && !latest.express && previous.express.coins > 0
                && !(p.pendingCoins || []).length;
        }"""), page.evaluate("""() => {
            const [p] = JSON.parse(localStorage.getItem('matematik_profiles'));
            return [p.expressEnabled, p.pendingCoins?.map(c=>c.id), p.progress.sessionHistory.map(s=>[s.id,s.express])];
        }""")
        spoken = page.evaluate("window.spoken")
        assert len(spoken) == 5 and all("plus" in text for text in spoken), spoken
    elif grade == 5:
        click("Nastavenia pre rodiča")
        click("Vybrať všetko")
        page.get_by_text("Vybrané témy · 15 z 15", exact=True).wait_for()
        click("Zrušiť výber")
        page.get_by_text("Vybrané témy · 0 z 15", exact=True).wait_for()
        page.get_by_role("checkbox", name="Malá násobilka", exact=True).check()
        difficulty = page.get_by_label("Náročnosť – Malá násobilka", exact=True)
        difficulty.select_option("higher")
        assert page.locator(".topic-example").count() == 15
        page.get_by_label("Rodičovský PIN", exact=True).fill("5234")
        page.get_by_label("Zopakovať PIN").fill("5234")
        click("Zapnúť PIN")
        page.get_by_text("Vypnúť PIN", exact=True).wait_for()
        click("← Domov")
        click("Nastavenia pre rodiča")
        page.get_by_label("Rodičovský PIN", exact=True).fill("1111")
        click("Otvoriť nastavenia")
        page.get_by_text("Nesprávny PIN. Skúste znova.", exact=True).wait_for()
        assert not difficulty.count()
        page.get_by_label("Rodičovský PIN", exact=True).fill("5234")
        click("Otvoriť nastavenia")
        assert difficulty.input_value() == "higher"
        for topic in ["Delenie z malej násobilky", "Poradie operácií", "Deliteľnosť", "Násobky a delitele", "Zlomky"]:
            page.get_by_role("checkbox", name=topic, exact=True).uncheck()
        click("← Domov")
        start.click()
        page.locator(".keypad-grid").wait_for()
        expression = page.locator(".game-stage").inner_text()
        match = re.search(r"(\d+)\s*×\s*(\d+)", expression)
        assert match, expression
        a, b = map(int, match.groups())
        assert a*b >= 24 and {a, b} <= {3, 4, 6, 7, 8, 9}
    else:
        assert not page.get_by_text("Indické násobenie").count()
        click("Nastavenia pre rodiča")
        lattice = page.get_by_role("checkbox", name="Indické násobenie")
        table = page.get_by_role("checkbox", name="Malá násobilka", exact=True)
        words = page.get_by_role("checkbox", name="Slovné úlohy", exact=True)
        lattice.check()
        assert table.is_checked() and words.is_visible()
        table.uncheck()
        click("5")
        page.locator("#lattice-mode").select_option("guided")
        click("← Domov")
        page.reload()
        click("Ela")
        assert "Indické násobenie · 5 príkladov · Učím sa · Poďme spolu" in start.inner_text()
        assert not page.get_by_text("Zmeniť tréning").count()
        start.click()
        card = page.locator(".lattice-card:visible").first
        card.wait_for()
        assert page.locator(".journey-counter").inner_text() == "1 z 5"
        assert page.locator(".adventure-track").is_visible()
        assert not page.locator(".lattice-nav").count()
        assert page.locator(".lattice-card").count() == 1
        keys = card.locator(".keypad-grid button")
        assert keys.all_text_contents() == list("123456789") + ["", "0", "✓"]
        assert keys.nth(3).bounding_box()["x"] == keys.first.bounding_box()["x"]
        assert keys.nth(11).bounding_box()["y"] == keys.nth(9).bounding_box()["y"]
        page.get_by_role("button", name="Otvoriť matematickú plochu").click()
        page.get_by_role("button", name="Zavrieť plochu").click()
        a, b = card.locator("h2 span").inner_text().split(" × ")
        products = [int(x)*int(y) for x in b for y in a]
        digits = [int(d) for n in products for d in f"{n:02}"]

        def enter(number):
            for d in str(number):
                card.locator(".keypad-grid").get_by_text(d, exact=True).click()

        for idx, product in enumerate(products):
            if idx == 1:
                page.reload()
                click("Ela")
                click("Pokračovať · 1 z 5")
                assert card.locator("h2 span").inner_text() == f"{a} × {b}"
            enter(f"{product:02}")
            card.get_by_role("button", name="Ďalší krok").click()
        carry = 0
        for indices in [[7], [5, 3, 6], [1, 2, 4], [0]]:
            value = carry + sum(digits[i] for i in indices)
            enter(value)
            carry = value // 10
            card.get_by_role("button", name="Ďalší krok").click()
        card.get_by_role("button", name="Skontrolovať").click()
        card.get_by_text("Doplň výsledok.", exact=True).wait_for()
        assert card.locator(".lattice-result").get_attribute("data-mark") is None
        assert not page.get_by_text("Ukončiť a vyhodnotiť", exact=True).count()
        enter(int(a)*int(b))
        card.get_by_role("button", name="Skontrolovať").click()
        card.locator(".lattice-success").wait_for()
        page.locator(".journey-counter").filter(has_text="2 z 5").wait_for()
        assert card.locator('[data-active="true"]').evaluate("el => el === document.activeElement")
        assert not card.locator(".lattice-success").count()
        click("← Odísť")
        click("Nastavenia pre rodiča")
        page.locator("#lattice-mode").select_option("solo")
        click("Poďme počítať")
        a, b = card.locator("h2 span").inner_text().split(" × ")
        for y in b:
            for x in a:
                enter(f"{int(x)*int(y):02}")
        card.get_by_role("button", name="Skontrolovať").click()
        card.get_by_text("Doplň výsledok.", exact=True).wait_for()
        assert card.locator('[data-mark="correct"]').count() == 8
        result = card.locator(".lattice-result")
        assert result.get_attribute("data-mark") is None
        assert result.get_attribute("data-active") == "true"
        click("Nápoveda k diagonálam")
        card.locator(".lattice-diagonal-note").wait_for()
        enter(1)
        card.get_by_role("button", name="Skontrolovať").click()
        assert result.get_attribute("data-mark") == "incorrect"
        card.get_by_role("button", name="Vymazať číslicu").click()
        enter(int(a)*int(b))
        card.get_by_role("button", name="Skontrolovať").click()
        card.locator(".lattice-success").wait_for()
        for i in range(2, 6):
            page.locator(".journey-counter").filter(has_text=f"{i} z 5").wait_for()
            a, b = card.locator("h2 span").inner_text().split(" × ")
            page.keyboard.type("".join(f"{int(x)*int(y):02}" for y in b for x in a) + str(int(a)*int(b)))
            card.get_by_role("button", name="Skontrolovať").click()
        page.get_by_text("Správne 5 z 5", exact=True).wait_for()
        click("Domov")
        click("Nastavenia pre rodiča")
        words.check()
        assert lattice.is_checked() and not table.is_checked()
        click("5")
        click("Testujem sa")
        click("Poďme počítať")
        grids = 0
        for i in range(5):
            page.get_by_text(f"{i+1} z 5", exact=True).wait_for()
            if card.is_visible():
                grids += 1
                card.locator(".lattice-result").click()
                enter(1)
                card.get_by_role("button", name="Odovzdať").click()
            else:
                page.locator(".word-choice").filter(has_text="Pribudlo").click()
        page.get_by_text("Správne 0 z 5", exact=True).wait_for()
        assert grids in (2, 3)
        click("📊 Výsledky pre rodiča")
        assert page.locator(".topic-report tbody tr").count() == 2
        assert "Indické násobenie" in page.locator(".topic-report").inner_text()
        click("Domov")
        click("Nastavenia pre rodiča")
        table.check()
        words.uncheck()
        lattice.uncheck()
        assert page.get_by_role("checkbox", name="Malá násobilka", exact=True).is_checked()
        page.get_by_role("checkbox", name="Sčítanie", exact=True).check()
        page.get_by_role("checkbox", name="Malá násobilka", exact=True).uncheck()
        click("← Domov")
        start.click()
        page.locator(".keypad-grid").wait_for()
        expression = page.locator(".game-stage").inner_text()
        match = re.search(r"(\d+)\s*\+\s*(\d+)", expression)
        assert match, expression
        a, b = map(int, match.groups())
        assert min(a, b) >= 10 and a+b <= 100
    assert not errors, errors
    page.close()


def bead_practice(browser):
    page = browser.new_page(viewport={"width": 360, "height": 740})
    page.set_default_timeout(8000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto("http://127.0.0.1:5173/")

    def click(label):
        page.get_by_text(label, exact=True).filter(visible=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Janko")
    click("1. ročník")
    click("Vytvoriť")
    click("Nastavenia pre rodiča")
    page.get_by_role("checkbox", name="Povoliť Matematický expres").uncheck()
    click("S prechodom")
    page.evaluate("""() => {
        window.pulses = [];
        document.addEventListener("animationstart", event => {
            if (event.animationName === "bead-number-pulse" || event.animationName === "bead-equation-pulse")
                window.pulses.push(event.target.className);
        });
    }""")
    for subtract in (False, True):
        page.evaluate("window.pulses = []")
        if subtract:
            page.get_by_role("checkbox", name="Odčítanie", exact=True).check()
            page.get_by_role("checkbox", name="Sčítanie", exact=True).uncheck()
        click("← Domov")
        page.locator(".launch").click()
        board = page.locator(".bead-board")
        equation = board.locator(".bead-equation").inner_text()
        a, b = map(int, re.findall(r"\d+", equation))
        bridge = abs(a - 10)
        assert 0 < bridge < b, equation
        board.get_by_text("Plný riadok má 10 guľôčok!", exact=True).wait_for()
        page.wait_for_function("n => window.pulses.length >= n", arg=bridge)
        assert page.evaluate("window.pulses") == ["bridge"] * bridge
        assert board.locator(".bead-ten text").all_text_contents() == ["10"]
        if subtract:
            assert board.locator(".bead-ten-number").get_attribute("data-full") == "true"
        else:
            assert not board.locator(".bead-step").count()
            assert board.locator(".bead-row-sum tspan").all_text_contents() == ["=", str(a), "+", str(bridge)]
            assert board.locator(".bead-row-rest").text_content().strip() == f"+{b - bridge}"
        assert board.locator(".bead-ball").count() == 10
        operand = board.locator(".bead-equation > span").nth(1).bounding_box()
        arrows = board.locator(".bead-arrows").bounding_box()
        assert abs(operand["x"] + operand["width"]/2 - arrows["x"] - arrows["width"]/2) < 1
        assert arrows["y"] >= operand["y"] + operand["height"] - 1
        assert board.locator(".bead-split > span").inner_text() == "+"
        assert board.locator(".bead-split b").all_text_contents() == [str(bridge), str(b - bridge)]
        assert board.locator(".bead-ball[data-color=gold][data-part=bridge]").count() == (0 if subtract else bridge)
        assert board.locator(".bead-ball[data-color=gold][data-part=rest]").count() == (b - bridge if subtract else 0)
        for w, h in [(280, 650), (320, 568), (360, 740), (375, 667), (390, 844), (430, 932),
                     (568, 320), (667, 375), (844, 390)]:
            page.set_viewport_size({"width": w, "height": h})
            page.locator(".keypad-btn").first.evaluate("async el => { el.getBoundingClientRect(); await Promise.all(el.getAnimations().map(anim => anim.finished)) }")
            overflow = page.evaluate("""() => [...document.querySelectorAll(
                '.bead-session, .journey-actions, .bead-board, .bead-controls, .bead-controls button, .keypad-grid'
            )].filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
              .map(el => [el.className, el.clientWidth, el.scrollWidth, el.clientHeight, el.scrollHeight])""")
            assert not overflow, (w, h, subtract, overflow)
            submit = page.locator(".keypad-submit").bounding_box()
            assert submit["y"] + submit["height"] <= h, (w, h, submit)
            if w > h:
                assert board.bounding_box()["x"] + board.bounding_box()["width"] <= page.locator(".keypad-grid").bounding_box()["x"]
        page.set_viewport_size({"width": 360, "height": 740})
        board.locator(".bead-play").click()
        page.wait_for_function("() => window.pulses.includes('bead-equation')")
        assert page.evaluate("window.pulses") == ["bridge"] * bridge + ["rest"] * (b - bridge) + ["bead-equation"]
        if subtract:
            board.get_by_text("Koľko ich zostalo?", exact=True).wait_for()
            assert not board.locator(".bead-ten").count()
            assert board.locator(".bead-ball").count() == a - b
            assert not board.get_by_text("Vymeň").count()
        else:
            board.locator(".bead-equality").wait_for()
            assert board.locator(".bead-ten text").all_text_contents() == ["10"]
            assert board.locator(".bead-ball").count() == a + b
            assert board.locator(".bead-ball[data-color=gold][data-part=rest]").count() == b - bridge
            click("Vymeň")
            assert board.locator(".bead-row-sum tspan").all_text_contents() == ["=", str(b), "+", str(10 - b)]
            assert re.findall(r"\d+", board.locator(".bead-equation").inner_text()) == [str(b), str(a)]
            assert board.locator(".bead-ball[data-color=gold]").count() == b
            assert board.locator(".bead-ball[data-color=blue]").count() == a
            assert board.locator(".bead-ball[data-color=blue][data-part=bridge]").count() == 10 - b
            assert board.locator(".bead-ball[data-color=blue][data-part=rest]").count() == a + b - 10
            assert board.locator(".bead-equality").inner_text() == f"{a} + {b} = {b} + {a}"
            page.get_by_role("button", name="Od začiatku").click()
            click("Pauza")
            page.get_by_role("button", name="O jednu guľôčku").click()
            assert board.locator(".bead-ball").count() == b + 1
        click("← Odísť")
        click("Nastavenia pre rodiča")
    page.close()


def adventure(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(8000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto("http://127.0.0.1:5173/")

    def click(label):
        page.get_by_text(label, exact=True).filter(visible=True).first.click()

    click("Nový profil")
    page.locator("input").first.fill("Janko")
    click("1. ročník")
    click("Vytvoriť")
    click("Nastavenia pre rodiča")
    page.get_by_role("checkbox", name="Povoliť Matematický expres").uncheck()
    click("5")
    page.locator("#practice-style").select_option("platform_adventure")
    click("Poďme počítať")
    page.locator(".platform-scene").wait_for()
    page.locator("[data-blocked=true]").wait_for()
    assert page.locator(".trail-fox").bounding_box()["width"] > 65
    page.get_by_role("button", name="Pauza").click()
    page.set_viewport_size({"width": 740, "height": 360})
    click("Pokračovať")
    jump = page.get_by_role("button", name="Skok", exact=True).bounding_box()
    assert jump["y"] + jump["height"] <= 360
    page.set_viewport_size({"width": 360, "height": 740})
    for gate, count in enumerate([2, 3]):
        if gate == 0:
            click("Skok")
        danger = "water" if gate == 0 else "warp"
        page.locator(f".platform-scene[data-fall={danger}]").wait_for(timeout=15000)
        page.locator("[data-blocked=true]").wait_for()
        assert "1/" in page.locator(".trail-info b").first.inner_text()
        for _ in range(6):
            page.locator("[data-blocked=true], .game-stage").first.wait_for(timeout=16000)
            if page.locator(".game-stage").is_visible():
                break
            page.keyboard.press("Space")
            page.locator("[data-blocked=false]").wait_for()
        for i in range(count):
            page.get_by_text(f"{i+1} z {count}", exact=True).wait_for()
            stage = page.locator(".game-stage")
            match = re.search(r"(\d+)\s*([+−-])\s*(\d+)", stage.inner_text())
            assert match, stage.inner_text()
            a, op, b = match.groups()
            result = int(a) + (int(b) if op == "+" else -int(b))
            for digit in str(result):
                page.locator(".keypad-grid").get_by_text(digit, exact=True).click()
            page.get_by_role("button", name="Skontrolovať").click()
        click("Prevziať diplom" if gate else "K ďalšej bráne")
    page.get_by_text("Správne 5 z 5", exact=True).wait_for()
    page.close()


with sync_playwright() as pw:
    chromium = pw.chromium.launch()
    adventure(chromium)
    print("Adventure OK", flush=True)
    bead_practice(chromium)
    print("Beads OK", flush=True)
    for grade in (1, 3, 5):
        exercise(chromium, grade)
        print(f"Grade {grade} OK")
    chromium.close()
