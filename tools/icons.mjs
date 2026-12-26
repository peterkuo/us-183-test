// Original minimalist calendar-clock emblem for IRS 183-Day & Visa Clock.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2;
  const cy = n * 0.52;
  const rOuter = n * 0.30;
  const stroke = n * 0.055;
  const ringLeft = n * 0.36;
  const ringRight = n * 0.64;
  const ringTop = n * 0.16;
  const ringBot = n * 0.27;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      // Outer rounded dial / calendar ring + clock hands (183-day progress arc)
      const dCircle = Math.abs(Math.hypot(px - cx, py - cy) - rOuter);
      const angle = Math.atan2(py - cy, px - cx);
      // 270-degree arc from top (-PI/2) clockwise
      const inArc = !(angle > Math.PI * 0.55 && angle < Math.PI * 0.95);
      const arcHit = inArc && dCircle < stroke * 0.5;

      // Top calendar binding ticks
      const tick1 = distToSegment(px, py, ringLeft, ringTop, ringLeft, ringBot) < stroke * 0.48;
      const tick2 = distToSegment(px, py, ringRight, ringTop, ringRight, ringBot) < stroke * 0.48;

      // Clock hands pointing 12 o'clock and ~4 o'clock
      const hand1 = distToSegment(px, py, cx, cy, cx, cy - rOuter * 0.52) < stroke * 0.44;
      const hand2 = distToSegment(px, py, cx, cy, cx + rOuter * 0.42, cy + rOuter * 0.22) < stroke * 0.44;
      const centerDot = Math.hypot(px - cx, py - cy) < stroke * 0.65;

      const ink = arcHit || tick1 || tick2 || hand1 || hand2 || centerDot;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x345747, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
