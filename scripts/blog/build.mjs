// Puts the blog into the website: /blog/, a folder for each post, and the links to it on the front page. Without posts there is no blog, and no link.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { feed, postPage, timelinePage } from './pages.mjs';
import { readPosts } from './posts.mjs';

/** The front page has these marks where the links go. */
const LINKS = {
  '<!--blog-story-->': '<p class="story"><a href="blog/">Read how the game is made</a></p>',
  '<!--blog-foot-->': '<a href="blog/">Blog</a>',
};

/** The buttons to our other places, as they are on the front page. */
function socials(front) {
  const [buttons] = front.match(/<div class="follow">.*?<\/div>/s) ?? [];
  if (!buttons) throw new Error('The front page has lost its links to YouTube and Instagram');
  return buttons;
}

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
  const follow = socials(front);
  for (const post of posts) {
    mkdirSync(`${site}/blog/${post.slug}`);
    for (const file of post.files) cpSync(`${from}/${post.slug}/${file}`, `${site}/blog/${post.slug}/${file}`);
    writeFileSync(`${site}/blog/${post.slug}/index.html`, postPage(post, posts, follow));
  }
  writeFileSync(`${site}/blog/index.html`, timelinePage(posts, follow));
  writeFileSync(`${site}/blog/feed.xml`, feed(posts));
  return posts.length;
}
