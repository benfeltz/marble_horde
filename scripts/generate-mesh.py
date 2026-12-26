"""Make a 3D model from a description with Tencent Hunyuan3D 3.6 on OpenRouter. Each run of a new NAME costs about $1.40.

  OPENROUTER_KEY_FILE=~/somewhere/openrouter.key python3 scripts/generate-mesh.py OUTDIR NAME "what it looks like"

Writes OUTDIR/NAME.glb (several MB: keep OUTDIR outside the repo, then shrink the model into a pack, see PACKS.md). NAME.json remembers the job, so
running the same NAME again picks up the job already paid for instead of buying another. Files stay on their server for 24 hours.
Ask for clean, bright colours and "no head, no stand, no base"; asking for wear or dark creases gives something that looks brown in the game."""
import json, os, sys, time, urllib.error, urllib.request as web
API, FACES, WAIT = 'https://openrouter.ai/api/alpha/3d', 200000, 900   # asking for few faces turns smooth metal into flat facets; shrink it afterwards instead

class Stay(web.HTTPRedirectHandler):                       # the download link is a redirect that must be followed without the key
    def redirect_request(self, req, fp, code, msg, headers, newurl): return None

def main(folder, name, prompt):
    if len(prompt) > 1024: sys.exit(f'The description is {len(prompt)} letters; the limit is 1024')
    key = open(os.path.expanduser(os.environ['OPENROUTER_KEY_FILE'])).read().strip(); head = {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'}
    ask = lambda url, body=None: json.load(web.urlopen(web.Request(url, data=body, headers=head), timeout=60))
    os.makedirs(folder, exist_ok=True); base = os.path.join(folder, name)
    if os.path.exists(base + '.json'): job = json.load(open(base + '.json')); print('picking up the job already paid for')
    else:
        body = {'model': 'tencent/hy-3d-3.6', 'prompt': prompt, 'output_format': 'glb', 'face_count': FACES}
        try: job = ask(API, json.dumps(body).encode())
        except urllib.error.HTTPError as e: sys.exit(f'{e.code}: {e.read().decode()[:500]}')
        json.dump(job, open(base + '.json', 'w'))
    start = time.time()
    while (now := ask(job['polling_url']))['status'] not in ('completed', 'failed', 'expired'):
        if time.time() - start > WAIT: sys.exit('still working; run this again to pick it up')
        time.sleep(6)
    if now['status'] != 'completed': sys.exit(f"{now['status']}: {now.get('error')}. Delete {base}.json to try again")
    try: link = web.build_opener(Stay).open(web.Request(now['unsigned_urls'][0], headers=head), timeout=60).headers['Location']
    except urllib.error.HTTPError as e: link = e.headers['Location']
    with open(base + '.glb', 'wb') as f: f.write(web.urlopen(link, timeout=300).read())
    print(f"{base}.glb, {os.path.getsize(base + '.glb') / 1e6:.1f} MB, cost ${(now.get('usage') or {}).get('cost')}")

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:])
