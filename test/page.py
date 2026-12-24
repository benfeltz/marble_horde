"""Serves the project over http (modules need it) under the same sub-path GitHub Pages uses."""
import functools, http.server, os, pathlib, threading
ROOT=pathlib.Path(__file__).resolve().parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def translate_path(self,p):return super().translate_path(p[len('/marble_horde'):] if p.startswith('/marble_horde') else p)
def serve(root=ROOT):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/marble_horde/'
def ready(pg):pg.wait_for_function('window.proto&&proto.assets.ready',timeout=30000)
