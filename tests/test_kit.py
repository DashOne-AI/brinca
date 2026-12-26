"""Run: python3 -m unittest discover -s tests -v
Needs the internet only for test_camera_game, which is skipped with MOTION_ARCADE_OFFLINE=1."""
import contextlib, io, json, os, re, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import motion_arcade as bg  # noqa: E402


def run(*a):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        code = bg.main(list(a))
    return code, out.getvalue() + err.getvalue()


class Kit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.game = Path(self.tmp.name) / "my-game"

    def test_smallest_game_needs_no_libraries(self):
        code, out = run("new", str(self.game), "--type", "point", "--no-camera")
        self.assertEqual(code, 0, out)
        self.assertFalse((self.game / "lib").exists())
        self.assertEqual({f.name for f in (self.game / "kit").iterdir()}, {"ui.js", "ui.css", "sound.js", "songs.js"})
        self.assertLess(sum(f.stat().st_size for f in self.game.rglob("*") if f.is_file()), 40_000)
        self.assertEqual(run("check", str(self.game))[0], 0)

    def test_templates_drop_the_camera_cleanly(self):
        for kind in bg.TYPES:
            on, off = bg.template(kind, "X", 1, True), bg.template(kind, "X", 1, False)
            for t in (on, off):
                self.assertNotIn("@camera", t, kind)
                self.assertNotIn("{{", t.replace("${{", ""), kind)
                for a, b in ("()", "[]", "{}"):
                    self.assertEqual(t.count(a), t.count(b), f"{kind}: unbalanced {a}{b}")
            self.assertIn("pose.js", on)
            if "touch: false" in on:   # made for the camera only
                continue
            self.assertNotIn("pose.js", off)

    def test_name_with_quotes(self):
        t = bg.template("point", "Ana's \"big\" game", 1, False)
        self.assertIn("name: 'Ana\\'s \"big\" game'", t)

    def test_add_then_trim(self):
        run("new", str(self.game), "--type", "point", "--no-camera")
        self.assertEqual(run("add", str(self.game), "combo")[0], 0)
        self.assertTrue((self.game / "kit" / "combo.js").exists())
        self.assertEqual(run("check", str(self.game))[0], 1)
        self.assertIn("combo.js", run("trim", str(self.game))[1])
        self.assertFalse((self.game / "kit" / "combo.js").exists())

    def test_refuses(self):
        self.assertEqual(run("new", str(self.game), "--type", "point", "--players", "2")[0], 1)
        self.game.mkdir()
        (self.game / "mine.txt").write_text("keep")
        self.assertEqual(run("new", str(self.game), "--type", "point")[0], 1)
        self.assertEqual((self.game / "mine.txt").read_text(), "keep")

    def test_check_finds_outside_addresses(self):
        run("new", str(self.game), "--type", "point", "--no-camera")
        with (self.game / "main.js").open("a") as f:
            f.write("\nfetch('https://example.com/x');\n")
        code, out = run("check", str(self.game))
        self.assertEqual(code, 1)
        self.assertIn("example.com", out)

    def test_every_import_in_the_kit_exists(self):
        for f in bg.KIT.glob("*.js"):
            for l in bg.links(f):
                known = l.exists() or l.name in bg.LIBS or l.name in bg.TEXT_MODEL or l.name in bg.CHOICES
                self.assertTrue(known, f"{f.name} asks for {l.name}")

    def test_skills_are_well_formed(self):
        for f in (ROOT / "skills").glob("*/SKILL.md"):
            t = f.read_text(encoding="utf-8")
            m = re.match(r"---\nname: ([a-z-]+)\ndescription: (.+)\n---\n", t)
            self.assertTrue(m, f)
            self.assertEqual(m[1], f.parent.name)
            self.assertLessEqual(len(m[2]), 1024)
            for tool in re.findall(r"\$ARCADE/([\w./-]+\.(?:py|js))", t):
                self.assertTrue((ROOT / tool).exists(), f"{f.parent.name} mentions {tool}")
            for ref in re.findall(r"`(references/[\w.-]+)`", t):
                self.assertTrue((f.parent / ref).exists(), ref)
        json.loads((ROOT / ".claude-plugin" / "plugin.json").read_text())

    def test_every_kind_has_what_it_needs(self):
        for kind, t in bg.TYPES.items():
            self.assertTrue({"about", "players", "music", "canvas"} <= set(t), kind)
            self.assertIn(t["music"], bg.SONGS)
        self.assertEqual(run("new", str(self.game), "--type", "studio", "--no-camera")[0], 1)

    def test_stays_inside_its_folder(self):
        run("new", str(self.game), "--type", "point", "--no-camera")
        self.assertEqual(run("add", str(self.game), "../tools/actor")[0], 1)
        with (self.game / "main.js").open("a") as f:
            f.write("\nimport '../kit/combo.js';\n")
        self.assertEqual(run("trim", str(self.game))[0], 1)
        self.assertFalse((Path(self.tmp.name) / "kit").exists())

    def test_works_through_a_link(self):
        real, link = Path(self.tmp.name) / "real", Path(self.tmp.name) / "link"
        real.mkdir()
        link.symlink_to(real, target_is_directory=True)
        self.assertEqual(run("new", str(link / "g"), "--type", "point", "--no-camera")[0], 0)
        self.assertEqual(run("trim", str(link / "g"))[0], 0)

    def test_everything_is_in_english(self):
        for f in ROOT.rglob("*"):
            if f.suffix in (".js", ".py", ".md", ".json", ".html") and ".git" not in f.parts and f.name != "test_kit.py":
                self.assertIsNone(re.search("[¡¿ñÑ]", f.read_text(encoding="utf-8")), f)

    @unittest.skipIf(os.environ.get("MOTION_ARCADE_OFFLINE"), "offline")
    def test_camera_game(self):
        for host, model in (("artifact", "pose_detector.js"), ("web", "pose_landmarker_lite.task")):
            game = Path(self.tmp.name) / host
            code, out = run("new", str(game), "--type", "steer", "--players", "3", "--host", host)
            self.assertEqual(code, 0, out)
            self.assertTrue((game / "lib" / model).exists())
            self.assertEqual(run("check", str(game))[0], 0)
            self.assertIn("three.js", (game / "NOTICE.txt").read_text())


if __name__ == "__main__":
    unittest.main()
