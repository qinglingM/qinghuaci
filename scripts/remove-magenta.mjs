import fs from 'node:fs'
import { PNG } from 'pngjs'

const input = process.argv[2]
const output = process.argv[3]
if (!input || !output) throw new Error('usage: node scripts/remove-magenta.mjs input.png output.png')

const png = PNG.sync.read(fs.readFileSync(input))
const { width, height, data } = png
const seen = new Uint8Array(width * height)
const queue = []
const isBackground = (x, y) => {
  const i = (y * width + x) * 4
  const r = data[i]
  const g = data[i + 1]
  const b = data[i + 2]
  return r > g * 1.32 && b > g * 1.18 && r + b > 54
}
const push = (x, y) => {
  if (x < 0 || y < 0 || x >= width || y >= height) return
  const p = y * width + x
  if (seen[p] || !isBackground(x, y)) return
  seen[p] = 1
  queue.push(p)
}

for (let x = 0; x < width; x += 1) { push(x, 0); push(x, height - 1) }
for (let y = 0; y < height; y += 1) { push(0, y); push(width - 1, y) }
for (let q = 0; q < queue.length; q += 1) {
  const p = queue[q]
  const x = p % width
  const y = Math.floor(p / width)
  push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1)
}
for (let p = 0; p < seen.length; p += 1) {
  if (seen[p]) data[p * 4 + 3] = 0
}
fs.writeFileSync(output, PNG.sync.write(png))
