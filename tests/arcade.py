from playwright.sync_api import sync_playwright


def arcade(browser):
    page = browser.new_page(viewport={"width": 360, "height": 740})
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:5173/")
    page.get_by_text("Nový profil", exact=True).wait_for()
    page.evaluate("import('/tests/arcade.tsx')")

    def click(label):
        page.get_by_text(label, exact=True).click()

    page.locator(".basketball-game").wait_for()
    assert page.locator(".gold").bounding_box()["y"] < 680
    click("Nanečisto")
    page.wait_for_function("!document.querySelector('.gold').disabled")
    assert "Lopty 1" in page.locator(".arcade-bar").inner_text()
    click("🏀 Hodiť")
    click("Späť na začiatok")
    click("Som Ela — pokračovať")
    assert page.locator(".gold").bounding_box()["y"] < 680
    answer = page.get_by_label("Výsledok")
    answer.fill("1")
    answer.press("Enter")
    page.get_by_text("Skús to znova", exact=True).wait_for()
    answer.fill("15")
    answer.press("Enter")
    page.get_by_text("Ela · Výbava · 🪙 70", exact=True).wait_for()
    click("Kométa ×0")
    click("Som pripravený")
    click("Som Samko — pokračovať")
    click("Kométa ×0")
    click("Som pripravený")
    click("Potvrdiť polohu")
    click("Som Ela — pokračovať")
    click("Kométa ×1")
    field = page.locator(".arcade-field")
    page.get_by_role("slider", name="Uhol").press("Home")
    surface = field.locator("clipPath path")
    original = surface.get_attribute("d")
    tank = field.locator('[data-tank="0"]')
    start = tank.bounding_box()
    top = field.bounding_box()["y"]
    click("Vystreliť")
    page.locator(".shot-overlay").wait_for()
    assert field.bounding_box()["y"] == top
    move = page.get_by_role("slider", name="Poloha")
    move.press("End")
    move.press("ArrowLeft")
    move.press("ArrowLeft")
    assert surface.get_attribute("d") != original
    inside = tank.bounding_box()
    assert inside["x"] > start["x"] and inside["y"] > start["y"]
    move.press("Home")
    for _ in range(12):
        move.press("ArrowRight")
    click("Potvrdiť polohu")
    click("Som Samko — pokračovať")
    click("Kométa ×1")
    power = page.get_by_role("slider", name="Sila", exact=False)
    for _ in range(5):
        power.press("ArrowRight")
    click("Vystreliť")
    page.get_by_text("🏆 Víťazom je Samko!", exact=True).wait_for()
    assert not page.get_by_text("Podaj zariadenie hráčovi").count()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        arcade(chromium)
        chromium.close()
        print("Arcade OK")
