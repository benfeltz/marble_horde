// Reads the posts: a folder each, with post.md and its pictures. What's wrong with one is said in words, and nothing is published until it's right.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { render, slugOf } from './markdown.mjs';

/** What stands between the --- lines at the top of a post, and whether it has to. */
const FIELDS = { title: true, summary: true, date: true, published: false, picture: false, pictureAlt: false };
const HEAVIEST = 8; // MB, for one picture or video

/** @typedef {{slug: string, title: string, summary: string, date: Date, published: Date, picture?: string, pictureAlt?: string, html: string, headings: {id: string, level: number, html: string}[]}} Post */

/** `2026-12-24`, or `2026-12-24 14:16` to put posts about one day in order. Kept as if in UTC, so it reads the same wherever the site is built. */
export function dayOf(text) {
  const [, day, time = '00:00'] = text?.match(/^(\d{4}-\d\d-\d\d)(?: (\d\d:\d\d))?$/) ?? [];
  const date = new Date(`${day}T${time}Z`);
  if (Number.isNaN(+date) || date.toISOString().slice(0, 10) !== day) throw new Error(`Not a date: ${text} (use 2026-12-24 or 2026-12-24 14:16)`); // prettier-ignore
  return date;
}

/** Splits a post into what it says about itself and its text. */
export function split(source) {
  const [, top, text] = source.replace(/\r/g, '').match(/^---\n(.*?)\n---\n(.*)$/s) ?? [];
  if (top === undefined) throw new Error('It has to start with its title, date and summary between two --- lines');
  const about = {};
  for (const line of top.split('\n').filter(l => l.trim())) {
    const [, name, value] = line.match(/^(\w+):\s*(.*?)\s*$/) ?? [];
    if (!(name in FIELDS)) throw new Error(`Not something a post can have: ${line} (it can have ${Object.keys(FIELDS).join(', ')})`); // prettier-ignore
    about[name] = value.replace(/^(["'])(.*)\1$/, '$2');
  }
  for (const [name, isNeeded] of Object.entries(FIELDS))
    if (isNeeded && !about[name]) throw new Error(`It has no ${name}`);
  if (about.picture && !about.pictureAlt)
    throw new Error('Its picture needs a pictureAlt: what you see, for people who can’t');
  return { about, text };
}

function checkFile(folder, file) {
  if (/^(https?:|\/)|\.\./.test(file)) throw new Error(`${file} has to be in the post's own folder`);
  if (!existsSync(`${folder}/${file}`)) throw new Error(`${file} isn't in its folder`);
  const mb = statSync(`${folder}/${file}`).size / 1024 / 1024;
  if (mb > HEAVIEST) throw new Error(`${file} is ${mb.toFixed(1)} MB, over ${HEAVIEST}`);
}

/** @returns {Post} */
function readPost(folder, slug) {
  if (slug !== slugOf(slug))
    throw new Error(`Its folder can only have small letters, numbers and dashes, like ${slugOf(slug)}`);
  const { about, text } = split(readFileSync(`${folder}/post.md`, 'utf8'));
  const { html, headings, files } = render(text);
  for (const file of [...files, ...(about.picture ? [about.picture] : [])]) checkFile(folder, file);
  const date = dayOf(about.date);
  return { ...about, slug, html, headings, date, published: about.published ? dayOf(about.published) : date };
}

/** All posts, the oldest day first. @param {string} root @returns {Post[]} */
export function readPosts(root) {
  if (!existsSync(root)) return [];
  const slugs = readdirSync(root, { withFileTypes: true }).filter(f => f.isDirectory()).map(f => f.name); // prettier-ignore
  const posts = slugs.map(slug => {
    try {
      return readPost(`${root}/${slug}`, slug);
    } catch (e) {
      throw new Error(`${root}/${slug}/post.md: ${e.message}`, { cause: e });
    }
  });
  return posts.sort((a, b) => +a.date - +b.date || a.slug.localeCompare(b.slug));
}
