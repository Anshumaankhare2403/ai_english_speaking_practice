import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const assetsDir = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

// Generate deterministic stipple dots for the SVG brand icon
let seed = 42197;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

const stippleSvgCircles = [];
for (let i = 0; i < 480; i += 1) {
  const angle = rand() * Math.PI;
  const dist = 68 * (0.45 + 0.54 * Math.pow(rand(), 0.45));
  const x = 128 + Math.cos(angle) * dist;
  const y = 148 - Math.sin(angle) * dist;
  const nx = (x - 60) / 136;
  const ny = (148 - y) / 68;
  if (nx * 0.6 + ny * 0.55 > 0.4 || dist > 56) {
    stippleSvgCircles.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.9 + rand() * 1.6).toFixed(1)}" fill="white" fill-opacity="${(0.55 + rand() * 0.45).toFixed(2)}"/>`
    );
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <defs>
    <clipPath id="dome">
      <path d="M56 148 A72 72 0 0 1 200 148 Z"/>
    </clipPath>
    <mask id="stipple">
      <rect width="256" height="256" fill="black"/>
      <path d="M56 148 C62 104 92 84 124 84 C148 84 162 110 174 148 Z" fill="white"/>
      ${stippleSvgCircles.join('\n      ')}
    </mask>
  </defs>
  <rect x="10" y="10" width="236" height="236" rx="52" fill="#F2F0EC" stroke="#D8D4CC" stroke-width="4"/>
  <rect x="52" y="72" width="152" height="80" fill="#191918" clip-path="url(#dome)" mask="url(#stipple)"/>
  <text x="128" y="184" text-anchor="middle" font-family="Arial Black, Segoe UI, sans-serif" font-weight="900" font-size="25" letter-spacing="4" fill="#191918">SPEAKMATE</text>
  <text x="128" y="206" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="11" letter-spacing="5" fill="#57534E">ENGLISH™</text>
</svg>
`;
fs.writeFileSync(path.join(assetsDir, 'icon.svg'), svg, 'utf8');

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
  const baseLineY = size * 0.62;
  const domeR = size * 0.30;

  let pSeed = 918273;
  const hashNoise = (x, y) => {
    const h = Math.sin(x * 12.9898 + y * 78.233 + pSeed) * 43758.5453;
    return h - Math.floor(h);
  };

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;

      const margin = size * 0.04;
      const radius = size * 0.20;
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

      // Warm Alabaster paper background (#F2F0EC)
      let r = 242;
      let g = 240;
      let b = 236;
      let a = 255;

      if (distCorner > radius - 1.2) {
        a = Math.round(Math.max(0, Math.min(1, radius + 1.2 - distCorner)) * 255);
      }

      // Subtle border
      if (distCorner > radius - 4 && distCorner <= radius - 1) {
        r = 216;
        g = 212;
        b = 204;
      }

      // Rising half-dome centered at (cx, baseLineY) with organic stippled upper-right fade
      const rx = x - cx;
      const ry = baseLineY - y;
      const d = Math.hypot(rx, ry);
      if (ry >= 0 && d <= domeR) {
        const nx = (rx + domeR) / (domeR * 2); // 0 left .. 1 right
        const ny = ry / domeR; // 0 bottom .. 1 top
        const rimRatio = d / domeR;
        const density = 1.95 - (nx * 1.08 + ny * 0.96) - Math.max(0, rimRatio - 0.68) * 1.5;
        const n = hashNoise(x, y);
        if (n < density) {
          r = 25;
          g = 25;
          b = 24;
        }
      }

      // Clean geometric underline / bar representing the wordmark anchor
      if (
        y >= size * 0.70 &&
        y <= size * 0.765 &&
        Math.abs(x - cx) <= size * 0.29
      ) {
        r = 25;
        g = 25;
        b = 24;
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
  ihdr[8] = 8;
  ihdr[9] = 6;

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

const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(1, 4);

const entry = Buffer.alloc(16);
entry[0] = 0;
entry[1] = 0;
entry[2] = 0;
entry[3] = 0;
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(png256.length, 8);
entry.writeUInt32LE(22, 12);

fs.writeFileSync(path.join(assetsDir, 'icon.ico'), Buffer.concat([icoHeader, entry, png256]));
console.log('Generated editorial stippled dome assets/icon.svg, icon.png, and icon.ico');
