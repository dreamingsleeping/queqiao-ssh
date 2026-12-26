import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const width = 256
const height = 256
const raw = Buffer.alloc((width * 4 + 1) * height)
const radius = 48

function insideRounded(x, y) {
  const cx = x < radius ? radius : x >= width - radius ? width - radius - 1 : x
  const cy = y < radius ? radius : y >= height - radius ? height - radius - 1 : y
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

for (let y = 0; y < height; y++) {
  const row = y * (width * 4 + 1)
  for (let x = 0; x < width; x++) {
    const offset = row + 1 + x * 4
    if (!insideRounded(x, y)) continue
    const mix = (x + y) / 510
    raw[offset] = Math.round(13 + 12 * mix)
    raw[offset + 1] = Math.round(32 + 82 * mix)
    raw[offset + 2] = Math.round(48 + 74 * mix)
    raw[offset + 3] = 255
    const left = x >= 59 && x <= 83 && y >= 57 && y <= 199
    const right = x >= 172 && x <= 196 && y >= 57 && y <= 199
    const diagonal = y >= 57 && y <= 199 && Math.abs(x - (64 + (y - 57) * 0.87)) <= 13
    const star = Math.abs(x - 189) + Math.abs(y - 55) < 22 || (Math.abs(x - 189) < 7 && Math.abs(y - 55) < 31)
    if (left || right || diagonal || star) {
      raw[offset] = 73; raw[offset + 1] = 224; raw[offset + 2] = 190; raw[offset + 3] = 255
    }
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buffer) { let c = 0xffffffff; for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(type, data) {
  const name = Buffer.from(type)
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0); name.copy(out, 4); data.copy(out, 8); out.writeUInt32BE(crc32(Buffer.concat([name, data])), 8 + data.length)
  return out
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6
const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
const icoHeader = Buffer.alloc(22)
icoHeader.writeUInt16LE(1, 2); icoHeader.writeUInt16LE(1, 4); icoHeader.writeUInt16LE(1, 10); icoHeader.writeUInt16LE(32, 12); icoHeader.writeUInt32LE(png.length, 14); icoHeader.writeUInt32LE(22, 18)
mkdirSync('build', { recursive: true })
writeFileSync('build/icon.png', png)
writeFileSync('build/icon.ico', Buffer.concat([icoHeader, png]))
