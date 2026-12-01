"""Tiny static server for local checks: python scripts/serve.py dist/prod 8790"""
import functools, http.server, sys
root, port = sys.argv[1], int(sys.argv[2])
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
http.server.ThreadingHTTPServer(("127.0.0.1", port), h).serve_forever()
