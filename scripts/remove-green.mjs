import fs from 'node:fs'
import { PNG } from 'pngjs'

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Usage: node scripts/remove-green.mjs input.png output.png')

const png = PNG.sync.read(fs.readFileSync(input))
let opaque = 0

for (let i = 0; i < png.data.length; i += 4) {
  const r = png.data[i]
  const g = png.data[i + 1]
  const b = png.data[i + 2]
  const greenDominance = g - Math.max(r, b)
  const chromaDistance = Math.hypot(r, 255 - g, b)
  const edge = Math.max(0, Math.min(1, (chromaDistance - 34) / 105))
  const alpha = greenDominance > 20 ? Math.round(255 * edge * edge * (3 - 2 * edge)) : 255

  if (alpha < 255) {
    const spill = Math.max(0, g - Math.max(r, b)) * (1 - alpha / 255)
    png.data[i + 1] = Math.max(0, Math.round(g - spill))
  }
  png.data[i + 3] = alpha
  if (alpha > 20) opaque++
}

fs.writeFileSync(output, PNG.sync.write(png))
console.log(JSON.stringify({ width: png.width, height: png.height, subjectCoverage: opaque / (png.width * png.height) }))
