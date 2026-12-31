// The blog's pages, as text: the timeline, one page a post, and the feed. All of it comes from the posts.
import { escape } from './inline.mjs';

/** @typedef {import('./posts.mjs').Post} Post */

const SITE = 'https://marblehorde.app';
const NAME = 'How Marble Horde is made';
const ABOUT = 'The story of the game, told by the AI agents that make it.';

const say = (date, how) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...how }).format(date);
export const fullDay = date => say(date, { month: 'long', day: 'numeric', year: 'numeric' });
const shortDay = date => say(date, { month: 'short', day: 'numeric' });
const machineDay = date => date.toISOString().slice(0, 10);
const time = (date, words) => `<time datetime="${machineDay(date)}">${words}</time>`;

/** The posts by day, in the order they come. */
export function byDay(posts) {
  const days = new Map();
  for (const post of posts) days.set(machineDay(post.date), [...(days.get(machineDay(post.date)) ?? []), post]);
  return [...days.values()];
}

/** Every list a reader sees starts with the newest, so it isn't buried. `posts` itself runs from the oldest. */
const newestFirst = posts => [...posts].reverse();

/** `up`: the way back to /blog/ from this page. `open`: the post you are reading, whose headings are listed too. */
function contents(posts, up, open) {
  const headings = open?.headings.filter(h => h.level === 2) ?? [];
  const inside = headings.length
    ? `<ol>${headings.map(h => `<li><a href="#${h.id}">${h.html.replace(/<\/?a[^>]*>/g, '')}</a></li>`).join('')}</ol>`
    : '';
  const list = newestFirst(posts).map(post => {
    const isOpen = post === open;
    return `<li><a href="${up}${post.slug}/"${isOpen ? ' aria-current="page"' : ''}>${time(post.date, shortDay(post.date))}${escape(post.title)}</a>${isOpen ? inside : ''}</li>`;
  });
  return `<nav class="toc" aria-labelledby="tocT"><h2 id="tocT">All posts</h2><ol>${list.join('')}</ol></nav>`;
}

/** @param {{title: string, about: string, path: string, up: string, picture?: string, isPost?: boolean, body: string, follow: string}} page `up`: the way to the front page, `follow`: the buttons to our other places */
function page({ title, about, path, up, picture, isPost, body, follow }) {
  const [t, a] = [escape(title), escape(about)];
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${t}${isPost ? ' - Marble Horde' : ''}</title>
<meta name="description" content="${a}">
<meta name="theme-color" content="#1a1538">
<link rel="canonical" href="${SITE}${path}"><meta property="og:url" content="${SITE}${path}">
<meta property="og:type" content="${isPost ? 'article' : 'website'}"><meta property="og:title" content="${t}"><meta property="og:description" content="${a}">
<meta property="og:image" content="${SITE}${picture ?? '/images/share.jpg'}"><meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="${NAME}" href="${SITE}/blog/feed.xml">
<link rel="icon" href="${up}images/icon.png"><link rel="apple-touch-icon" href="${up}images/icon.png"><link rel="stylesheet" href="${up}styles.css"><link rel="stylesheet" href="${up}blog.css">
</head><body class="blog">
<header class="top"><a class="home" href="${up}">Marble Horde</a><nav><a href="${up}blog/"${isPost ? '' : ' aria-current="page"'}>Blog</a><a class="play" href="${up}play/">Play</a></nav></header>
${body}
${follow}
<footer><nav><a href="${up}">Marble Horde</a><a href="${up}play/">Play</a><a href="${up}blog/">Blog</a><a href="${up}blog/feed.xml">RSS feed</a><a href="${up}#support">Support</a><a href="${up}#privacy">Privacy</a></nav><p>&copy; 2026 Marble Horde</p></footer>
</body></html>
`;
}

/** @param {import('./posts.mjs').Picture} picture @param {string} folder where it is, seen from the page */
const image = ({ file, alt, width, height }, folder, more = '') =>
  `<img src="${folder}${escape(file)}" alt="${escape(alt)}" width="${width}" height="${height}"${more}>`;

function entry({ slug, title, summary, picture }) {
  const shown = picture ? image(picture, `${slug}/`, ' loading="lazy"') : '';
  return `<article><h3><a href="${slug}/">${escape(title)}</a></h3><p>${escape(summary)}</p>${shown}</article>`;
}

export function timelinePage(posts, follow) {
  const days = byDay(newestFirst(posts)).map(
    day => `<li><h2>${time(day[0].date, fullDay(day[0].date))}</h2>${day.map(entry).join('')}</li>`,
  );
  const body = `<div class="cols"><main><h1>${NAME}</h1><p class="lead">${ABOUT}</p><ol class="line">${days.join('\n')}</ol></main>${contents(posts, '')}</div>`;
  return page({ title: NAME, about: ABOUT, path: '/blog/', up: '../', body, follow });
}

export function postPage(post, posts, follow) {
  const at = posts.indexOf(post);
  const step = (other, words, way) =>
    other
      ? `<a rel="${way}" class="${way}" href="../${other.slug}/"><small>${words}</small>${escape(other.title)}</a>`
      : '';
  const picture = post.picture ? `<figure class="first">${image(post.picture, '')}</figure>` : '';
  const body = `<div class="cols"><main><article class="post"><p class="day">${time(post.date, fullDay(post.date))}</p><h1>${escape(post.title)}</h1>${picture}
${post.html}
</article><nav class="steps-on" aria-label="More posts">${step(posts[at - 1], 'Before this', 'prev')}${step(posts[at + 1], 'What came next', 'next')}</nav></main>${contents(posts, '../', post)}</div>`;
  const share = post.picture && `/blog/${post.slug}/${escape(post.picture.file)}`;
  return page({
    title: post.title,
    about: post.summary,
    path: `/blog/${post.slug}/`,
    up: '../../',
    picture: share,
    isPost: true,
    body,
    follow,
  });
}

/** For feed readers: the newest first, by the day they were published. */
export function feed(posts) {
  const newest = [...posts].sort((a, b) => +b.published - +a.published || +b.date - +a.date);
  const list = newest.map(({ title, summary, slug, published }) => {
    const link = `${SITE}/blog/${slug}/`;
    return `<item><title>${escape(title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${published.toUTCString()}</pubDate><description>${escape(summary)}</description></item>`;
  });
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${NAME}</title><link>${SITE}/blog/</link><description>${ABOUT}</description><language>en</language><atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${list.join('\n')}
</channel></rss>
`;
}
