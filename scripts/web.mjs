// Collects marblehorde.app into _site/: the website at the front, the game everyone plays under /play, the newest work under /next.
// The blog comes from the posts in blog/ (see blog/README.md), or in BLOG_DIR to look at drafts kept elsewhere.
// LIVE_DIR: a checkout of the released game, LIVE_TAG: its tag (web-3). Without them /play is the working copy too.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { buildBlog } from './blog/build.mjs';
import { stamp } from './stamp.mjs';

const { BLOG_DIR = 'blog', LIVE_DIR = '.', LIVE_TAG = '', GITHUB_SHA = Date.now().toString(36) } = process.env;
const change = (file, how) => writeFileSync(file, how(readFileSync(file, 'utf8')));

/** Copies the game in `from`. Browsers keep files for ten minutes, so every script's address carries `edition`: otherwise a visitor can get the new game with old scripts. */
function collect(from, to, edition) {
  for (const name of ['index.html', 'src', 'vendor', 'assets']) cpSync(`${from}/${name}`, `${to}/${name}`, { recursive: true });
  const scripts = readdirSync(`${to}/src`, { recursive: true }).filter(name => name.endsWith('.js')).map(name => `src/${name}`);
  for (const name of ['index.html', ...scripts]) change(`${to}/${name}`, text => text.replace(/((?:from '\.{1,2}\/|src="src\/)[^'"]+\.js)(['"])/g, `$1?v=${edition}$2`));
}

rmSync('_site', { recursive: true, force: true });
mkdirSync('_site');
cpSync('site', '_site', { recursive: true });
const posts = buildBlog(BLOG_DIR, '_site');

collect(LIVE_DIR, '_site/play', LIVE_TAG || GITHUB_SHA.slice(0, 8));
const live = stamp('_site/play/index.html', { from: LIVE_DIR, where: ' web', number: LIVE_TAG.replace('web-', '') });

collect('.', '_site/next', GITHUB_SHA.slice(0, 8));
const next = stamp('_site/next/index.html', { where: ' next' });
change('_site/next/index.html', html => html.replace('<html', '<html data-next').replace('<head>', '<head><meta name="robots" content="noindex">')); // see src/edition.js

console.log(`_site/ ready, /play ${live}, /next ${next}, ${posts} blog posts`);
