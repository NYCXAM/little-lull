"""Opens the camera test in the browser. The camera itself only starts when the button on the page is pressed."""
import sys
import webbrowser
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent


class Page(SimpleHTTPRequestHandler):
    extensions_map = SimpleHTTPRequestHandler.extensions_map | {".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        """The numbers at the end of a test, nothing else."""
        size = int(self.headers.get("Content-Length", 0))
        if self.path != "/result" or size > 1_000_000:
            return self.send_error(404)
        (HERE / "vendor").mkdir(exist_ok=True)
        (HERE / "vendor" / f"result-{datetime.now():%H%M%S}.json").write_bytes(self.rfile.read(size))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *args):
        pass


sys.stdout.reconfigure(errors="replace")  # a console without Chinese must not stop it
port = int(sys.argv[1]) if len(sys.argv) > 1 else 5199
server = ThreadingHTTPServer(("127.0.0.1", port), partial(Page, directory=HERE))
print(f"http://localhost:{port}  按 Ctrl+C 关闭")
if "--quiet" not in sys.argv:
    webbrowser.open(f"http://localhost:{port}")
server.serve_forever()
