#!/usr/bin/env python3
"""Motion Arcade: make browser games you play with your whole body, with only the parts each one needs.

  motion_arcade.py types                                 what kinds of game there are, and what each one weighs
  motion_arcade.py new my-game --type steer --players 3   a working game in ./my-game
  motion_arcade.py add my-game snow                      bring another module into a game
  motion_arcade.py trim my-game                          remove what the game no longer uses
  motion_arcade.py check my-game                         broken imports, leftovers, outside addresses, weight
  motion_arcade.py serve my-game                         try it at http://localhost:8000

Python 3.9 or later, nothing to install. Libraries come from their official homes the first time, are checked against a
known fingerprint and are kept in ~/.cache/motion-arcade.
"""
import argparse, base64, functools, hashlib, http.server, io, json, os, re, shutil, sys, tarfile, urllib.request, zipfile, zlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT, TEMPLATES = HERE / "kit", HERE / "templates"
CACHE = Path(os.environ.get("MOTION_ARCADE_CACHE", Path.home() / ".cache" / "motion-arcade"))

THREE = "https://registry.npmjs.org/three/-/three-0.180.0.tgz"
VISION = "https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz"
MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
# file in lib/: (where from, path inside the package, sha256 of the original)
LIBS = {
    "three.core.min.js": (THREE, "package/build/three.core.min.js", "61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de"),
    "three.module.min.js": (THREE, "package/build/three.module.min.js", "e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6"),
    "vision_bundle.js": (VISION, "package/vision_bundle.mjs", "40f4123dfcd75cfa58add046919cc6f52fde66f009ff582997c09ba54c6ba27c"),
    "vision_wasm_internal.js": (VISION, "package/wasm/vision_wasm_internal.js", "4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb"),
    "vision_wasm_internal.wasm": (VISION, "package/wasm/vision_wasm_internal.wasm", "f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7"),
    "pose_landmarker_lite.task": (MODEL, None, "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"),
}
TEXT_MODEL = {"pose_detector.js": "pose_detector.tflite", "pose_landmarks.js": "pose_landmarks_detector.tflite"}

# every folder in templates/ with a game.json is a kind of game: to add one, add a folder
TYPES = {f.parent.name: json.loads(f.read_text(encoding="utf-8")) for f in sorted(TEMPLATES.glob("*/game.json"))}
SONGS = ("rock", "stadium", "carols", "none")
LOOKS = ("light", "balanced", "rich")
TIMES = ("morning", "gold", "dusk", "night")
LANDS = ("snow", "meadow", "desert")
# modules that are chosen when the game is made: in the game they always have the name on the left
CHOICES = {"songs.js": re.compile(r"^songs-\w+\.js$"), "weights.js": re.compile(r"^weights-\w+\.js$"), "graphics.js": re.compile(r"^graphics-\w+\.js$")}
EXTRAS = {"moves": "any movement: rules, or taught by example", "coach": "asks people to show moves and learns them", "person": "an articulated figure that can copy the player",
          "surface": "snow, cloth, wood, rock... made of code", "land": "endless ground: snow, meadow, desert", "bake": "shadows painted in once",
          "finish": "glow and colour", "look": "sky, sun, shadows, haze", "sparks": "bursts of light, dust, snow", "snow": "falling snow",
          "seats": "who is who with two or more players", "combo": "moves read as sequences", "pointer": "one steady hand", "shapes": "simple 3D shapes joined into one"}


class Problem(Exception):
    pass


def fetch(name):
    """The original library file, from the cache or from its home, always checked."""
    url, inside, sha = LIBS[name]
    kept = CACHE / name
    if kept.exists() and hashlib.sha256(kept.read_bytes()).hexdigest() == sha:
        return kept.read_bytes()
    CACHE.mkdir(parents=True, exist_ok=True)
    print(f"  getting {name} from {url.split('/')[2]}", file=sys.stderr)
    pack = CACHE / hashlib.sha256(url.encode()).hexdigest()[:16]
    if not pack.exists():
        try:
            with urllib.request.urlopen(url, timeout=120) as r:  # nosec B310: only the three https addresses above
                part = pack.with_suffix(".part")
                part.write_bytes(r.read())
                part.replace(pack)
        except OSError as e:
            raise Problem(f"could not download {url}: {e}")
    data = pack.read_bytes()
    if inside:
        with tarfile.open(fileobj=io.BytesIO(data)) as t:
            data = t.extractfile(inside).read()
    if hashlib.sha256(data).hexdigest() != sha:
        pack.unlink()
        raise Problem(f"{name} is not the file it should be. Nothing was used; try again.")
    kept.write_bytes(data)
    return data


def lib(name):
    """A file as it goes into a game's lib/ folder."""
    if name in TEXT_MODEL:
        inside = TEXT_MODEL[name]
        with zipfile.ZipFile(io.BytesIO(fetch("pose_landmarker_lite.task"))) as z:
            d = z.read(inside)
        b = base64.b64encode(d).decode()
        rows = "+\n".join(json.dumps(b[i:i + 262144]) for i in range(0, len(b), 262144))
        return (f"// {inside}: weights of MediaPipe Pose Landmarker Lite (Google, Apache 2.0), as base64 text.\n"
                f"export const name = {json.dumps(inside)}, crc = {zlib.crc32(d)}, data =\n{rows};\n").encode()
    if name not in LIBS:
        raise Problem(f"no such library: {name}")
    d = fetch(name)
    return re.sub(rb"\n//# sourceMappingURL=\S+\s*$", b"\n", d) if name == "vision_bundle.js" else d


LINK = re.compile(r"""(?:\bimport\s*\(\s*|\bfrom\s*|\bimport\s*|new\s+URL\(\s*|\bhere\(\s*|\bWASM\s*=\s*)['"](\.{1,2}/[^'"]+)['"]|(?:src|href)=['"]((?!https?:|data:|#|/)[^'"]+)['"]""")
bare = lambda s: re.sub(r"(?m)^\s*//.*$", "", s)


def links(path):
    """Everything a file asks for, as paths."""
    if path.suffix not in (".js", ".html", ".css") or path.parent.name == "lib" and not path.name.startswith("three"):
        return []
    return [(path.parent / (a or b)).resolve() for a, b in LINK.findall(bare(path.read_text(encoding="utf-8")))]


def pull(game, start):
    """Follows the imports from the start files and brings in whatever is missing. Returns every file the game uses."""
    game = game.resolve()   # the start files too: on a Mac, temporary folders are links
    todo, used = [game / s for s in start], set()
    while todo:
        f = todo.pop()
        if f in used:
            continue
        if game not in f.parents:
            raise Problem(f"a file asks for something outside the game: {f.name}")
        if not f.exists():
            f.parent.mkdir(parents=True, exist_ok=True)
            if f.parent.name == "kit" and (KIT / f.name).exists():
                shutil.copyfile(KIT / f.name, f)
            elif f.parent.name == "lib":
                f.write_bytes(lib(f.name))
            else:
                raise Problem(f"{f.relative_to(game)} is asked for but does not exist")
        used.add(f)
        todo += links(f)
    return used


def weight(files):
    """(bytes on disk, bytes over the wire when the host compresses)"""
    raw = zipped = 0
    for f in files:
        d = f.read_bytes()
        raw += len(d)
        zipped += len(zlib.compress(d, 6))
    return raw, zipped


mb = lambda n: f"{n / 1e6:.1f} MB" if n >= 1e6 else f"{n / 1e3:.0f} KB"


def template(kind, name, players, camera, time="morning", ground="snow", file="main.js"):
    t = (TEMPLATES / kind / file).read_text(encoding="utf-8")
    out, inside = [], False
    for line in t.split("\n"):
        mark = line.strip()
        if mark in ("//@camera {", "//@camera }"):   # everything between the two is only for the camera
            inside = mark.endswith("{")
        elif camera:
            out.append(line.replace(" /*@camera*/", ""))
        elif not inside and not line.rstrip().endswith("/*@camera*/"):
            out.append(line)
    safe = json.dumps(name, ensure_ascii=False)[1:-1].replace("'", "\\'").replace('\\"', '"')
    return "\n".join(out).replace("{{name}}", safe).replace("{{players}}", json.dumps(list(range(1, players + 1)))).replace("{{time}}", time).replace("{{land}}", ground)


def new(a):
    kind, game = TYPES[a.type], Path(a.folder)
    players = a.players or 1
    if players > kind["players"]:
        raise Problem(f"'{a.type}' is for up to {kind['players']} player(s)")
    if a.no_camera and a.type == "studio":
        raise Problem("the studio needs a camera: it learns from what people do")
    if game.exists() and any(game.iterdir()):
        raise Problem(f"{game} already has something in it")
    (game / "kit").mkdir(parents=True, exist_ok=True)
    name = a.name or game.name.replace("-", " ").replace("_", " ").capitalize()
    html = lambda s: s.replace("&", "&amp;").replace("<", "&lt;")
    canvas = "" if not kind["canvas"] else '<canvas id="view"></canvas>'
    page = (TEMPLATES / "page.html").read_text(encoding="utf-8").replace("{{name}}", html(name)).replace("{{body}}\n", canvas + "\n" if canvas else "")
    (game / "index.html").write_text(page, encoding="utf-8")
    for f in (TEMPLATES / a.type).glob("*.js"):
        (game / f.name).write_text(template(a.type, name, players, not a.no_camera, a.time, a.land, f.name), encoding="utf-8")
    if kind["canvas"]:
        shutil.copyfile(KIT / f"graphics-{a.look}.js", game / "kit" / "graphics.js")
    shutil.copyfile(KIT / f"songs-{a.music or kind['music']}.js", game / "kit" / "songs.js")
    if not a.no_camera:
        shutil.copyfile(KIT / f"weights-{'file' if a.host == 'web' else 'text'}.js", game / "kit" / "weights.js")
    used = pull(game, ["index.html"])
    notice(game, used)
    raw, zipped = weight(used)
    print(f"{game}: {len(used)} files, {mb(raw)} ({mb(zipped)} compressed). Try it: motion_arcade.py serve {game}")


def notice(game, used):
    """Credits for the libraries that are really in the game."""
    names = {f.name for f in used}
    t = ["Made with Motion Arcade (MIT), https://github.com/DashOne-AI/motion-arcade"]
    if "three.module.min.js" in names:
        t.append("three.js 0.180.0, MIT, https://threejs.org")
    if "vision_bundle.js" in names:
        t.append("MediaPipe Tasks Vision 0.10.21 and Pose Landmarker Lite, Google, Apache 2.0, https://ai.google.dev/edge/mediapipe")
    (game / "NOTICE.txt").write_text("\n".join(t) + "\n", encoding="utf-8")


def add(a):
    game = Path(a.folder)
    for m in a.modules:
        n = m if m.endswith(".js") else m + ".js"
        if not re.fullmatch(r"[\w-]+\.js", n) or not (KIT / n).exists() or CHOICES["weights.js"].match(n):
            raise Problem(f"no module called {m}. There are: {', '.join(EXTRAS)} songs-{{{','.join(SONGS)}}} and graphics-{{{','.join(LOOKS)}}}")
        for chosen in ("songs.js", "graphics.js"):
            if CHOICES[chosen].match(n):
                shutil.copyfile(KIT / n, game / "kit" / chosen)
                n = chosen
        used = pull(game, ["index.html", f"kit/{n}"])
        notice(game, used)
        print(f"kit/{n} is in. Import it from main.js: a module nobody imports is removed by trim")


def trim(a):
    game = Path(a.folder).resolve()
    used = pull(game, ["index.html"])
    gone = [f for d in ("kit", "lib") if (game / d).exists() for f in (game / d).iterdir() if f.is_file() and f.resolve() not in used]
    for f in gone:
        f.unlink()
        print("removed", f.relative_to(game))
    notice(game, used)
    raw, zipped = weight(used)
    print(f"{len(used)} files, {mb(raw)} ({mb(zipped)} compressed)")


def check(a):
    game, bad = Path(a.folder).resolve(), []
    todo, used = [game / "index.html"], set()
    while todo:
        f = todo.pop()
        if f in used:
            continue
        if not f.exists():
            bad.append(f"missing: {f.relative_to(game) if game in f.parents else f}")
            continue
        used.add(f)
        todo += links(f)
    for f in sorted(used):
        if f.parent.name != "lib" and f.suffix in (".js", ".html", ".css"):
            for u in sorted(set(re.findall(r"https?://[^\s'\"<>)`]+", bare(f.read_text(encoding="utf-8"))))):
                bad.append(f"outside address in {f.relative_to(game)}: {u}")
    left = [f for d in ("kit", "lib") if (game / d).exists() for f in (game / d).iterdir() if f.resolve() not in used]
    if left:
        bad.append("not used (run trim): " + ", ".join(f.name for f in left))
    raw, zipped = weight(used)
    print(f"{len(used)} files, {mb(raw)} ({mb(zipped)} compressed)")
    for f in sorted(used, key=lambda f: -f.stat().st_size)[:6]:
        print(f"  {mb(f.stat().st_size):>8}  {f.relative_to(game)}")
    for b in bad:
        print("!", b)
    return 1 if bad else 0


def types(a):
    for k, t in TYPES.items():
        n = t["players"]
        print(f"{k:6} {t['about']} {'1 to ' + str(n) + ' players' if n > 1 else '1 player'}; music: {t['music']}")
    print("\nextra modules:", ", ".join(f"{k} ({v})" for k, v in EXTRAS.items()))
    print("music:", ", ".join(SONGS))
    print("look:", ", ".join(LOOKS), "  time:", ", ".join(TIMES), "  land:", ", ".join(LANDS))


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wasm": "application/wasm"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


def serve(a):
    print(f"http://localhost:{a.port}  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", a.port), functools.partial(Files, directory=a.folder)).serve_forever()


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="do", required=True)
    s.add_parser("types").set_defaults(run=types)
    n = s.add_parser("new")
    n.add_argument("folder")
    n.add_argument("--type", choices=TYPES, required=True)
    n.add_argument("--name", help="what the game is called")
    n.add_argument("--players", type=int, choices=(1, 2, 3), help="how many can play at once")
    n.add_argument("--music", choices=SONGS)
    n.add_argument("--look", choices=LOOKS, default="balanced", help="how rich the picture is. Slow computers give things up by themselves")
    n.add_argument("--time", choices=TIMES, default="morning", help="light of the day, for games with a landscape")
    n.add_argument("--land", choices=LANDS, default="snow", help="kind of landscape, for games that have one")
    n.add_argument("--no-camera", action="store_true", help="touch and keys only: 18 MB lighter")
    n.add_argument("--host", choices=("artifact", "web"), default="artifact", help="artifact: only file types claude.ai serves. web: any ordinary host, 1.9 MB lighter")
    n.set_defaults(run=new)
    d = s.add_parser("add")
    d.add_argument("folder")
    d.add_argument("modules", nargs="+")
    d.set_defaults(run=add)
    for k, f in (("trim", trim), ("check", check)):
        q = s.add_parser(k)
        q.add_argument("folder")
        q.set_defaults(run=f)
    v = s.add_parser("serve")
    v.add_argument("folder")
    v.add_argument("--port", type=int, default=8000)
    v.set_defaults(run=serve)
    a = p.parse_args(argv)
    try:
        return a.run(a) or 0
    except Problem as e:
        print("error:", e, file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
