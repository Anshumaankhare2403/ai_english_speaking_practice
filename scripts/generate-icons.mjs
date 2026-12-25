import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const assetsDir = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

// 1. Clean SVG icon representing SpeakMate AI (microphone waveform + warm sapphire/emerald glow)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#34d399"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="240" height="240" rx="56" fill="url(#bg)" stroke="#334155" stroke-width="4"/>
  <circle cx="128" cy="128" r="76" fill="none" stroke="url(#accent)" stroke-width="5" stroke-opacity="0.28"/>
  <rect x="108" y="64" width="40" height="72" rx="20" fill="url(#accent)"/>
  <path d="M84 118a44 44 0 0 0 88 0" fill="none" stroke="url(#accent)" stroke-width="11" stroke-linecap="round"/>
  <line x1="128" y1="162" x2="128" y2="190" stroke="url(#accent)" stroke-width="11" stroke-linecap="round"/>
  <line x1="102" y1="190" x2="154" y2="190" stroke="url(#accent)" stroke-width="11" stroke-linecap="round"/>
  <line x1="60" y1="108" x2="60" y2="144" stroke="#38bdf8" stroke-width="8" stroke-linecap="round" stroke-opacity="0.8"/>
  <line x1="196" y1="108" x2="196" y2="144" stroke="#34d399" stroke-width="8" stroke-linecap="round" stroke-opacity="0.8"/>
</svg>
`;
fs.writeFileSync(path.join(assetsDir, 'icon.svg'), svg, 'utf8');

// 2. Render clean anti-aliased 256x256 RGBA PNG directly in Node (no extra native deps)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function renderIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const px = rowStart + 1 + x * 4;

      // Rounded rect mask
      const margin = size * 0.04;
      const radius = size * 0.22;
      const dx = Math.max(margin + radius - x, 0, x - (size - margin - radius));
      const dy = Math.max(margin + radius - y, 0, y - (size - margin - radius));
      const distCorner = Math.hypot(dx, dy);
      if (distCorner > radius + 1) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Base gradient (#0f172a -> #1e293b)
      const t = (nx + ny) * 0.5;
      let r = Math.round(15 + t * 15);
      let g = Math.round(23 + t * 18);
      let b = Math.round(42 + t * 17);
      let a = 255;
      if (distCorner > radius - 1) {
        a = Math.round(Math.max(0, Math.min(1, radius + 1 - distCorner)) * 255);
      }

      // Outer subtle glow ring
      const distCenter = Math.hypot(x - cx, y - cy);
      if (Math.abs(distCenter - size * 0.31) < size * 0.012) {
        r = 56;
        g = 189;
        b = 248;
      }

      // Microphone capsule (center pill)
      const capsuleW = size * 0.085;
      const capsuleTop = size * 0.26;
      const capsuleBot = size * 0.53;
      const inCapsule =
        (Math.abs(x - cx) <= capsuleW && y >= capsuleTop + capsuleW && y <= capsuleBot - capsuleW) ||
        Math.hypot(x - cx, y - (capsuleTop + capsuleW)) <= capsuleW ||
        Math.hypot(x - cx, y - (capsuleBot - capsuleW)) <= capsuleW;

      // U-arc cradle
      const arcDist = Math.hypot(x - cx, y - size * 0.47);
      const inArc =
        y >= size * 0.47 &&
        Math.abs(arcDist - size * 0.175) <= size * 0.022;

      // Stand stem & base
      const inStem =
        Math.abs(x - cx) <= size * 0.022 && y >= size * 0.645 && y <= size * 0.75;
      const inBase =
        Math.abs(y - size * 0.75) <= size * 0.022 && Math.abs(x - cx) <= size * 0.105;

      // Side waveform bars
      const inLeftBar =
        Math.abs(x - size * 0.23) <= size * 0.018 && y >= size * 0.42 && y <= size * 0.56;
      const inRightBar =
        Math.abs(x - size * 0.77) <= size * 0.018 && y >= size * 0.42 && y <= size * 0.56;

      if (inCapsule || inArc || inStem || inBase || inLeftBar || inRightBar) {
        // Sky -> Emerald accent gradient
        r = Math.round(56 + nx * (52 - 56));
        g = Math.round(189 + ny * (211 - 189));
        b = Math.round(248 + nx * (153 - 248));
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const png256 = renderIconPng(256);
fs.writeFileSync(path.join(assetsDir, 'icon.png'), png256);

// 3. Wrap PNG inside Windows .ico container (Vista+ supports PNG-compressed 256x256 icon entries)
const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // type = icon
icoHeader.writeUInt16LE(1, 4); // count = 1

const entry = Buffer.alloc(16);
entry[0] = 0; // 256px width (0 means 256 in ICO)
entry[1] = 0; // 256px height
entry[2] = 0; // color palette
entry[3] = 0; // reserved
entry.writeUInt16LE(1, 4); // color planes
entry.writeUInt16LE(32, 6); // bpp
entry.writeUInt32LE(png256.length, 8);
entry.writeUInt32LE(6 + 16, 12); // image offset

fs.writeFileSync(path.join(assetsDir, 'icon.ico'), Buffer.concat([icoHeader, entry, png256]));
console.log('Generated assets/icon.svg, assets/icon.png, and assets/icon.ico');
