/**
 * Generates a 256x256 PNG-in-ICO Windows icon (build/icon.ico) depicting
 * VEILLE's smoky amber Edison bulb + dark crimson horror glow.
 * Zero external native dependencies — pure Node zlib PNG + ICO encoder.
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const SIZE = 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4);

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const nx = (x / SIZE) * 2 - 1;
    const ny = (y / SIZE) * 2 - 1;
    const r = Math.hypot(nx, ny);

    // Deep pitch-black horror base with subtle arterial crimson edge glow
    let cr = 6;
    let cg = 4;
    let cb = 4;

    // Warm Edison amber radial halo centered slightly low
    const bx = nx;
    const by = ny - 0.1;
    const br = Math.hypot(bx * 1.12, by * 0.92);

    const halo = Math.exp(-br * br * 3.2);
    cr += halo * 165;
    cg += halo * 62;
    cb += halo * 10;

    // Pear-shaped Edison bulb silhouette
    const inBulb =
      (by > -0.35 && by < 0.62 && br < 0.56) ||
      (by >= -0.62 && by <= -0.3 && Math.abs(bx) < 0.23 + (by + 0.62) * 0.55);

    if (inBulb) {
      const core = Math.exp(-Math.hypot(bx * 1.4, (by - 0.08) * 1.1) * 3.8);
      cr = Math.min(255, cr + 88 + core * 165);
      cg = Math.min(255, cg + 38 + core * 185);
      cb = Math.min(255, cb + 8 + core * 115);

      // Glowing tungsten filament swirl lines inside bulb
      const wave = Math.abs(Math.sin(by * 18 + Math.sin(bx * 14) * 1.2));
      if (Math.abs(bx) < 0.24 && by > -0.22 && by < 0.36 && wave < 0.16) {
        cr = 255;
        cg = 236;
        cb = 175;
      }
    }

    // Dark brass socket cap at top of bulb
    if (by >= -0.82 && by <= -0.56 && Math.abs(bx) < 0.22) {
      cr = 26;
      cg = 21;
      cb = 17;
    }

    // Subtle dark crimson blood splatter drops near lower corners
    const b1 = Math.hypot(nx + 0.62, ny - 0.68);
    const b2 = Math.hypot(nx - 0.68, ny - 0.56);
    if (b1 < 0.16 || b2 < 0.12) {
      cr = 104;
      cg = 8;
      cb = 8;
    }

    // Rounded icon mask alpha
    const corner = Math.max(Math.abs(nx), Math.abs(ny));
    let alpha = 255;
    if (corner > 0.92 && r > 1.22) alpha = 0;

    const idx = (y * SIZE + x) * 4;
    pixels[idx] = Math.max(0, Math.min(255, Math.round(cr)));
    pixels[idx + 1] = Math.max(0, Math.min(255, Math.round(cg)));
    pixels[idx + 2] = Math.max(0, Math.min(255, Math.round(cb)));
    pixels[idx + 3] = alpha;
  }
}

// CRC32 for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

// Build raw scanlines (filter byte 0 per row)
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
]);

// Wrap PNG cleanly inside standard ICO container (256x256 Vista+/Win10/Win11 icon)
const icoHeader = Buffer.alloc(6 + 16);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // type = ICO
icoHeader.writeUInt16LE(1, 4); // count = 1
icoHeader[6] = 0;              // width 0 = 256px
icoHeader[7] = 0;              // height 0 = 256px
icoHeader[8] = 0;              // color count
icoHeader[9] = 0;              // reserved
icoHeader.writeUInt16LE(1, 10); // planes
icoHeader.writeUInt16LE(32, 12); // bpp
icoHeader.writeUInt32LE(png.length, 14);
icoHeader.writeUInt32LE(22, 18); // offset to PNG payload

const outDir = path.resolve(process.cwd(), 'build');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon.png'), png);
fs.writeFileSync(path.join(outDir, 'icon.ico'), Buffer.concat([icoHeader, png]));
console.log(`Generated build/icon.ico (${(png.length + 22)} bytes)`);
