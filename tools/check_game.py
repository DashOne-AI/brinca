#!/usr/bin/env python3
"""Opens a game the way people will and looks for trouble: errors, requests to other sites, buttons off the screen, and,
for camera games, whether a person who raises their arms gets into the game. Pictures go to <game>-check/.

  check_game.py my-game               Chrome and Safari engines, computer and phone sizes, with a made-up player
  check_game.py my-game --no-camera   skip the made-up player
"""
import argparse, sys
from pathlib import Path
from common import GPU, bg, browsers, serve

SIZES = {"computer": (1280, 720), "phone": (390, 760), "phone-side": (844, 390)}
OFF = """() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); }).map((b) => b.textContent.trim() || b.id)"""
HIT = """() => { const l = [...document.querySelectorAll('button')].map((b) => [b, b.getBoundingClientRect()]).filter(([, r]) => r.width), out = []; for (const [b, r] of l) { const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (e && !b.contains(e) && e.closest('button')) out.push((b.textContent.trim() || b.id) + ' is under ' + (e.closest('button').textContent.trim() || e.closest('button').id)); } return out; }"""


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("game", type=Path)
    p.add_argument("--no-camera", action="store_true")
    a = p.parse_args()
    if bg.main(["check", str(a.game)]):
        print("(fix these first)")
    home, trouble = serve(a.game), []
    out = Path(str(a.game).rstrip("/") + "-check")
    out.mkdir(exist_ok=True)
    only = "touch: false" in (a.game / "main.js").read_text(encoding="utf-8")
    camera = (a.game / "kit" / "pose.js").exists() and not a.no_camera

    def watch(page, who):
        page.on("pageerror", lambda e: trouble.append(f"{who}: {str(e)[:300]}"))
        page.on("console", lambda m: m.type == "error" and trouble.append(f"{who}: {m.text[:300]}"))
        page.on("request", lambda r: not r.url.startswith((home, "data:", "blob:")) and trouble.append(f"{who}: asked for {r.url[:120]}"))

    with browsers() as pw:
        for engine in ("chromium", "webkit"):
            try:
                b = getattr(pw, engine).launch(**({"args": GPU} if engine == "chromium" else {}))
            except Exception as e:
                print(f"{engine} is not installed, skipped ({str(e).splitlines()[0][:80]})")
                continue
            for size, (w, h) in SIZES.items():
                who = f"{engine} {size}"
                page = b.new_page(viewport={"width": w, "height": h})
                watch(page, who)
                page.goto(home + "/")
                page.wait_for_timeout(2500)
                for q in page.evaluate(OFF):
                    trouble.append(f"{who}: button off the screen: {q}")
                for q in page.evaluate(HIT):
                    trouble.append(f"{who}: {q}")
                page.screenshot(path=str(out / f"{engine}-{size}-title.png"))
                if only:   # nothing to play without a camera
                    page.close()
                    continue
                page.locator("#modes button").last.click()   # by touch
                page.wait_for_timeout(2500)
                if page.evaluate("globalThis.test?.app.place") != "play":
                    trouble.append(f"{who}: the game did not start")
                page.screenshot(path=str(out / f"{engine}-{size}-play.png"))
                page.close()
            b.close()
        if camera:
            b = pw.chromium.launch(args=GPU)
            players = 1 + sum(c in (a.game / "main.js").read_text(encoding="utf-8").split("players:")[-1].split("]")[0] for c in "23") if "players:" in (a.game / "main.js").read_text(encoding="utf-8") else 1
            for n in range(1, players + 1):
                who = f"camera, {n} player(s)"
                page = b.new_page(viewport={"width": 960, "height": 600})
                watch(page, who)
                page.goto(home + "/?still")
                page.wait_for_function("globalThis.test")
                page.evaluate("async (n) => { globalThis.actor = (await import('/_bg/tools/actor.js')).pretend({ people: n }); }", n)
                page.locator("#modes button").nth(n - 1).click()
                for i in range(120):
                    page.wait_for_timeout(200)
                    where = page.evaluate("() => { test.step(1 / 30); return test.app.place; }")
                    if where != "join":
                        break
                    if i == 20:   # now they raise their arms
                        page.screenshot(path=str(out / f"camera-{n}-join.png"))
                        page.evaluate("(n) => { for (let i = 0; i < n; i++) actor.act([{ do: 'up', at: actor.now(), len: 60 }], i); }", n)
                if where != "play":
                    trouble.append(f"{who}: raised arms did not start the game (it is at '{where}')")
                for _ in range(8):
                    page.wait_for_timeout(150)
                    page.evaluate("() => { for (let i = 0; i < 6; i++) test.step(1 / 60); test.render(); }")
                page.screenshot(path=str(out / f"camera-{n}-play.png"))
                page.close()
            b.close()
    for t in dict.fromkeys(trouble):
        print("!", t)
    print(f"{'trouble found' if trouble else 'all good'}. Look at the pictures in {out}/")
    return 1 if trouble else 0


if __name__ == "__main__":
    sys.exit(main())
