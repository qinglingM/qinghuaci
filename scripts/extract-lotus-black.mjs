import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const root = new URL('../', import.meta.url)
const sourcePath = new URL('assets/lotus_black/vase.png', root)
const source = PNG.sync.read(fs.readFileSync(sourcePath))

const layers = [
  ['upper-blossoms', [0.28, 0.20, 0.72, 0.53]],
  ['left-leaf', [0.17, 0.39, 0.53, 0.69]],
  ['center-lotus-leaf', [0.43, 0.47, 0.83, 0.70]],
  ['lower-lotus', [0.43, 0.61, 0.82, 0.88]],
  ['right-lotus', [0.55, 0.58, 0.91, 0.81]],
  ['lower-left-blossoms', [0.18, 0.52, 0.53, 0.86]]
]

const outputDir = new URL('assets/lotus_black/pattern_layers/', root)
fs.mkdirSync(outputDir, { recursive: true })

for (const [name, [x0, y0, x1, y1]] of layers) {
  const out = new PNG({ width: source.width, height: source.height })
  const left = Math.round(source.width * x0)
  const top = Math.round(source.height * y0)
  const right = Math.round(source.width * x1)
  const bottom = Math.round(source.height * y1)

  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const i = (y * source.width + x) * 4
      const r = source.data[i]
      const g = source.data[i + 1]
      const b = source.data[i + 2]
      const a = source.data[i + 3]
      const brightness = Math.max(r, g, b)
      const colorRange = Math.max(r, g, b) - Math.min(r, g, b)
      const floral = brightness > 76 && (colorRange > 22 || brightness > 168)
      if (!floral || a < 16) continue
      const feather = Math.min((x - left) / 24, (right - x) / 24, (y - top) / 24, (bottom - y) / 24, 1)
      out.data[i] = r
      out.data[i + 1] = g
      out.data[i + 2] = b
      out.data[i + 3] = Math.round(a * Math.max(0, feather))
    }
  }

  fs.writeFileSync(path.join(outputDir.pathname, `${name}.png`), PNG.sync.write(out))
}
