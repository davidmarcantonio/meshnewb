# "What is Meshtastic?" tab (/about/), where the printed flyers' QR code lands. Run after build.
# The rules under test: it opens on its own tab, sends no request off the site, trips no Content-Security-Policy rule
# (the drawings use SVG attributes and app.css classes, no inline style), fits a phone without sideways scrolling, and the flyers it links are there.
import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(["python3","-m","http.server","8772","--directory","dist"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = "http://localhost:8772"
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def page(width=1200, height=1400):
      pg = b.new_page(viewport={"width": width, "height": height})
      pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
      pg.csp = []; pg.on("console", lambda m: ("Content Security Policy" in m.text or "Refused" in m.text) and pg.csp.append(m.text))
      pg.ext = []; pg.on("request", lambda r: r.url.startswith(URL) or pg.ext.append(r.url))
      pg.goto(URL + "/about/"); pg.wait_for_selector(".pagetabs [aria-selected=true]")
      return pg

    pg = page()
    assert pg.get_attribute(".pagetabs [aria-selected=true]", "data-tab") == "about"
    assert pg.is_hidden("#prereq") and pg.is_hidden(".privacy-teaser") and pg.is_hidden("#btn-go")
    assert pg.locator("section[data-only~=about]:visible").count() == 5
    assert pg.locator("section[data-only~=about] svg.scene title").count() == 4, "every drawing is described"
    assert pg.locator("table.radios tr").count() == 5
    assert not pg.ext, pg.ext
    assert not pg.errs and not pg.csp, (pg.errs, pg.csp)
    print("opens on the tab, no outside request, no CSP errors")

    # "How a message travels": the photo loads and the hops drawn over it cover it exactly
    pg.wait_for_function("document.querySelector('.photo-scene img').complete")
    assert pg.evaluate("document.querySelector('.photo-scene img').naturalWidth") >= 768
    box = lambda sel: pg.evaluate(f"(() => {{ const r = document.querySelector('{sel}').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }})()")
    assert box(".photo-scene img") == box(".photo-scene svg.scene"), (box(".photo-scene img"), box(".photo-scene svg.scene"))
    print("message photo loads under its hops")

    # flyers: linked PDFs and previews exist and are what they say
    for f in ["a", "b"]:
      r = pg.request.get(f"{URL}/flyers/meshnewb-flyer-{f}.pdf"); assert r.ok and r.body()[:5] == b"%PDF-", f
      img = pg.locator(f'img[src$="meshnewb-flyer-{f}.png"]'); img.scroll_into_view_if_needed()  # loading=lazy
      pg.wait_for_function("i => i.complete && i.naturalWidth > 0", arg=img.element_handle())
      assert img.evaluate("i => i.naturalWidth") == 816
    print("flyers are served")

    # links out of the tab switch tabs in place
    pg.click("section[data-only~=about] a[data-goto=radio]")
    assert pg.evaluate("document.body.dataset.page") == "radio"
    pg.click(".pagetabs [data-tab=about]"); pg.click("section[data-only~=about] a[data-goto=use]")
    assert pg.evaluate("document.body.dataset.page") == "use"
    print("links switch tabs")

    # a phone, where the QR code is scanned
    pg = page(393, 852)
    assert pg.evaluate("document.documentElement.scrollWidth") <= 393, "no sideways scrolling on a phone"
    assert not pg.errs and not pg.csp, (pg.errs, pg.csp)
    print("fits a phone")
finally:
  srv.kill()
