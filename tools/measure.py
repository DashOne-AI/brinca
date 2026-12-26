#!/usr/bin/env python3
"""How well are moves understood? Films a made-up person doing them, mixed, and counts.

  measure.py jump squat clap                     24 moves in each of three setups (person, distance, camera height)
  measure.py jump clap wave --teach wave         wave is first taught by two other people, three times each
  measure.py jump squat --count 40 --least .95   for automatic checks

Made-up people move more cleanly than real ones: read the result as the best case, and always try the game yourself.
"""
import argparse, json, sys
from common import GPU, browsers, serve

SETUPS = [dict(look=0, fps=20), dict(look=1, fps=15, height=0.8), dict(look=2, fps=25, height=1.4, distance=3.7)]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("moves", nargs="+", help="names in ACTS, in tools/measure.js")
    p.add_argument("--teach", nargs="*", default=[], help="which of them to teach by example")
    p.add_argument("--quick", action="store_true", help="the taught ones are strokes: tell them apart as they arrive")
    p.add_argument("--count", type=int, default=24)
    p.add_argument("--least", type=float, default=0, help="fail when fewer than this share (0 to 1) are right")
    a = p.parse_args()
    home, tot = serve(), dict(asked=0, right=0, extra=0)
    with browsers() as pw:
        b = pw.chromium.launch(args=GPU)
        page = b.new_page()
        page.set_default_timeout(0)
        page.on("pageerror", lambda e: print("error:", e, file=sys.stderr))
        page.goto(home + "/_blank")
        for i, s in enumerate(SETUPS):
            r = page.evaluate("async ([m, o]) => (await import('/_bg/tools/measure.js')).measure(m, o)", [a.moves, {**s, "count": a.count, "seed": i + 3, "teach": a.teach, "quick": a.quick}])
            print(json.dumps(r), flush=True)
            for k in tot:
                tot[k] += r[k]
        b.close()
    n = max(1, tot["asked"])
    print(f"{tot['right']}/{tot['asked']} right ({100 * tot['right'] / n:.0f}%), {tot['extra']} that nobody made")
    return 1 if tot["right"] / n < a.least else 0


if __name__ == "__main__":
    sys.exit(main())
