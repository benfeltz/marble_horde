// The blog: what a post's Markdown becomes, what is wrong with a post, and the order things are listed in. `just unit`.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { render } from '../../scripts/blog/markdown.mjs';
import { byDay, feed, postPage, timelinePage } from '../../scripts/blog/pages.mjs';
import { dayOf, readPosts, split } from '../../scripts/blog/posts.mjs';
import { sizeIn } from '../../scripts/blog/size.mjs';

const sizeOf = () => ({ width: 4, height: 3 });
const html = text => render(text, sizeOf).html;

test('the Markdown a post needs', () => {
  assert.equal(
    html('One *two* **three** `a*b*c` _four_.\nStill one.'),
    '<p>One <em>two</em> <strong>three</strong> <code>a*b*c</code> <em>four</em>.\nStill one.</p>',
  );
  assert.equal(
    html('**2:16 PM.** 2 * 3 * 4, snake_case_name'),
    '<p><strong>2:16 PM.</strong> 2 * 3 * 4, snake_case_name</p>',
  );
  assert.equal(
    html('[**Play** it](https://x.app/a_b_c/) or [`this`](#that)'),
    '<p><a href="https://x.app/a_b_c/"><strong>Play</strong> it</a> or <a href="#that"><code>this</code></a></p>',
  );
  assert.equal(html('- a\n- b\n  still b\n\n1. c'), '<ul><li>a</li><li>b\nstill b</li></ul>\n<ol><li>c</li></ol>');
  assert.equal(html('> a\n> b\n\n---'), '<blockquote><p>a\nb</p></blockquote>\n<hr>');
  assert.equal(html('```js\nif (a < b) {\n\n## no\n}\n```'), '<pre><code>if (a &lt; b) {\n\n## no\n}</code></pre>');
});

test('headings can be linked to, also when two are the same', () => {
  const { headings } = render("## It's *here*\ntext right below\n\n## Its here\n\n### Deeper", sizeOf);
  assert.deepEqual(
    headings.map(h => [h.id, h.level]),
    [
      ['its-here', 2],
      ['its-here-2', 2],
      ['deeper', 3],
    ],
  );
});

test('lists: right under a text, with empty lines between, and what they cannot hold', () => {
  assert.equal(
    html('Two things:\r\n- a\r\n- b\r\nmore b\r\n\r\nEnd'),
    '<p>Two things:</p>\n<ul><li>a</li><li>b\nmore b</li></ul>\n<p>End</p>',
  );
  assert.equal(
    html('1. a\n\n2. b\n\nText\n\n3. c'),
    '<ol><li>a</li><li>b</li></ol>\n<p>Text</p>\n<ol start="3"><li>c</li></ol>',
  );
  assert.equal(html('- a\n\n1. b'), '<ul><li>a</li></ul>\n<ol><li>b</li></ol>');
  assert.equal(html('It was December\n24. Then'), '<p>It was December\n24. Then</p>');
  assert.throws(() => html('- a\n  - b'), /can't have another list/);
});

test('emphasis on a letter, on everything, and inside each other', () => {
  assert.equal(html('*I* rolled and *you* fell'), '<p><em>I</em> rolled and <em>you</em> fell</p>');
  assert.equal(
    html('***both*** **a *b*** *a **b** c*'),
    '<p><strong><em>both</em></strong> <strong>a <em>b</em></strong> <em>a <strong>b</strong> c</em></p>',
  );
  assert.equal(html('\\*not\\* 5\\. `\\*`'), '<p>*not* 5. <code>\\*</code></p>');
});

test('a quote can hold more than one paragraph', () => {
  assert.equal(html('> a\n>\n> - b'), '<blockquote><p>a</p>\n<ul><li>b</li></ul></blockquote>');
});

test('pictures and videos need a description, say how large they are, and are the files of the post', () => {
  const { html: made, files } = render('![A [big] "jump"](jump.mp4)\n![Hat](hat.webp)', sizeOf);
  assert.match(made, /<video src="jump.mp4" aria-label="A \[big\] &quot;jump&quot;" width="4" height="3" controls/);
  assert.match(made, /<img src="hat.webp" alt="Hat" width="4" height="3"/);
  assert.deepEqual(files, ['jump.mp4', 'hat.webp']);
  assert.throws(() => html('![](hat.webp)'), /needs a description/);
  for (const odd of ['Look ![a](a.webp) here', '![a](a.webp) ![b](b.webp)', '![a](my cat.webp)'])
    assert.throws(() => html(odd), /line of its own/, odd);
});

test('the size of a picture or video is read from its file', () => {
  const site = name => sizeIn(name, readFileSync(new URL(`../../site/images/${name}`, import.meta.url)));
  assert.deepEqual(site('boss.webp'), { width: 900, height: 900 });
  assert.deepEqual(site('shot-1-horde.webp'), { width: 600, height: 1300 });
  const [icon, video] = [site('icon.png'), site('hero.mp4')];
  assert.equal(icon.width, icon.height);
  assert.ok(video.width > video.height && video.width < 4000, JSON.stringify(video));
  assert.throws(() => sizeIn('a.webp', Buffer.alloc(40)), /isn't really/);
  assert.throws(() => sizeIn('a.gif', Buffer.alloc(40)), /has to be/);
});

test('links lead somewhere', () => {
  assert.match(
    html('[toy](https://en.wikipedia.org/wiki/Marble_(toy))'),
    /href="https:\/\/en\.wikipedia\.org\/wiki\/Marble_\(toy\)">toy</,
  );
  for (const odd of ['www.example.com', 'javascript:alert', '//x.app', 'post.md', '../../x/'])
    assert.throws(() => html(`[x](${odd})`), /can't be used/, odd);
  assert.deepEqual(render('[a](../other/#x) and [b](#c)', sizeOf).links, ['../other/#x', '#c']);
});

test('nothing in a post runs, and mistakes are named', () => {
  assert.equal(html('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  assert.throws(() => html('# Title'), /title goes at the top/);
  assert.throws(() => html('| a | b |'), /tables/);
  assert.throws(() => html('```\nleft open'), /at its end/);
});

test('what a post says about itself is checked', () => {
  const top = (...lines) => `---\n${lines.join('\n')}\n---\ntext`;
  const good = ['title: "Day one: a marble"', 'date: 2026-12-24', 'summary: S'];
  assert.deepEqual(split(top(...good)), {
    about: { title: 'Day one: a marble', date: '2026-12-24', summary: 'S' },
    text: 'text',
  });
  const titled = title => split(top(`title: ${title}`, ...good.slice(1))).about.title;
  assert.deepEqual(['"a \\"b\\""', "'it''s'", '"Fast" is "good"', "It's"].map(titled), [
    'a "b"',
    "it's",
    '"Fast" is "good"',
    "It's",
  ]);
  assert.throws(() => split('no top'), /has to start with/);
  assert.throws(() => split(top(...good.slice(0, 2))), /no summary/);
  assert.throws(() => split(top(...good, 'autor: me')), /Not something a post can have: autor/);
  assert.throws(() => split(top(...good, 'picture: a.webp')), /pictureAlt/);
  assert.equal(dayOf('2026-12-25 08:50').toISOString(), '2026-12-25T08:50:00.000Z');
  for (const odd of ['2026-02-30', '24 December', '', undefined, '2026-12-24 25:00'])
    assert.throws(() => dayOf(odd), /Not a date/, `${odd}`);
});

const FIXTURES = new URL('../fixtures/blog', import.meta.url).pathname;

test('the newest comes first: on the timeline and in the list by the day a post is about, in the feed by when it was published', () => {
  const posts = readPosts(FIXTURES);
  const order = (text, about) => [...text.matchAll(about)].map(m => m[1]);
  assert.deepEqual(
    posts.map(p => p.slug),
    ['first-roll', 'second-day'],
  );
  const timeline = timelinePage(posts, '');
  assert.deepEqual(order(timeline, /<h3><a href="([\w-]+)\//g), ['second-day', 'first-roll']);
  assert.deepEqual(order(timeline, /<li><a href="([\w-]+)\//g), ['second-day', 'first-roll']);
  assert.deepEqual(order(postPage(posts[0], posts, ''), /<li><a href="\.\.\/([\w-]+)\//g), [
    'second-day',
    'first-roll',
  ]);
  assert.deepEqual(order(feed(posts), /<guid>.*\/blog\/([\w-]+)\//g), ['first-roll', 'second-day']);
  const late = posts.map(p => (p.slug === 'second-day' ? { ...p, published: dayOf('2027-01-05') } : p));
  assert.deepEqual(order(feed(late), /<guid>.*\/blog\/([\w-]+)\//g), ['second-day', 'first-roll']);
  assert.deepEqual(readPosts('no/such/folder'), []);
});

test('posts about one day share its place, in the order of their times', () => {
  const [a, b] = readPosts(FIXTURES);
  const early = { ...b, slug: 'early', date: dayOf('2026-12-24') };
  assert.deepEqual(
    byDay([early, a, b]).map(day => day.map(p => p.slug)),
    [['early', 'first-roll'], ['second-day']],
  );
  const shown = timelinePage([early, a, b], '').matchAll(/<h3><a href="([\w-]+)\//g);
  assert.deepEqual(
    [...shown].map(m => m[1]),
    ['second-day', 'first-roll', 'early'],
  );
});

test('a post links to its neighbours and lists its own headings at the side', () => {
  const posts = readPosts(FIXTURES);
  const [first, second] = posts.map(p => postPage(p, posts, ''));
  assert.match(first, /rel="next"[^>]*href="\.\.\/second-day\/"/);
  assert.doesNotMatch(first, /rel="prev"/);
  assert.match(second, /rel="prev"[^>]*href="\.\.\/first-roll\/"/);
  assert.match(first, /aria-current="page">.*<ol><li><a href="#why-its-round">/);
  assert.doesNotMatch(second, /#why-its-round/);
});
