// How large a picture or video is, read from the start of its file.

const png = b => ({ width: b.readUInt32BE(16), height: b.readUInt32BE(20) });

function webp(b) {
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8L')
    return { width: 1 + (b.readUInt32LE(21) & 0x3fff), height: 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff) };
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

/** Each track says how large it is at the end of its `tkhd` box. Sound says 0. */
function mp4(b) {
  for (let at = b.indexOf('tkhd'); at > 0; at = b.indexOf('tkhd', at + 4)) {
    const end = at - 4 + b.readUInt32BE(at - 4);
    const [width, height] = [b.readUInt16BE(end - 8), b.readUInt16BE(end - 4)];
    if (width) return { width, height };
  }
  return null;
}

const KINDS = {
  png: { starts: [1, 'PNG'], read: png },
  webp: { starts: [8, 'WEBP'], read: webp },
  mp4: { starts: [4, 'ftyp'], read: mp4 },
};

/** @param {string} name @param {Buffer} bytes @returns {{width: number, height: number}} */
export function sizeIn(name, bytes) {
  const kind = KINDS[name.split('.').pop()];
  if (!kind) throw new Error(`${name} has to be a .webp, a .png or an .mp4`);
  const [at, word] = kind.starts;
  const size = bytes.toString('latin1', at, at + word.length) === word ? kind.read(bytes) : null;
  if (!size?.width || !size.height) throw new Error(`${name} isn't really what its name says`);
  return size;
}
