// Puts the blog into the website: /blog/, a folder for each post, and the links to it on the front page. Without posts there is no blog, and no link.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { feed, postPage, timelinePage } from './pages.mjs';
import { readPosts } from './posts.mjs';

/** The front page has these marks where the links go. */
const LINKS = {
  '<!--blog-story-->': '<p class="story"><a href="blog/">Read how the game is made</a></p>',
  '<!--blog-foot-->': '<a href="blog/">Blog</a>',
};

/** @param {string} from the folder with the posts @param {string} site the collected website @returns {number} how many posts */
export function buildBlog(from, site) {
  const posts = readPosts(from);
  let front = readFileSync(`${site}/index.html`, 'utf8');
  for (const [mark, link] of Object.entries(LINKS)) {
    if (!front.includes(mark)) throw new Error(`The front page has lost its ${mark}`);
    front = front.replace(mark, posts.length ? link : '');
  }
  writeFileSync(`${site}/index.html`, front);
  if (!posts.length) return 0;
  mkdirSync(`${site}/blog`);
  for (const post of posts) {
    cpSync(`${from}/${post.slug}`, `${site}/blog/${post.slug}`, { recursive: true, filter: f => basename(f) !== 'post.md' && !basename(f).startsWith('.') }); // prettier-ignore
    writeFileSync(`${site}/blog/${post.slug}/index.html`, postPage(post, posts));
  }
  writeFileSync(`${site}/blog/index.html`, timelinePage(posts));
  writeFileSync(`${site}/blog/feed.xml`, feed(posts));
  return posts.length;
}
