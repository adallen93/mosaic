// Draws the PNG app icons from the same tiles as public/favicon.svg. Run: node scripts/make-icons.mjs
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const BG = [0x1c, 0x19, 0x17]
const TILES = [
  [7, 7, 11, 8, 2, [0x3b, 0x82, 0xf6]],
  [19, 7, 6, 8, 2, [0xf5, 0x9e, 0x0b]],
  [7, 16, 6, 9, 2, [0x10, 0xb9, 0x81]],
  [14, 16, 11, 4, 1.5, [0xec, 0x48, 0x99]],
  [14, 21, 11, 4, 1.5, [0x8b, 0x5c, 0xf6]],
]

function colorAt(x, y) {
  for (const [tx, ty, w, h, r, color] of TILES) {
    if (x < tx || y < ty || x > tx + w || y > ty + h) continue
    const dx = Math.max(tx + r - x, 0, x - (tx + w - r))
    const dy = Math.max(ty + r - y, 0, y - (ty + h - r))
    if (dx * dx + dy * dy <= r * r) return color
  }
  return BG
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

function png(size) {
  const S = 4 // samples per side, for smooth edges
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0]
      for (let i = 0; i < S * S; i++) {
        const c = colorAt(((x + ((i % S) + 0.5) / S) * 32) / size, ((y + (Math.floor(i / S) + 0.5) / S) * 32) / size)
        for (let k = 0; k < 3; k++) sum[k] += c[k]
      }
      for (let k = 0; k < 3; k++) raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(sum[k] / (S * S))
    }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  writeFileSync(new URL(`../public/${name}.png`, import.meta.url), png(size))
}
