import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const root = path.resolve('assets/pink_landscape')
const vase = PNG.sync.read(fs.readFileSync(path.join(root, 'vase.png')))
const world = PNG.sync.read(fs.readFileSync(path.join(root, 'garden-master.png')))
const W = 1280, H = 720

function blank() {
  const out = new PNG({ width: W, height: H })
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = 247; out.data[i + 1] = 244; out.data[i + 2] = 237; out.data[i + 3] = 255
  }
  return out
}

function blend(dst, src, cx, cy, scale = 1, opacity = 1, mask) {
  const width = Math.max(1, Math.round(src.width * scale))
  const height = Math.max(1, Math.round(src.height * scale))
  const left = Math.round(cx - width / 2), top = Math.round(cy - height / 2)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dx = left + x, dy = top + y
    if (dx < 0 || dy < 0 || dx >= dst.width || dy >= dst.height) continue
    const sx = Math.min(src.width - 1, Math.floor(x / scale)), sy = Math.min(src.height - 1, Math.floor(y / scale))
    const si = (sy * src.width + sx) * 4, di = (dy * dst.width + dx) * 4
    const maskAlpha = mask ? mask(dx, dy) : 1
    const a = (src.data[si + 3] ?? 255) / 255 * opacity * maskAlpha
    if (a <= 0) continue
    for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round(src.data[si + c] * a + dst.data[di + c] * (1 - a))
    dst.data[di + 3] = 255
  }
}

function cover(dst, src, zoom = 1, panX = 0, panY = 0, opacity = 1, mask) {
  const scale = Math.max(W / src.width, H / src.height) * zoom
  blend(dst, src, W / 2 + panX, H / 2 + panY, scale, opacity, mask)
}

function vaseMask(cx = W / 2, cy = H / 2 + 4, targetHeight = 500) {
  const scale = targetHeight / vase.height
  const left = cx - vase.width * scale / 2, top = cy - targetHeight / 2
  return (x, y) => {
    const sx = Math.floor((x - left) / scale), sy = Math.floor((y - top) / scale)
    if (sx < 0 || sy < 0 || sx >= vase.width || sy >= vase.height) return 0
    return vase.data[(sy * vase.width + sx) * 4 + 3] / 255
  }
}

function write(phase, index, out) {
  const dir = path.join(root, 'storyboard', `phase${phase}`)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `frame-${String(index).padStart(2, '0')}.png`), PNG.sync.write(out))
}

function fillMask(dst, mask, color, opacity) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = mask(x, y) * opacity
    if (a <= 0) continue
    const di = (y * W + x) * 4
    for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round(color[c] * a + dst.data[di + c] * (1 - a))
  }
}

function islandMask(stage) {
  const islands = [
    [405, 300, 118], [650, 235, 132], [850, 340, 125],
    [520, 475, 126], [735, 485, 142], [1010, 230, 92],
    [260, 455, 88], [1080, 510, 105], [630, 355, 180]
  ].slice(0, 2 + stage * 2)
  return (x, y) => {
    let alpha = 0
    for (const [cx, cy, radius] of islands) {
      const expanded = radius * (.66 + stage * .2)
      const distance = Math.hypot(x - cx, y - cy)
      alpha = Math.max(alpha, Math.max(0, Math.min(1, (expanded - distance) / 34)))
    }
    return alpha
  }
}

// Phase 5: each keyframe changes structure — isolated painted pieces connect,
// negative space closes, and only the fifth frame becomes the complete painting.
for (let i = 1; i <= 5; i++) {
  const out = blank(), t = (i - 1) / 4
  if (i < 5) cover(out, world, 1.14 - t * .13, (2 - i) * 28, (i - 2) * 10, .98, islandMask(i))
  else cover(out, world, 1, 0, 0, 1)
  if (i <= 2) blend(out, vase, W / 2, H / 2 + 8, (430 - i * 38) / vase.height, .2 - i * .045)
  write(5, i, out)
}

// Phase 6: five genuinely different camera positions inside the same world.
[
  [1.02, 0, 0],
  [1.18, -105, 6],
  [1.38, 150, 25],
  [1.24, 42, -22],
  [1.10, -125, -8]
].forEach(([zoom, x, y], i) => {
  const out = blank(); cover(out, world, zoom, x, y, 1); write(6, i + 1, out)
})

// Phase 7 follows the Meiping grammar: distant empty vessel, approach, landscape
// compression into the silhouette, ceramic materialization, isolated final object.
for (let i = 1; i <= 5; i++) {
  const out = blank(), t = (i - 1) / 4
  const height = [165, 215, 285, 335, 315][i - 1]
  const cx = [650, 648, 644, 670, 640][i - 1]
  const mask = vaseMask(cx, H / 2 + 12, height)
  if (i < 5) cover(out, world, .91 + t * .035, (i - 3) * -18, 4, [1, .94, .72, .32][i - 1])
  fillMask(out, mask, [249, 247, 241], i < 3 ? .82 : .42)
  if (i >= 2 && i <= 4) cover(out, world, 1.04 - t * .13, (cx - W / 2) * .25, 8, [.18, .43, .76][i - 2], mask)
  if (i >= 4) blend(out, vase, cx, H / 2 + 12, height / vase.height, i === 4 ? .72 : 1)
  write(7, i, out)
}

console.log('Built coherent pink-landscape storyboard from one master painting')
