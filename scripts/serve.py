"""Tiny static server for local checks and previews:
    python scripts/serve.py dist/prod 8790 [host]      (host defaults to 127.0.0.1)
Serves the directory by path on every request, so a rebuilt directory is picked up without a restart.
Responses carry no-store so preview panes always show the latest build."""
import functools, http.server, sys
root, port = sys.argv[1], int(sys.argv[2])
host = sys.argv[3] if len(sys.argv) > 3 else "127.0.0.1"


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):  # quiet
        pass


h = functools.partial(Handler, directory=root)
http.server.ThreadingHTTPServer((host, port), h).serve_forever()
