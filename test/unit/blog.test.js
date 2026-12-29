// The blog: what a post's Markdown becomes, what is wrong with a post, and the order things are listed in. `just unit`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { render } from '../../scripts/blog/markdown.mjs';
import { byDay, feed, postPage, timelinePage } from '../../scripts/blog/pages.mjs';
import { dayOf, readPosts, split } from '../../scripts/blog/posts.mjs';

const html = text => render(text).html;

test('the Markdown a post needs', () => {
  assert.equal(html('One *two* **three** `a*b*c` _four_.\nStill one.'), '<p>One <em>two</em> <strong>three</strong> <code>a*b*c</code> <em>four</em>.\nStill one.</p>'); // prettier-ignore
  assert.equal(html('**2:16 PM.** 2 * 3 * 4, snake_case_name'), '<p><strong>2:16 PM.</strong> 2 * 3 * 4, snake_case_name</p>'); // prettier-ignore
  assert.equal(html('[**Play** it](https://x.app/a_b_c/) or [`this`](#that)'), '<p><a href="https://x.app/a_b_c/"><strong>Play</strong> it</a> or <a href="#that"><code>this</code></a></p>'); // prettier-ignore
  assert.equal(html('- a\n- b\n  still b\n\n1. c'), '<ul><li>a</li><li>b\n  still b</li></ul>\n<ol><li>c</li></ol>');
  assert.equal(html('> a\n> b\n\n---'), '<blockquote><p>a\nb</p></blockquote>\n<hr>');
  assert.equal(html('```js\nif (a < b) {\n\n## no\n}\n```'), '<pre><code>if (a &lt; b) {\n\n## no\n}</code></pre>');
});

test('headings can be linked to, also when two are the same', () => {
  const { headings } = render("## It's *here*\ntext right below\n\n## Its here\n\n### Deeper");
  assert.deepEqual(headings.map(h => [h.id, h.level]), [['its-here', 2], ['its-here-2', 2], ['deeper', 3]]); // prettier-ignore
});

test('pictures and videos need a description, and are the files of the post', () => {
  const { html: made, files } = render('![A "jump"](jump.mp4)\n\n![Hat](hat.webp)');
  assert.match(made, /<video src="jump.mp4" aria-label="A &quot;jump&quot;" controls/);
  assert.match(made, /<img src="hat.webp" alt="Hat"/);
  assert.deepEqual(files, ['jump.mp4', 'hat.webp']);
  assert.throws(() => render('![](hat.webp)'), /needs a description/);
});

test('nothing in a post runs, and mistakes are named', () => {
  assert.equal(html('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  assert.throws(() => html('[x](javascript:alert)'), /can't be used/);
  assert.throws(() => html('# Title'), /title goes at the top/);
  assert.throws(() => html('| a | b |'), /tables/);
});

test('what a post says about itself is checked', () => {
  const top = (...lines) => `---\n${lines.join('\n')}\n---\ntext`;
  const good = ['title: "Day one: a marble"', 'date: 2026-12-24', 'summary: S'];
  assert.deepEqual(split(top(...good)), { about: { title: 'Day one: a marble', date: '2026-12-24', summary: 'S' }, text: 'text' }); // prettier-ignore
  assert.throws(() => split('no top'), /has to start with/);
  assert.throws(() => split(top(...good.slice(0, 2))), /no summary/);
  assert.throws(() => split(top(...good, 'autor: me')), /Not something a post can have: autor/);
  assert.throws(() => split(top(...good, 'picture: a.webp')), /pictureAlt/);
  assert.equal(dayOf('2026-12-25 08:50').toISOString(), '2026-12-25T08:50:00.000Z');
  for (const odd of ['2026-02-30', '24 December', '', undefined, '2026-12-24 25:00']) assert.throws(() => dayOf(odd), /Not a date/, `${odd}`); // prettier-ignore
});

const FIXTURES = new URL('../fixtures/blog', import.meta.url).pathname;

test('the timeline goes by the day a post is about, the feed by when it was published', () => {
  const posts = readPosts(FIXTURES);
  const order = (text, about) => [...text.matchAll(about)].map(m => m[1]);
  assert.deepEqual(posts.map(p => p.slug), ['first-roll', 'second-day']); // prettier-ignore
  assert.deepEqual(order(timelinePage(posts), /<h3><a href="([\w-]+)\//g), ['first-roll', 'second-day']);
  assert.deepEqual(order(feed(posts), /<guid>.*\/blog\/([\w-]+)\//g), ['first-roll', 'second-day']);
  const late = posts.map(p => (p.slug === 'second-day' ? { ...p, published: dayOf('2027-01-05') } : p));
  assert.deepEqual(order(feed(late), /<guid>.*\/blog\/([\w-]+)\//g), ['second-day', 'first-roll']);
  assert.deepEqual(readPosts('no/such/folder'), []);
});

test('posts about one day share its place, in the order of their times', () => {
  const [a, b] = readPosts(FIXTURES);
  const early = { ...b, slug: 'early', date: dayOf('2026-12-24') };
  assert.deepEqual(byDay([early, a, b]).map(day => day.map(p => p.slug)), [['early', 'first-roll'], ['second-day']]); // prettier-ignore
});

test('a post links to its neighbours and lists its own headings at the side', () => {
  const posts = readPosts(FIXTURES);
  const [first, second] = posts.map(p => postPage(p, posts));
  assert.match(first, /rel="next"[^>]*href="\.\.\/second-day\/"/);
  assert.doesNotMatch(first, /rel="prev"/);
  assert.match(second, /rel="prev"[^>]*href="\.\.\/first-roll\/"/);
  assert.match(first, /aria-current="page">.*<ol><li><a href="#why-its-round">/);
  assert.doesNotMatch(second, /#why-its-round/);
});
