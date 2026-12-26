"""Shared by the test tools: serves a game together with the kit, and opens browsers."""
import http.server, sys, threading
from pathlib import Path
from urllib.parse import unquote, urlsplit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import motion_arcade as bg  # noqa: E402

GPU = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"]
KINDS = {".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".wasm": "application/wasm"}


def browsers():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("This tool needs Playwright: pip install playwright && playwright install chromium webkit")
    return sync_playwright()


def serve(game=None):
    """The game at /, the kit at /_bg/. Returns the address."""
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            p = unquote(urlsplit(self.path).path)
            try:
                if p.startswith("/_bg/lib/"):
                    d = bg.lib(p.rsplit("/", 1)[1])
                elif p == "/_bg/kit/weights.js":
                    d = (bg.KIT / "weights-file.js").read_bytes()
                elif p.startswith("/_bg/"):
                    d = inside(HERE.parent, p[5:]).read_bytes()
                elif p == "/_blank":
                    d = b"<!DOCTYPE html><canvas></canvas>"
                else:
                    d = inside(game, "index.html" if p == "/" else p[1:]).read_bytes()
            except (OSError, bg.Problem, TypeError):
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Type", "text/html" if p in ("/", "/_blank") else KINDS.get(Path(p).suffix, "application/octet-stream"))
            self.send_header("Content-Length", str(len(d)))
            self.end_headers()
            try:
                self.wfile.write(d)
            except OSError:
                pass

        def log_message(self, *a):
            pass

    def inside(root, rel):
        f = (Path(root) / rel).resolve()
        if Path(root).resolve() not in f.parents:
            raise OSError(rel)
        return f

    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}"
