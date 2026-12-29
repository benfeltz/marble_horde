// Turns a post's Markdown into HTML, block by block. Only what posts need: headings, paragraphs, lists, quotes, code, pictures and videos.
// What it can't do is an error that says so, never a page that looks wrong.
import { escape, inline } from './inline.mjs';

/** What a heading is called in an address: "Day one!" is day-one. */
export const slugOf = text =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

/** Width and height, so the page keeps its place while pictures load. @typedef {{width: number, height: number}} Size */
/** @typedef {{id: string, level: number, html: string}} Heading */
/** What is found on the way. @typedef {{headings: Heading[], files: string[], links: string[], sizeOf: (file: string) => Size}} Notes */

const FENCE = /^```/;
const ITEM = /^(?:[-*]|\d+\.)\s+/;
const BULLET = /^[-*]\s+/;
const QUOTE = /^>\s?/;
const FIGURE = /^!\[((?:(?!\]\().)*)\]\(([^()\s]+)\)$/;
const RULE = /^(-{3,}|\*{3,})$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
/** These end the paragraph above them, also without an empty line. A line that starts with "24." doesn't: it could be the end of a sentence. */
const STARTS_ANEW = [FENCE, BULLET, /^1\.\s/, QUOTE, FIGURE, RULE, HEADING, /^\|/];

const refuse = why => {
  throw new Error(why);
};

/** @param {string} words @param {string} file @param {Notes} notes */
function figure(words, file, { files, sizeOf }) {
  if (!words.trim()) refuse(`${file} needs a description: ![what you see](${file})`);
  files.push(file);
  const { width, height } = sizeOf(file);
  const [about, src, size] = [escape(words), escape(file), `width="${width}" height="${height}"`];
  return file.endsWith('.mp4')
    ? `<figure><video src="${src}" aria-label="${about}" ${size} controls loop muted playsinline preload="metadata"></video></figure>`
    : `<figure><img src="${src}" alt="${about}" ${size} loading="lazy"></figure>`;
}

/** @param {string} line @param {Notes} notes */
function heading(line, { headings, links }) {
  const [, { length: level }, words] = line.match(HEADING);
  if (level === 1) refuse('The title goes at the top, between the --- lines. Headings in the text start with ##');
  if (level > 3) refuse(`Headings have two or three #, not ${level}: ${words}`);
  let id = slugOf(words);
  for (let n = 2; headings.some(h => h.id === id); n++) id = `${slugOf(words)}-${n}`;
  const html = inline(words, links);
  headings.push({ id, level, html });
  return `<h${level} id="${id}">${html}</h${level}>`;
}

/* Each of these takes its lines off the front of `lines`. */

function takeCode(lines) {
  lines.shift();
  const end = lines.findIndex(line => FENCE.test(line));
  if (end < 0) refuse('A block of code has no ``` at its end');
  const code = lines.splice(0, end + 1).slice(0, -1);
  return `<pre><code>${escape(code.join('\n'))}</code></pre>`;
}

/** Empty lines between items don't end a list. @param {string[]} lines @param {Notes} notes */
function takeList(lines, { links }) {
  const kind = BULLET.test(lines[0]) ? BULLET : /^\d+\.\s+/;
  const first = parseInt(lines[0], 10);
  const items = [];
  while (lines.length) {
    const next = lines.find(line => line);
    if (!lines[0] && !(next && kind.test(next))) break;
    const line = lines.shift();
    if (!line) continue;
    if (kind.test(line)) items.push(line.replace(kind, ''));
    else if (ITEM.test(line.trimStart()) || FENCE.test(line.trimStart()))
      refuse(`A list can't have another list or code in it: ${line.trim()}`);
    else items[items.length - 1] += '\n' + line.trim();
  }
  const html = items.map(item => `<li>${inline(item, links)}</li>`).join('');
  return kind === BULLET ? `<ul>${html}</ul>` : `<ol${first === 1 ? '' : ` start="${first}"`}>${html}</ol>`;
}

/** @param {string[]} lines @param {Notes} notes */
function takeQuote(lines, notes) {
  const end = lines.findIndex(line => !QUOTE.test(line));
  const quoted = lines.splice(0, end < 0 ? lines.length : end).map(line => line.replace(QUOTE, ''));
  return `<blockquote>${blocks(quoted, notes)}</blockquote>`;
}

/** @param {string[]} lines @param {Notes} notes */
function takeParagraph(lines, { links }) {
  if (FENCE.test(lines[0].trimStart())) refuse('The ``` round a block of code go at the start of the line');
  const end = lines.findIndex((line, i) => i && (!line || STARTS_ANEW.some(looks => looks.test(line))));
  return `<p>${inline(lines.splice(0, end < 0 ? lines.length : end).join('\n'), links)}</p>`;
}

/** @param {string[]} lines @param {Notes} notes @returns {string} */
function blocks(lines, notes) {
  const html = [];
  while (lines.length) {
    const [line] = lines;
    if (!line) lines.shift();
    else if (/^\|/.test(line)) refuse("Posts can't have tables yet");
    else if (FENCE.test(line)) html.push(takeCode(lines));
    else if (RULE.test(line)) html.push('<hr>') && lines.shift();
    else if (HEADING.test(line)) html.push(heading(lines.shift(), notes));
    else if (FIGURE.test(line)) html.push(figure(...pictureIn(lines.shift()), notes));
    else if (ITEM.test(line)) html.push(takeList(lines, notes));
    else if (QUOTE.test(line)) html.push(takeQuote(lines, notes));
    else html.push(takeParagraph(lines, notes));
  }
  return html.join('\n');
}
/** @returns {[string, string]} */
const pictureIn = line => /** @type {[string, string]} */ (line.match(FIGURE).slice(1, 3));

/** `files`: the pictures and videos it shows, `links`: where it links to. @param {string} markdown @param {Notes['sizeOf']} sizeOf */
export function render(markdown, sizeOf) {
  /** @type {Notes} */
  const notes = { headings: [], files: [], links: [], sizeOf };
  const lines = markdown.split(/\r?\n/).map(line => line.trimEnd());
  return { html: blocks(lines, notes), headings: notes.headings, files: notes.files, links: notes.links };
}
