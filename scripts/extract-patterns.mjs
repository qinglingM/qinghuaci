import fs from 'node:fs'
import { PNG } from 'pngjs'

const root = new URL('../', import.meta.url)
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const smoothstep = (min, max, value) => {
  const t = clamp((value - min) / (max - min), 0, 1)
  return t * t * (3 - 2 * t)
}

function isolate(inputName, outputName, { dark = 214, deep = 96, cobaltMin = 0, cobaltMax = 12 } = {}) {
  const source = PNG.sync.read(fs.readFileSync(new URL(`assets/pattern_sources/${inputName}`, root)))
  const output = new PNG({ width: source.width, height: source.height })
  const featherX = Math.min(34, source.width * .24)
  const featherY = Math.min(34, source.height * .20)
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const i = (y * source.width + x) * 4
      const r = source.data[i]
      const g = source.data[i + 1]
      const b = source.data[i + 2]
      const luminance = r * .2126 + g * .7152 + b * .0722
      const cobalt = b - (r + g) * .5
      const ink = smoothstep(dark, deep, luminance) * smoothstep(cobaltMin, cobaltMax, cobalt)
      const feather = Math.min(
        smoothstep(0, featherX, x), smoothstep(0, featherX, source.width - 1 - x),
        smoothstep(0, featherY, y), smoothstep(0, featherY, source.height - 1 - y)
      )
      output.data[i] = r
      output.data[i + 1] = g
      output.data[i + 2] = b
      output.data[i + 3] = Math.round(clamp(ink * feather * source.data[i + 3], 0, 255))
    }
  }
  fs.writeFileSync(new URL(`assets/${outputName}`, root), PNG.sync.write(output))
}

function extractWater() {
  const source = PNG.sync.read(fs.readFileSync(new URL('assets/meiping.png', root)))
  const crop = { x: 55, y: 348, width: 210, height: 102 }
  const output = new PNG({ width: crop.width, height: crop.height })
  for (let y = 0; y < crop.height; y += 1) {
    for (let x = 0; x < crop.width; x += 1) {
      const si = ((crop.y + y) * source.width + crop.x + x) * 4
      const di = (y * crop.width + x) * 4
      const r = source.data[si]
      const g = source.data[si + 1]
      const b = source.data[si + 2]
      const luminance = r * .2126 + g * .7152 + b * .0722
      const cobalt = b - (r + g) * .5
      const ink = smoothstep(198, 92, luminance) * smoothstep(3, 16, cobalt)
      const edge = Math.min(
        smoothstep(0, 34, x), smoothstep(0, 34, crop.width - 1 - x),
        smoothstep(0, 25, y), smoothstep(0, 25, crop.height - 1 - y)
      )
      output.data[di] = r
      output.data[di + 1] = g
      output.data[di + 2] = b
      output.data[di + 3] = Math.round(clamp(ink * edge * source.data[si + 3], 0, 255))
    }
  }
  fs.writeFileSync(new URL('assets/water_midground.png', root), PNG.sync.write(output))
}

isolate('mountain_left.png', 'mountain_left.png', { dark: 202, deep: 96, cobaltMin: 4, cobaltMax: 17 })
isolate('mountain_center.png', 'mountain_center.png', { dark: 214, deep: 106, cobaltMin: 3, cobaltMax: 15 })
isolate('mountain_right.png', 'mountain_right.png', { dark: 202, deep: 94, cobaltMin: 4, cobaltMax: 17 })
isolate('pine_foreground.png', 'pine_foreground.png', { dark: 158, deep: 64, cobaltMin: 7, cobaltMax: 21 })
isolate('shore_foreground.png', 'shore_foreground.png', { dark: 180, deep: 72, cobaltMin: 6, cobaltMax: 19 })
extractWater()
