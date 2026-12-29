// Writes the version and build number on the opening page. The version lives in package.json; the build number is minutes since 2026, the same as on TestFlight.
import { readFileSync, writeFileSync } from 'node:fs';
/** `from`: the game's own folder. `where`: said after the version. `number`: a released web game has its own instead of a build number. */
export function stamp(file, { from = '.', where = '', number = '' } = {}) {
  const version = process.env.VERSION || JSON.parse(readFileSync(`${from}/package.json`, 'utf8')).version.replace(/\.0$/, '');
  const build = process.env.BUILD_NUMBER || Math.floor((Date.now() / 1000 - 1767225600) / 60);
  const html = readFileSync(file, 'utf8'), mark = '<small id="ver">dev</small>';
  if (!html.includes(mark)) throw new Error(`${file} has no place for the version: ${mark}`);
  const label = `v${version}${where} ${number || `(${build})`}`;
  writeFileSync(file, html.replace(mark, `<small id="ver">${label}</small>`));
  return label;
}
