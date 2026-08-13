import fs from 'node:fs'
import { PNG } from 'pngjs'

const source = PNG.sync.read(fs.readFileSync(new URL('../assets/meiping.png', import.meta.url)))
const crop = { x: 65, y: 275, width: 189, height: 211 }
const output = new PNG({ width: crop.width, height: crop.height })

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const smoothstep = (min, max, value) => {
  const t = clamp((value - min) / (max - min), 0, 1)
  return t * t * (3 - 2 * t)
}

for (let y = 0; y < crop.height; y += 1) {
  for (let x = 0; x < crop.width; x += 1) {
    const si = ((crop.y + y) * source.width + crop.x + x) * 4
    const di = (y * crop.width + x) * 4
    const r = source.data[si]
    const g = source.data[si + 1]
    const b = source.data[si + 2]
    const sourceAlpha = source.data[si + 3] / 255
    const luminance = r * .2126 + g * .7152 + b * .0722
    const cobalt = b - (r + g) * .5
    // Manual cobalt-ink separation: pale porcelain/fog disappears, while the
    // dark native pine/rock brushwork remains. No pixels are synthesized.
    const ink = smoothstep(168, 82, luminance) * smoothstep(3, 14, cobalt)
    const edgeFeather = Math.min(
      smoothstep(0, 7, x),
      smoothstep(0, 7, crop.width - 1 - x),
      smoothstep(0, 7, y),
      smoothstep(0, 7, crop.height - 1 - y)
    )
    const alpha = clamp(ink * edgeFeather * sourceAlpha, 0, 1)

    // Preserve the source pixel exactly; only the deterministic alpha mask changes.
    output.data[di] = r
    output.data[di + 1] = g
    output.data[di + 2] = b
    output.data[di + 3] = Math.round(alpha * 255)
  }
}

fs.writeFileSync(new URL('../assets/pine_foreground.png', import.meta.url), PNG.sync.write(output))
