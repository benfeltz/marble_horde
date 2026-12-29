// Turns a post's Markdown into HTML. Only what posts need: headings, paragraphs, lists, quotes, code, links, pictures and videos. HTML in a post is shown as text, never run.

export const escape = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** What a heading is called in an address: "Day one!" is day-one. */
export const slugOf = text => text.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); // prettier-ignore

const isSafe = address => /^(https?:|mailto:|[#/]|[\w.-]+(\/|$|#))/.test(address) && !/^(javascript|data|vbscript):/i.test(address); // prettier-ignore

function linkTo(text, address) {
  if (!isSafe(address)) throw new Error(`This link can't be used: ${address}`);
  return `<a href="${address}">${text}</a>`;
}

/** Bold, italics, code and links within a line. */
export function inline(text) {
  const kept = []; // code is put aside, so stars in it stay stars. \uE000 is a letter that means nothing, so no text has it
  const keep = html => `\uE000${kept.push(html) - 1}\uE000`;
  return escape(text)
    .replace(/`([^`]+)`/g, (_, code) => keep(`<code>${code}</code>`))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, words, address) => keep(linkTo(inlineMarks(words), address)))
    .replace(/^.*$/s, inlineMarks)
    .replace(/\uE000(\d+)\uE000/g, (_, i) => kept[i].replace(/\uE000(\d+)\uE000/g, (__, j) => kept[j])); // code inside a link
}
const inlineMarks = text =>
  text.replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>').replace(/(^|[^\w*])[*_](\S(?:.*?\S)?)[*_](?![\w*])/gs, '$1<em>$2</em>'); // prettier-ignore

/** A picture or video on a line of its own. The words in the brackets describe it for people who can't see it. */
function figure(words, file) {
  if (!words.trim()) throw new Error(`${file} needs a description: ![what you see](${file})`);
  const [about, src] = [escape(words), escape(file)];
  return /\.(mp4|webm)$/i.test(file)
    ? `<figure><video src="${src}" aria-label="${about}" controls loop muted playsinline preload="metadata"></video></figure>`
    : `<figure><img src="${src}" alt="${about}" loading="lazy"></figure>`;
}

const items = (lines, mark) =>
  lines
    .join('\n')
    .split(new RegExp(`^${mark}\\s+`, 'm'))
    .slice(1)
    .map(item => `<li>${inline(item.trim())}</li>`)
    .join('');

/** Every kind of block: how its first line looks, and what it becomes. The first that fits wins. */
const BLOCKS = [
  [/^#\s/, () => { throw new Error('The title goes at the top, between the --- lines. Headings in the text start with ##'); }], // prettier-ignore
  [/^#{2,3}\s/, ([line], headings) => {
    const [, marks, words] = line.match(/^(#+)\s+(.*)$/);
    const level = marks.length;
    let id = slugOf(words);
    for (let n = 2; headings.some(h => h.id === id); n++) id = `${slugOf(words)}-${n}`;
    headings.push({ id, level, html: inline(words) });
    return `<h${level} id="${id}">${inline(words)}</h${level}>`;
  }],
  [/^!\[[^\]]*\]\([^)\s]+\)$/, ([line]) => figure(...line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/).slice(1))],
  [/^(-{3,}|\*{3,})$/, () => '<hr>'],
  [/^[-*]\s/, lines => `<ul>${items(lines, '[-*]')}</ul>`],
  [/^\d+\.\s/, lines => `<ol>${items(lines, '\\d+\\.')}</ol>`],
  [/^>/, lines => `<blockquote><p>${inline(lines.map(line => line.replace(/^>\s?/, '')).join('\n'))}</p></blockquote>`],
  [/^\|/, () => { throw new Error("Posts can't have tables yet"); }], // prettier-ignore
  [/^/, lines => `<p>${inline(lines.join('\n'))}</p>`],
]; // prettier-ignore

/** @returns {{html: string, headings: {id: string, level: number, html: string}[], files: string[]}} `files`: the post's own pictures and videos */
export function render(markdown) {
  const headings = [];
  const files = [];
  const html = [];
  // code first: it may hold empty lines, and nothing in it means anything
  for (const [i, part] of markdown
    .replace(/\r/g, '')
    .split(/^```.*$/m)
    .entries()) {
    if (i % 2) {
      html.push(`<pre><code>${escape(part.replace(/^\n|\n$/g, ''))}</code></pre>`);
      continue;
    }
    for (const block of part.replace(/^(#{1,3}\s.*|!\[.*\)|-{3,})$/gm, '\n$1\n').split(/\n\s*\n/)) {
      const lines = block.trim().split('\n');
      if (!lines[0]) continue;
      const [, become] = BLOCKS.find(([looks]) => looks.test(lines[0]));
      html.push(become(lines, headings));
      for (const [, file] of block.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) files.push(file);
    }
  }
  return { html: html.join('\n'), headings, files };
}
