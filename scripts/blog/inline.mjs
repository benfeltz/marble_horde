// Markdown within a line: bold, italics, code and links. HTML is shown as text, never run.

export const escape = text =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CODE_OR_ESCAPED = /`([^`]+)`|\\([\\`*_[\]#!.-])/g;
const LINK = /\[((?:[^[\]]|\[[^\]]*\])+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g; // brackets in the words and in the address, one deep
/** Another website, a mail address, a heading on this page, a page of this site, or another post. */
const GOOD_ADDRESS = /^(https?:\/\/|mailto:|#|\/(?!\/)|\.\.\/[\w-]+\/(#|$))/i;

const marks = text =>
  text
    .replace(/\*\*\*(?!\s)(.+?)(?<!\s)\*\*\*/gs, '<strong><em>$1</em></strong>')
    .replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*(?!\*)/gs, '<strong>$1</strong>')
    .replace(/(?<![\w*])\*(?![\s*])(.+?)(?<!\s)\*(?![\w*])/gs, '<em>$1</em>')
    .replace(/(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)/gs, '<em>$1</em>');

/** @param {string} text @param {string[]} [links] collects the addresses it links to */
export function inline(text, links = []) {
  const kept = []; // what is finished is put aside, so stars in it stay stars. \uE000 is a letter that means nothing, so no text has it
  const keep = html => `\uE000${kept.push(html) - 1}\uE000`;
  const bringBack = html => html.replace(/\uE000(\d+)\uE000/g, (_, i) => bringBack(kept[i]));
  const withoutCode = escape(text).replace(CODE_OR_ESCAPED, (_, code, letter) =>
    keep(code ? `<code>${code}</code>` : letter),
  );
  if (withoutCode.includes('!['))
    throw new Error(
      `A picture goes on a line of its own, ![what you see](file.webp), without spaces in the file's name: ${text}`,
    );
  const withoutLinks = withoutCode.replace(LINK, (_, words, address) => {
    if (!GOOD_ADDRESS.test(address))
      throw new Error(`This link can't be used: ${address} (start with https://, or ../ for another post)`);
    links.push(address);
    return keep(`<a href="${address}">${marks(words)}</a>`);
  });
  return bringBack(marks(withoutLinks));
}
