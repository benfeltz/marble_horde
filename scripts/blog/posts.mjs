// Reads the posts: a folder each, with post.md and its pictures. What's wrong with one is said in words, and nothing is published until it's right.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { render, slugOf } from './markdown.mjs';
import { sizeIn } from './size.mjs';

/** What stands between the --- lines at the top of a post, and whether it has to. */
const FIELDS = { title: true, summary: true, date: true, published: false, picture: false, pictureAlt: false };
const HEAVIEST = 8; // MB, for one picture or video

/** @typedef {{file: string, alt: string, width: number, height: number}} Picture */
/** `files`: what has to be next to its page. @typedef {{slug: string, title: string, summary: string, date: Date, published: Date, picture: Picture | null, html: string, headings: import('./markdown.mjs').Heading[], files: string[], links: string[]}} Post */

/** `2026-12-24`, or `2026-12-24 14:16` to put posts about one day in order. Kept as if in UTC, so it reads the same wherever the site is built. */
export function dayOf(text) {
  const [, day, time = '00:00'] = text?.match(/^(\d{4}-\d\d-\d\d)(?: (\d\d:\d\d))?$/) ?? [];
  const date = new Date(`${day}T${time}Z`);
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day)
    throw new Error(`Not a date: ${text} (use 2026-12-24 or 2026-12-24 14:16)`);
  return date;
}

/** Without the quote marks round it, if there are any. */
function unquoted(value) {
  const [, double, single] = value.match(/^(?:"((?:[^"\\]|\\.)*)"|'((?:[^']|'')*)')$/) ?? [];
  return double?.replace(/\\(.)/g, '$1') ?? single?.replace(/''/g, "'") ?? value;
}

/** Splits a post into what it says about itself and its text. */
export function split(source) {
  const [, top, text] = source.replace(/\r/g, '').match(/^---\n(.*?)\n---\n(.*)$/s) ?? [];
  if (top === undefined) throw new Error('It has to start with its title, date and summary between two --- lines');
  const about = {};
  for (const line of top.split('\n').filter(l => l.trim())) {
    const [, name, value] = line.match(/^(\w+):\s*(.*?)\s*$/) ?? [];
    if (!(name in FIELDS))
      throw new Error(`Not something a post can have: ${line} (it can have ${Object.keys(FIELDS).join(', ')})`);
    about[name] = unquoted(value);
  }
  for (const [name, isNeeded] of Object.entries(FIELDS))
    if (isNeeded && !about[name]) throw new Error(`It has no ${name}`);
  if (about.picture && !about.pictureAlt)
    throw new Error('Its picture needs a pictureAlt: what you see, for people who can’t');
  return { about, text };
}

/** Reads a file of the post, to know it's there and how large it is. */
function sizeOf(folder, file) {
  if (/^(https?:|\/)|\.\./.test(file)) throw new Error(`${file} has to be in the post's own folder`);
  if (!existsSync(`${folder}/${file}`)) throw new Error(`${file} isn't in its folder`);
  const bytes = readFileSync(`${folder}/${file}`);
  const mb = bytes.length / 1024 / 1024;
  if (mb > HEAVIEST) throw new Error(`${file} is ${mb.toFixed(1)} MB, over ${HEAVIEST}`);
  return sizeIn(file, bytes);
}

/** @returns {Post} */
function readPost(folder, slug) {
  if (slug !== slugOf(slug))
    throw new Error(`Its folder can only have small letters, numbers and dashes, like ${slugOf(slug)}`);
  const { about, text } = split(readFileSync(`${folder}/post.md`, 'utf8'));
  const { html, headings, files, links } = render(text, file => sizeOf(folder, file));
  const { title, summary, picture: file, pictureAlt: alt } = about;
  const picture = file ? { file, alt, ...sizeOf(folder, file) } : null;
  const date = dayOf(about.date);
  const published = about.published ? dayOf(about.published) : date;
  return {
    slug,
    title,
    summary,
    date,
    published,
    picture,
    html,
    headings,
    links,
    files: file ? [file, ...files] : files,
  };
}

/** Links to other posts and to headings have to lead somewhere. @param {Post} post @param {Post[]} posts */
function checkLinks(post, posts) {
  for (const link of post.links) {
    const [, slug, id] = link.match(/^(?:(?:\.\.|\/blog)\/([\w-]+)\/?)?(?:#(.*))?$/) ?? [];
    const to = slug ? posts.find(p => p.slug === slug) : post;
    if (!to) throw new Error(`It links to ${link}, but there is no such post`);
    if (id && !to.headings.some(h => h.id === id)) throw new Error(`It links to ${link}, but there is no such heading`);
  }
}

/** All posts, the oldest day first. @param {string} root @returns {Post[]} */
export function readPosts(root) {
  if (!existsSync(root)) return [];
  const isPost = entry => entry.isDirectory() && !entry.name.startsWith('.');
  const slugs = readdirSync(root, { withFileTypes: true })
    .filter(isPost)
    .map(entry => entry.name);
  /** Says which post it's about. */
  const about = (slug, what) => {
    try {
      return what();
    } catch (e) {
      throw new Error(`${root}/${slug}/post.md: ${e.message}`, { cause: e });
    }
  };
  const posts = slugs.map(slug => about(slug, () => readPost(`${root}/${slug}`, slug)));
  for (const post of posts) about(post.slug, () => checkLinks(post, posts));
  return posts.sort((a, b) => +a.date - +b.date || a.slug.localeCompare(b.slug));
}
