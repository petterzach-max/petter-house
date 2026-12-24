"""Local preview: serves the project folder and runs the recipe importer the way Vercel does. Localhost only."""
import importlib.util
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

os.environ['HOUSE_DEV'] = '1'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('imp', os.path.join(ROOT, 'api', 'import.py'))
imp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(imp)


class H(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                      '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_GET(self):
        if self.path.startswith('/api/import'):
            return imp.handler.do_GET(self)
        return super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 5174), H).serve_forever()
