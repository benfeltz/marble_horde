"""Try the working copy on a phone, without merging: npm run phone

iPhones only allow tilt on a secure page, so this serves https with a home-made certificate. Safari warns the first time:
Show Details, then "visit this website". The phone must be on the same Wi-Fi (or the same Tailscale network).
Shares only the game's own files, never the rest of the folder, and tells the browser to keep nothing.
"""
import http.server, os, pathlib, shutil, ssl, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent; KEEP = ROOT / '.phone'; PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8443
OPEN = {'index.html', 'src', 'vendor', 'assets'}

def run(*a):
    try: return subprocess.run(a, capture_output=True, text=True, timeout=5).stdout.strip()
    except Exception: return ''
ips = [i for i in [run('ipconfig', 'getifaddr', 'en0'), run('ipconfig', 'getifaddr', 'en1'), *run('tailscale', 'ip', '-4').split()[:1]] if i]

KEEP.mkdir(exist_ok=True); os.chmod(KEEP, 0o700); cert, key, names = KEEP / 'cert.pem', KEEP / 'key.pem', KEEP / 'for.txt'
want = ','.join('IP:' + i for i in ['127.0.0.1', *ips])
if not cert.exists() or not names.exists() or names.read_text() != want or subprocess.run(['openssl', 'x509', '-checkend', '86400', '-noout', '-in', cert], capture_output=True).returncode:
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-subj', '/CN=Marble Horde test', '-addext', 'subjectAltName=' + want, '-keyout', key, '-out', cert], check=True, capture_output=True)
    os.chmod(key, 0o600); names.write_text(want)

class Game(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def setup(self):                                    # the handshake happens here, on this visitor's own thread, so a stuck one can't block the rest
        self.request.settimeout(20); self.request.do_handshake(); super().setup()
    def send_head(self):
        if self.path == '/': self.send_response(302); self.send_header('Location', '/?debug'); self.end_headers(); return None
        p = pathlib.Path(self.translate_path(self.path)).resolve(); rel = p.relative_to(ROOT).parts if p.is_relative_to(ROOT) else ('..',)
        if rel and (rel[0] not in OPEN or p.is_dir()): self.send_error(404); return None
        return super().send_head()
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass                    # phones drop connections all the time

ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert, key)
s = Server(('0.0.0.0', PORT), Game); s.socket = ctx.wrap_socket(s.socket, server_side=True, do_handshake_on_connect=False)
for i in ips: print(f'https://{i}:{PORT}/', '(Tailscale)' if i.startswith('100.') else '(same Wi-Fi)', flush=True)
if ips and shutil.which('qrencode') and sys.stdout.isatty(): subprocess.run(['qrencode', '-t', 'ANSIUTF8', f'https://{ips[0]}:{PORT}/'])
try: s.serve_forever()
except KeyboardInterrupt: pass
