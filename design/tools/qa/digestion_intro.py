"""Run with python + Playwright Chromium. Serve only intro resources on loopback."""
import os
import shutil
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[3] / "site"
SHELL = """<!doctype html><title>Intro harness</title><div id="hxo"></div>
<script>Math.random=()=>0.999; navigator.serviceWorker.register('./sw.js');</script>
<script src="js/intros.js"></script>"""


def check(browser, url):
    context = browser.new_context(viewport={"width": 820, "height": 1180})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url + "?intro=heart")
    assert page.evaluate("window.__introPick") == "heart"
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    page.goto(url)
    assert page.evaluate("window.__introPick") == "digestion"
    frame = page.frames[-1]
    frame.wait_for_function("ready")
    frame.click("#go")
    frame.click("#pause")
    assert frame.evaluate("paused")
    frame.click("#pause")
    assert not frame.evaluate("paused")
    frame.click("#skip")
    page.wait_for_function('!document.querySelector("#hxo")')
    assert page.evaluate("document.documentElement.style.overflow") == ""
    page.reload()
    assert page.evaluate("window.__introPick") == "lung"
    context.set_offline(True)
    page.goto(url + "?intro=digestion")
    assert page.title() == "Intro harness"
    frame = page.frames[-1]
    frame.wait_for_function("ready")
    frame.evaluate("start(); t=duration")
    page.wait_for_function('!document.querySelector("#hxo")')
    assert page.title() == "Intro harness"
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as pw:
        root = Path(directory)
        (root / "index.html").write_text(SHELL)
        for name in ("js/intros.js", "sw.js", "PhysioNova-Digestion.html",
                     "manifest.webmanifest", "img/app/icon-192.png"):
            (root / name).parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(SITE / name, root / name)
        handler = partial(SimpleHTTPRequestHandler, directory=directory)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                         args=["--enable-unsafe-swiftshader"])
            try:
                check(browser, f"http://127.0.0.1:{server.server_port}/")
                print("PASS: rotation, controls, offline navigation and cleanup")
            finally:
                browser.close()
                server.shutdown()
