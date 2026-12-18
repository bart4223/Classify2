#!/usr/bin/env python3
"""Records one short GIF per phase of Classify for the wiki (640x480, palette of 48 colours).

Usage:  python3 tools/make_gifs.py [dist/Classify.html] [wiki/] [--classic] [--light]
        (the GIFs use the modern look and the dark appearance; --classic and --light switch them)
Needs:  pip install playwright pillow  and  playwright install chromium
The page runs on a fake clock, so every run looks the same and needs no real waiting.
Phase 0 (preparation) has no GIF.
"""
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
MODERN = "--classic" not in sys.argv  # the GIFs show the modern look unless --classic is given
SCHEME = "light" if "--light" in sys.argv else "dark"  # system appearance, dark unless --light is given
HTML = Path(ARGS[0] if len(ARGS) > 0 else "dist/Classify.html").resolve()
OUT = Path(ARGS[1] if len(ARGS) > 1 else "wiki")
SIZE = (640, 480)
VIEW = {"width": 880, "height": 660}  # 4:3, scaled down to 640x480
COLORS = 48


class Recorder:
    def __init__(self, page):
        self.page = page
        self.frames = []  # (PIL image, duration in ms)

    def settle(self, ms=60):
        self.page.clock.run_for(ms)

    def snap(self, hold=120):
        png = self.page.screenshot()
        im = Image.open(io.BytesIO(png)).convert("RGB").resize(SIZE, Image.LANCZOS)
        self.frames.append((im, hold))

    def hold_last(self, extra):
        im, d = self.frames[-1]
        self.frames[-1] = (im, d + extra)

    def save(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        # one shared palette from all frames keeps colours steady
        sheet = Image.new("RGB", (SIZE[0], SIZE[1] * len(self.frames)))
        for i, (im, _) in enumerate(self.frames):
            sheet.paste(im, (0, i * SIZE[1]))
        pal = sheet.quantize(colors=COLORS, method=Image.MEDIANCUT, dither=Image.NONE)
        out = [im.quantize(palette=pal, dither=Image.NONE) for im, _ in self.frames]
        out[0].save(path, save_all=True, append_images=out[1:], duration=[d for _, d in self.frames],
                    loop=0, optimize=True, disposal=1)
        print(f"{path}: {len(out)} frames, {path.stat().st_size / 1e6:.2f} MB")


def start(browser):
    page = browser.new_context(viewport=VIEW, color_scheme=SCHEME).new_page()
    page.clock.install()
    page.goto(HTML.as_uri())
    page.clock.run_for(100)
    if MODERN:
        page.check("#cModern")
        page.clock.run_for(60)
    return page, Recorder(page)


def load_sample(page, sid, panel_open=True):
    if not page.is_visible(".cfg-samples"):
        page.click("#bConfig")
    page.click(f"text=Sample {sid}")
    page.click("[data-act=load]")
    page.clock.run_for(100)


def side_by_side(page, count=2):
    """Puts the algorithm windows next to each other (two per row)."""
    page.evaluate(
        """(n) => {
          const ps = [...document.querySelectorAll('.panel')].filter(p => p.offsetWidth > 0 && p.querySelector('canvas'));
          ps.slice(0, n).forEach((p, i) => { p.style.left = (8 + (i % 2) * 432) + 'px'; p.style.top = (10 + Math.floor(i / 2) * 330) + 'px'; });
        }""",
        count,
    )
    page.clock.run_for(60)


def fast(page, interval=1):
    page.fill("#iInterval", str(interval))
    page.dispatch_event("#iInterval", "change")
    page.clock.run_for(60)


def run_frames(rec, ms, count, hold=110):
    for _ in range(count):
        rec.page.clock.run_for(ms)
        rec.snap(hold)


# ---------------------------------------------------------------- phases


def phase1(browser, out):
    """Core: the algorithms sort step by step (compare, swap, write)."""
    page, rec = start(browser)
    load_sample(page, "02")
    side_by_side(page)
    fast(page, 2)
    rec.snap(500)
    page.click("#bRun")
    run_frames(rec, 480, 30)
    rec.hold_last(900)
    rec.save(out / "phase1-core.gif")


def phase2(browser, out):
    """Configuration: pick a sample, read the XML, load it."""
    page, rec = start(browser)
    page.click("#bConfig")
    page.clock.run_for(60)
    rec.snap(600)
    for sid in ("01", "02", "03", "04"):
        page.click(f"text=Sample {sid}")
        page.clock.run_for(60)
        rec.snap(700)
    page.click("[data-act=load]")  # a clean load closes the panel and builds the windows
    page.clock.run_for(150)
    side_by_side(page, 3)
    rec.snap(1500)
    rec.save(out / "phase2-configuration.gif")


def phase3(browser, out):
    """User interface: windows, bars and points, run and stop."""
    page, rec = start(browser)
    load_sample(page, "02")
    side_by_side(page)
    fast(page, 2)
    page.click("#bRun")
    run_frames(rec, 400, 7)
    page.click("input[type=radio] >> nth=1")  # first window: points
    run_frames(rec, 400, 7)
    page.click("#bRun")  # the same button stops again
    rec.snap(500)
    page.click("#bRun")
    run_frames(rec, 400, 8)
    rec.hold_last(900)
    rec.save(out / "phase3-user-interface.gif")


def type_slowly(page, rec, text, every=2, hold=90):
    for i, ch in enumerate(text, 1):
        page.keyboard.type(ch)
        page.clock.run_for(30)
        if i % every == 0 or i == len(text):
            rec.snap(hold)


def phase4(browser, out):
    """Console: commands, completion and the grey proposal."""
    page, rec = start(browser)
    load_sample(page, "02")
    side_by_side(page)
    page.click("#bConsole")
    page.clock.run_for(100)
    page.click("#console .con-in")
    rec.snap(500)
    type_slowly(page, rec, "sa", every=1)
    page.keyboard.press("ArrowRight")  # takes the grey proposal
    page.clock.run_for(60)
    rec.snap(500)
    type_slowly(page, rec, " 05", every=1)
    page.keyboard.press("Enter")
    page.clock.run_for(100)
    side_by_side(page)
    rec.snap(700)
    type_slowly(page, rec, "interval 2", every=3)
    page.keyboard.press("Enter")
    type_slowly(page, rec, "run", every=1)
    page.keyboard.press("Enter")
    run_frames(rec, 400, 12)
    type_slowly(page, rec, "status", every=3)
    page.keyboard.press("Enter")
    page.clock.run_for(60)
    rec.snap(1200)
    rec.save(out / "phase4-console.gif")


def phase5(browser, out):
    """Extras: step back, compare, editor."""
    page, rec = start(browser)
    load_sample(page, "02")
    side_by_side(page)
    fast(page, 1)
    page.click("#bRun")
    run_frames(rec, 500, 4)
    page.click("#bRun")  # stop
    page.clock.run_for(60)
    for _ in range(6):
        page.click("#bBack")
        page.clock.run_for(40)
        rec.snap(130)
    for _ in range(6):
        page.click("#bStep")
        page.clock.run_for(40)
        rec.snap(130)
    page.click("#bRun")
    run_frames(rec, 600, 10)
    page.click("#bCompare")
    page.clock.run_for(150)
    page.evaluate("""() => {  // the comparison goes below the windows' top so both stay visible
      const p = [...document.querySelectorAll('.panel')].find(x => x.querySelector('.pt')?.textContent === 'Classify-Comparison');
      if (p) { p.style.left = '110px'; p.style.top = '290px'; }
    }""")
    page.clock.run_for(60)
    rec.snap(2000)
    page.click("#bConfig")
    page.click("[data-act=editor]")
    page.clock.run_for(100)
    rec.snap(1400)
    page.click("text=Sample 07")
    page.clock.run_for(100)
    rec.snap(1800)
    rec.save(out / "phase5-extras.gif")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for fn in (phase1, phase2, phase3, phase4, phase5):
            fn(browser, OUT)
        browser.close()


if __name__ == "__main__":
    main()
