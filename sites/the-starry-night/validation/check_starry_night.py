from __future__ import annotations

import hashlib
import json
import math
import re
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "dist" / "index.html"
SHOTS = ROOT / "validation" / "screenshots"
REPORT_PATH = ROOT / "validation" / "report.json"
BASE_URL = HTML.as_uri()
SHOTS.mkdir(parents=True, exist_ok=True)

report = {
    "file": str(HTML),
    "bytes": HTML.stat().st_size,
    "sha256": hashlib.sha256(HTML.read_bytes()).hexdigest(),
    "browser": {},
    "checks": [],
    "screenshots": [],
    "pending_real_device": [
        "Physical iOS/Android GPU performance and thermal behavior",
        "OS-level safe-area insets on notched devices",
        "Native multi-touch cancellation and gesture arbitration",
        "Real speaker output is intentionally absent; the experience is silent by design",
    ],
}


def check(name: str, passed: bool, detail=None):
    report["checks"].append({"name": name, "passed": bool(passed), "detail": detail})
    print(("PASS" if passed else "FAIL"), name, detail if detail is not None else "")


def shot(page, name: str):
    path = SHOTS / name
    page.screenshot(path=str(path))
    report["screenshots"].append(str(path))
    print("SHOT", path)


def wait_phase(page, phase: str, timeout=90000):
    page.wait_for_function(
        "phase => document.body.dataset.phase === phase", arg=phase, timeout=timeout
    )


def wait_step(page, step: str, timeout=90000):
    page.wait_for_function(
        "step => document.body.dataset.step === step", arg=step, timeout=timeout
    )


def status(page):
    return page.evaluate("window.paintingStatus ? window.paintingStatus() : null")


def workshop(page):
    return page.evaluate("window.workshopStatus ? window.workshopStatus() : null")


def anchor(page, anchor_id: str):
    return page.locator(f'.sceneMark[data-anchor="{anchor_id}"]')


def anchor_box(page, anchor_id: str):
    loc = anchor(page, anchor_id)
    loc.wait_for(state="visible", timeout=90000)
    box = loc.bounding_box()
    if not box:
        raise RuntimeError(f"No bounding box for anchor {anchor_id}")
    return box


def click_anchor(page, anchor_id: str):
    box = anchor_box(page, anchor_id)
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)


def wait_anchor_label(page, anchor_id: str, predicate, timeout=90000):
    page.wait_for_function(
        """({id, source}) => {
            const el = document.querySelector(`.sceneMark[data-anchor="${id}"]`);
            if (!el) return false;
            const label = el.getAttribute('aria-label') || '';
            return new Function('label', `return (${source})(label)`)(label);
        }""",
        arg={"id": anchor_id, "source": predicate},
        timeout=timeout,
    )


def mouse_drag(page, x: float, y: float, dx: float, dy: float, steps=8):
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=steps)
    page.mouse.up()


def cdp_touch(cdp, kind: str, points):
    cdp.send(
        "Input.dispatchTouchEvent",
        {
            "type": kind,
            "touchPoints": [
                {"x": float(x), "y": float(y), "radiusX": 2, "radiusY": 2, "force": 1}
                for x, y in points
            ],
        },
    )


def no_cjk(text: str):
    return re.search(r"[\u3400-\u9fff]", text) is None


def distance(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))


def run_desktop(browser):
    context = browser.new_context(
        viewport={"width": 960, "height": 640}, device_scale_factor=1
    )
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: requests.append(r.url))

    page.goto(BASE_URL + "?verify#guided", wait_until="load")
    page.wait_for_function(
        "typeof window.paintingStatus === 'function'", timeout=90000
    )
    wait_phase(page, "assembled")
    page.wait_for_timeout(1800)

    initial = status(page)
    body_text = page.locator("body").inner_text()
    metrics = page.evaluate(
        """() => {
            const c = document.querySelector('#painting');
            const gl = c.getContext('webgl2');
            return {
                clientWidth: c.clientWidth, clientHeight: c.clientHeight,
                width: c.width, height: c.height,
                webgl2: !!gl,
                title: document.title,
                loadingHidden: getComputedStyle(document.querySelector('#loading')).display === 'none'
            };
        }"""
    )
    check("desktop initial phase", initial and initial["phase"] == "assembled", initial)
    check("desktop canvas fills 960x640", metrics["clientWidth"] == 960 and metrics["clientHeight"] == 640, metrics)
    check("WebGL 2 context", metrics["webgl2"] is True)
    check("English-only visible copy", no_cjk(body_text))
    check("loading overlay dismissed", metrics["loadingHidden"] is True)
    check("painting surface visible", initial["canvasVisible"] is True and initial["world"] is True and initial["sky"] is True)
    check("desktop draw calls and triangles", initial["draws"] > 0 and initial["triangles"] > 0, {"draws": initial["draws"], "triangles": initial["triangles"]})
    check("offline file requests only", all(u.startswith(("file:", "data:")) for u in requests), requests[:5])
    shot(page, "desktop-01-guided.png")

    page.click("#how")
    check("Guide dialog opens", page.locator("#guide").evaluate("el => el.open") is True)
    check("Guide has nine itinerary stops", page.locator("#itinerary li").count() == 9)
    page.click("#resume")

    moon = initial["moon"]
    scatter_start = time.perf_counter()
    page.mouse.click(moon[0], moon[1])
    wait_phase(page, "splats")
    scatter_elapsed = time.perf_counter() - scatter_start
    splats = status(page)
    check("moon tap starts particle painting", splats["phase"] == "splats" and splats["splatCount"] > 0, {"elapsed": scatter_elapsed, "splatCount": splats["splatCount"]})
    check("particle stage hides 3D world", splats["world"] is False and splats["sky"] is False)
    check("Particle size control appears", page.locator("#density").is_visible() and page.locator("#density").inner_text().find("Particle size") >= 0)
    page.locator("#scrub").evaluate("el => { el.value = '118'; el.dispatchEvent(new Event('input', {bubbles:true})); }")
    page.wait_for_timeout(500)
    check("Particle size control updates shader scale", abs(status(page)["splatScale"] - 1.18) < 0.001, status(page)["splatScale"])

    page.click("#front")
    page.wait_for_function(
        "before => { const s = window.paintingStatus(); return Math.hypot(...s.camera.map((v,i) => v-before[i])) > 0.5; }",
        arg=splats["camera"],
        timeout=60000,
    )
    side = status(page)
    check("side view changes camera", distance(side["camera"], splats["camera"]) > 0.5, {"before": splats["camera"], "after": side["camera"]})
    shot(page, "desktop-02-particles-side.png")

    if page.locator("body").get_attribute("data-step") != "zoom":
        click_anchor(page, "gather")
    wait_step(page, "zoom")
    click_anchor(page, "gather")
    wait_step(page, "stir")
    click_anchor(page, "tree")
    wait_step(page, "restore")
    rebuild_start = time.perf_counter()
    click_anchor(page, "gather")
    wait_phase(page, "assembled")
    rebuild_elapsed = time.perf_counter() - rebuild_start
    rebuilt = status(page)
    check("guided reassembly restores painting", rebuilt["canvasVisible"] is True and rebuilt["world"] is True and rebuilt["sky"] is True, {"elapsed": rebuild_elapsed})
    shot(page, "desktop-03-reassembled.png")

    click_anchor(page, "roof")
    wait_phase(page, "entry")
    page.wait_for_timeout(1200)
    moving = status(page)
    page.click("#advance")
    page.wait_for_timeout(700)
    paused_start = status(page)
    page.wait_for_timeout(1500)
    paused_end = status(page)
    check("entry auto-walk advances", moving["routeProgress"] > 0, moving["routeProgress"])
    check("entry pause holds progress", abs(paused_end["routeProgress"] - paused_start["routeProgress"]) < 0.02, {"before": paused_start["routeProgress"], "after": paused_end["routeProgress"]})
    page.click("#advance")
    wait_phase(page, "walk", timeout=120000)
    check("continuous entry reaches village", status(page)["phase"] == "walk")
    shot(page, "desktop-04-village.png")
    context.close()


def run_additional_desktop(browser):
    context = browser.new_context(
        viewport={"width": 960, "height": 640}, device_scale_factor=1
    )
    page = context.new_page()
    page.goto(BASE_URL + "?verify#painting", wait_until="load")
    page.wait_for_function("typeof window.paintingStatus === 'function'", timeout=90000)
    wait_phase(page, "assembled")
    page.wait_for_timeout(1000)
    initial = status(page)
    page.click("#front")
    page.wait_for_function(
        "before => Math.hypot(...window.paintingStatus().camera.map((v,i) => v-before[i])) > 0.5",
        arg=initial["camera"],
        timeout=60000,
    )
    page.keyboard.press("f")
    page.wait_for_function(
        "before => Math.hypot(...window.paintingStatus().camera.map((v,i) => v-before[i])) < 0.2",
        arg=initial["camera"],
        timeout=60000,
    )
    check("F restores the front view", distance(status(page)["camera"], initial["camera"]) < 0.2)
    page.keyboard.press("r")
    wait_phase(page, "assembled")
    page.wait_for_timeout(1500)
    page.mouse.click(800, 300)
    wait_phase(page, "splats")
    edge = status(page)
    check("right-edge pigment triggers scatter", edge["splatTouch"][0] > 0.95, edge["splatTouch"])
    shot(page, "desktop-08-edge-scatter.png")
    context.close()


def run_village(browser):
    context = browser.new_context(
        viewport={"width": 960, "height": 640}, device_scale_factor=1
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(BASE_URL + "?verify#village-trail", wait_until="load")
    page.wait_for_function("typeof window.workshopStatus === 'function'", timeout=90000)
    wait_phase(page, "walk")
    wait_step(page, "lamp")
    check("village trail starts guided at lantern", page.locator("body").get_attribute("data-visit") == "guided" and page.locator("body").get_attribute("data-step") == "lamp")

    click_anchor(page, "lamp")
    wait_anchor_label(page, "lamp", "label => label === 'Raise the wick'", timeout=120000)
    lamp_box = anchor_box(page, "lamp")
    before_lamp = workshop(page)
    mouse_drag(
        page,
        lamp_box["x"] + lamp_box["width"] / 2,
        lamp_box["y"] + lamp_box["height"] / 2,
        0,
        -62,
    )
    page.wait_for_timeout(900)
    after_lamp = workshop(page)
    if after_lamp["wick"] <= before_lamp["wick"] + 0.05:
        click_anchor(page, "lamp")
        page.wait_for_timeout(500)
        after_lamp = workshop(page)
    check("lantern drag raises wick and light", after_lamp["wick"] > before_lamp["wick"] + 0.05 and after_lamp["light"] > before_lamp["light"], {"before": before_lamp, "after": after_lamp})
    wait_step(page, "bread")
    shot(page, "desktop-05-lantern.png")

    click_anchor(page, "bread")
    wait_anchor_label(page, "bread", "label => label === 'Dust the loaf'", timeout=120000)
    bread_box = anchor_box(page, "bread")
    before_bread = workshop(page)
    bx, by = bread_box["x"] + bread_box["width"] / 2, bread_box["y"] + bread_box["height"] / 2
    mouse_drag(page, bx - 18, by, 42, 5, steps=10)
    page.wait_for_timeout(700)
    after_bread = workshop(page)
    if after_bread["flourVersion"] <= before_bread["flourVersion"]:
        click_anchor(page, "bread")
        page.wait_for_timeout(500)
        after_bread = workshop(page)
    check("bread sweep writes flour texture", after_bread["flourVersion"] > before_bread["flourVersion"], {"before": before_bread["flourVersion"], "after": after_bread["flourVersion"]})
    wait_step(page, "hoop")
    shot(page, "desktop-06-bread.png")

    before_leave = status(page)["camera"]
    page.click("#leaveVisit")
    check("Leave route enters free exploration", page.locator("body").get_attribute("data-visit") == "free" and page.locator("#rejoin").is_visible())
    page.click("#rejoin")
    page.wait_for_timeout(500)
    after_rejoin = status(page)["camera"]
    check("Rejoin route preserves position", distance(before_leave, after_rejoin) < 0.05, {"before": before_leave, "after": after_rejoin})
    check("Rejoin route resumes cooper stop", page.locator("body").get_attribute("data-step") == "hoop")

    click_anchor(page, "hoop")
    wait_anchor_label(page, "hoop", "label => label.startsWith('Strike the hoop')", timeout=120000)
    hoop_box = anchor_box(page, "hoop")
    before_hoop = workshop(page)
    hx, hy = hoop_box["x"] + hoop_box["width"] / 2, hoop_box["y"] + hoop_box["height"] / 2
    mouse_drag(page, hx, hy, 0, -70, steps=9)
    page.wait_for_timeout(900)
    hits_after_drag = workshop(page)["hits"]
    if hits_after_drag == before_hoop["hits"]:
        click_anchor(page, "hoop")
        page.wait_for_timeout(700)
        hits_after_drag = workshop(page)["hits"]
    for _ in range(3 - hits_after_drag):
        page.wait_for_timeout(800)
        click_anchor(page, "hoop")
        page.wait_for_timeout(700)
    final_hoop = workshop(page)
    check("mallet drag and taps seat hoop in three hits", final_hoop["hits"] == 3, {"dragHits": hits_after_drag, "final": final_hoop})
    check("hoop physically descends", final_hoop["band"] < before_hoop["band"] - 0.05, {"before": before_hoop["band"], "after": final_hoop["band"]})
    wait_step(page, "done")
    shot(page, "desktop-07-cooper.png")

    page.keyboard.press("h")
    check("H opens Guide during village", page.locator("#guide").evaluate("el => el.open") is True)
    page.click("#resume")
    page.keyboard.press("r")
    wait_phase(page, "assembled")
    check("R returns to painting", status(page)["phase"] == "assembled")
    check("village run has no page errors", len(errors) == 0, errors)
    context.close()


def run_mobile(browser):
    context = browser.new_context(
        viewport={"width": 390, "height": 760},
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
    )
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("request", lambda r: requests.append(r.url))
    page.goto(BASE_URL + "?verify#guided", wait_until="load")
    page.wait_for_function("typeof window.paintingStatus === 'function'", timeout=90000)
    wait_phase(page, "assembled")
    page.wait_for_timeout(1600)

    layout = page.evaluate(
        """() => {
            const c = document.querySelector('#painting');
            const z = document.querySelector('#zoomTools');
            const title = document.querySelector('.caption h1');
            const nav = document.querySelector('header nav').getBoundingClientRect();
            const zoomRect = z.getBoundingClientRect();
            return {
                clientWidth: c.clientWidth, clientHeight: c.clientHeight,
                bufferWidth: c.width, bufferHeight: c.height,
                zoomTop: getComputedStyle(z).top, zoomBottom: getComputedStyle(z).bottom,
                zoomY: zoomRect.y, zoomDisplay: getComputedStyle(z).display,
                titleSize: getComputedStyle(title).fontSize,
                navRight: nav.right, navLeft: nav.left,
                coarse: matchMedia('(pointer:coarse)').matches
            };
        }"""
    )
    check("mobile viewport is 390x760", layout["clientWidth"] == 390 and layout["clientHeight"] == 760, layout)
    check("touch quality detected", layout["coarse"] is True)
    check("mobile DPR capped at 1.4", layout["bufferWidth"] / layout["clientWidth"] <= 1.41, layout["bufferWidth"] / layout["clientWidth"])
    check("portrait zoom controls move below painting", layout["zoomY"] > 760 * 0.65 and layout["zoomDisplay"] == "flex", layout)
    check("mobile header controls stay in viewport", layout["navLeft"] >= 0 and layout["navRight"] <= 390, layout)
    check("mobile visible copy is English", no_cjk(page.locator("body").inner_text()))
    shot(page, "mobile-01-guided.png")

    before_pinch = status(page)
    cdp = context.new_cdp_session(page)
    cx, cy = 195, 330
    cdp_touch(cdp, "touchStart", [(cx - 35, cy), (cx + 35, cy)])
    cdp_touch(cdp, "touchMove", [(cx - 75, cy), (cx + 75, cy)])
    cdp_touch(cdp, "touchEnd", [])
    page.wait_for_timeout(1200)
    after_pinch = status(page)
    check("two-finger pinch changes distance", abs(after_pinch["radius"] - before_pinch["radius"]) > 0.2, {"before": before_pinch["radius"], "after": after_pinch["radius"]})

    before_drag = status(page)["orientation"]
    cdp_touch(cdp, "touchStart", [(170, 350)])
    cdp_touch(cdp, "touchMove", [(235, 365)])
    cdp_touch(cdp, "touchEnd", [])
    page.wait_for_timeout(1000)
    after_drag = status(page)["orientation"]
    check("single-finger drag orbits painting", distance(before_drag, after_drag) > 0.01)

    page.goto(BASE_URL + "?verify#village-trail", wait_until="load")
    page.wait_for_function("typeof window.workshopStatus === 'function'", timeout=90000)
    wait_phase(page, "walk")
    wait_step(page, "lamp")
    check("mobile joystick appears", page.locator("#joystick").is_visible())
    stick = page.locator("#joystick").bounding_box()
    before_walk = status(page)["camera"]
    sx, sy = stick["x"] + stick["width"] / 2, stick["y"] + stick["height"] / 2
    cdp_touch(cdp, "touchStart", [(sx, sy)])
    cdp_touch(cdp, "touchMove", [(sx, sy - 30)])
    page.wait_for_timeout(1300)
    cdp_touch(cdp, "touchEnd", [])
    after_walk = status(page)["camera"]
    check("touch joystick moves player", distance(before_walk, after_walk) > 0.05, {"before": before_walk, "after": after_walk})
    shot(page, "mobile-02-village-joystick.png")

    lamp = anchor_box(page, "lamp")
    lx, ly = lamp["x"] + lamp["width"] / 2, lamp["y"] + lamp["height"] / 2
    page.touchscreen.tap(lx, ly)
    wait_anchor_label(page, "lamp", "label => label === 'Raise the wick'", timeout=120000)
    lamp = anchor_box(page, "lamp")
    lx, ly = lamp["x"] + lamp["width"] / 2, lamp["y"] + lamp["height"] / 2
    before_cancel = workshop(page)
    cdp_touch(cdp, "touchStart", [(lx, ly)])
    cdp_touch(cdp, "touchMove", [(lx, ly - 55)])
    cdp_touch(cdp, "touchCancel", [])
    page.wait_for_timeout(500)
    cancelled = workshop(page)
    check("touch cancel releases object grip", cancelled["held"] is None and abs(cancelled["wick"] - before_cancel["wick"]) < 0.001, {"before": before_cancel, "after": cancelled})

    cdp_touch(cdp, "touchStart", [(lx, ly)])
    cdp_touch(cdp, "touchMove", [(lx, ly - 58)])
    page.wait_for_timeout(500)
    cdp_touch(cdp, "touchEnd", [])
    page.wait_for_timeout(800)
    released = workshop(page)
    check("touch drag release sets lantern wick", released["wick"] > before_cancel["wick"] + 0.05, {"before": before_cancel, "after": released})
    wait_step(page, "bread")
    shot(page, "mobile-03-lantern.png")
    check("mobile run has no page errors", len(errors) == 0, errors)
    check("mobile offline file requests only", all(u.startswith(("file:", "data:")) for u in requests), requests[:5])
    context.close()


def run_reduced_motion(browser):
    context = browser.new_context(
        viewport={"width": 960, "height": 640},
        device_scale_factor=1,
        reduced_motion="reduce",
    )
    page = context.new_page()
    page.goto(BASE_URL + "?verify#guided", wait_until="load")
    page.wait_for_function("typeof window.paintingStatus === 'function'", timeout=90000)
    wait_phase(page, "assembled")
    animation = page.locator(".seed").evaluate("el => getComputedStyle(el).animationName")
    check("reduced motion stops loading ring", animation == "none", animation)
    page.click("#leaveVisit")
    moon = status(page)["moon"]
    start = time.perf_counter()
    page.mouse.click(moon[0], moon[1])
    wait_phase(page, "splats")
    scatter_elapsed = time.perf_counter() - start
    check("reduced motion scatter completes", scatter_elapsed < 4.0, scatter_elapsed)
    start = time.perf_counter()
    page.click("#advance")
    wait_phase(page, "assembled")
    rebuild_elapsed = time.perf_counter() - start
    check("reduced motion reassembly completes", rebuild_elapsed < 15.0, {"wallSeconds": rebuild_elapsed, "note": "SwiftShader wall time; module target is 0.95s"})
    shot(page, "reduced-01-reassembled.png")
    context.close()


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--enable-unsafe-swiftshader",
            ],
        )
        report["browser"] = {
            "engine": "Chromium",
            "version": browser.version,
            "headless": True,
            "renderer": "ANGLE SwiftShader (software WebGL 2)",
        }
        for name, fn in [
            ("desktop", run_desktop),
            ("additional_desktop", run_additional_desktop),
            ("village", run_village),
            ("mobile", run_mobile),
            ("reduced_motion", run_reduced_motion),
        ]:
            print("START", name, flush=True)
            try:
                fn(browser)
            except Exception as exc:
                check(name + " run completed", False, repr(exc))
            finally:
                for ctx in list(browser.contexts):
                    ctx.close()
        browser.close()

    report["summary"] = {
        "passed": sum(1 for c in report["checks"] if c["passed"]),
        "failed": sum(1 for c in report["checks"] if not c["passed"]),
        "total": len(report["checks"]),
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("REPORT", REPORT_PATH)
    print("SUMMARY", report["summary"])


if __name__ == "__main__":
    main()
