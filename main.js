import * as THREE from 'three'
import { gsap } from 'gsap'

const vessels = [
  { id: 'meiping', name: '梅瓶', meta: '小口 · 丰肩 · 下腹收敛', complete: '碎而见山水' },
  { id: 'yuhuchun', name: '玉壶春瓶', meta: '细颈 · 溜肩 · 梨形腹', complete: '曲线仍在延续' },
  { id: 'tianqiu', name: '天球瓶', meta: '圆腹 · 饱满 · 体量感强', complete: '越碎，越见气势' },
  { id: 'moonflask', name: '抱月瓶', meta: '扁圆 · 开阔 · 如一幅画', complete: '画在碎片之间完整' },
  { id: 'garlic', name: '蒜头瓶', meta: '蒜头口 · 轮廓独特', complete: '器形不同，青花亦不同' }
]

const collection = document.querySelector('#collection')
const hit = document.querySelector('#vesselHit')
const float = document.querySelector('#vesselFloat')
const nameEl = document.querySelector('#vesselName')
const metaEl = document.querySelector('#vesselMeta')
const dots = [...document.querySelectorAll('.pager-dot')]
const hint = document.querySelector('#hint')
const patternWebgl = document.querySelector('#patternWebgl')
const phase5Film = document.querySelector('#phase5Film')
const phase5Frames = [...phase5Film.querySelectorAll('img')]
const phase6Film = document.querySelector('#phase6Film')
const phase6Frames = [...phase6Film.querySelectorAll('img')]
const phase7Film = document.querySelector('#phase7Film')
const phase7Frames = [...phase7Film.querySelectorAll('img')]
const vesselArtboard = document.querySelector('#vesselArtboard')
const edgeLeft = document.querySelector('.edge-left')
const edgeRight = document.querySelector('.edge-right')

let index = 0
let dragging = false
let startX = 0
let lastX = 0
let dragDistance = 0
let pointerX = 0
let pointerY = 0
let currentPX = 0
let currentPY = 0
let switchLock = false
const STATES = Object.freeze({
  COLLECTION: 'collection',
  CRACK: 'crack',
  SHATTER: 'shatter',
  FRAGMENT_JOURNEY: 'fragmentJourney',
  PATTERN_RELEASE: 'patternRelease',
  ENTER_WORLD: 'enterWorld',
  RETURN_TRIGGER: 'returnTrigger',
  RETURN_TO_PORCELAIN: 'returnToPorcelain'
})
let state = STATES.COLLECTION
let pointerStartedOnVessel = false
let journeyPointerY = 0
let journeyPointerActive = false
let exitTimer = 0

// Phase 4 — depth journey. We keep the authored Phase 3 shard endpoints as the
// starting composition, then move the virtual camera through them by advancing
// every shard along Z. This is intentionally not a physics simulation.
const shardEls = [...document.querySelectorAll('.porcelain-shard')]
const journey = {
  target: 0,
  current: 0,
  previous: 0,
  velocity: 0,
  active: false
}

const patternLayers = [
  { id: 'mountain_center', asset: './assets/mountain_center.png', size: [97,132], origin: [145,170], releaseOffset: [0,32], releaseZ: 80, worldN: [0,.15,-260,.46], parallax: .25, releaseAt: .03, returnAt: .72 },
  { id: 'mountain_left', asset: './assets/mountain_left.png', size: [97,190], origin: [58,170], releaseOffset: [-35,18], releaseZ: 105, worldN: [-.32,.02,-70,.66], parallax: .48, releaseAt: .08, returnAt: .75 },
  { id: 'mountain_right', asset: './assets/mountain_right.png', size: [97,174], origin: [245,170], releaseOffset: [38,16], releaseZ: 120, worldN: [.33,.04,-30,.64], parallax: .55, releaseAt: .12, returnAt: .78 },
  { id: 'water_midground', asset: './assets/water_midground.png', size: [210,102], origin: [160,399], releaseOffset: [0,-8], releaseZ: 135, worldN: [0,-.23,-100,.27], parallax: .66, releaseAt: .16, returnAt: .81 },
  { id: 'shore_foreground', asset: './assets/shore_foreground.png', size: [212,142], origin: [152,438], releaseOffset: [34,-12], releaseZ: 175, worldN: [.25,-.25,135,.36], parallax: 1.02, releaseAt: .20, returnAt: .84 },
  { id: 'pine_foreground', asset: './assets/pine_foreground.png', size: [189,211], origin: [120,345], releaseOffset: [-28,22], releaseZ: 205, worldN: [-.31,-.03,260,.66], parallax: 1.38, releaseAt: .24, returnAt: .87 }
].map((layer, index) => ({
  ...layer,
  mesh: null,
  timeline: null,
  lifecycle: { x: 0, y: 0, z: 0, scale: 1, opacity: 0 },
  source: { x: 0, y: 0, z: 0, scale: 1 },
  release: { x: 0, y: 0, z: 0, scale: 1 },
  world: { x: 0, y: 0, z: 0, scale: 1 },
  returnTarget: { x: 0, y: 0, z: 0, scale: 1 },
  renderOrder: index + 10
}))

const cameraLifecycle = { z: 1000 }
let cameraTimeline = null

const patternScene = new THREE.Scene()
const patternCamera = new THREE.PerspectiveCamera(38, 1, 1, 2400)
patternCamera.position.z = 1000
const patternRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
patternRenderer.setClearColor(0x000000, 0)
patternRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
patternWebgl.appendChild(patternRenderer.domElement)

function initPatternScene() {
  const loader = new THREE.TextureLoader()
  patternLayers.forEach(layer => {
    const texture = loader.load(layer.asset)
    texture.colorSpace = THREE.SRGBColorSpace
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 })
    layer.mesh = new THREE.Mesh(new THREE.PlaneGeometry(...layer.size), material)
    layer.mesh.renderOrder = layer.renderOrder
    patternScene.add(layer.mesh)
  })
  resizePatternScene()
}

function resizePatternScene() {
  const stageRect = collection.getBoundingClientRect()
  const artRect = vesselArtboard.getBoundingClientRect()
  const width = Math.max(stageRect.width, 1)
  const height = Math.max(stageRect.height, 1)
  patternRenderer.setSize(width, height, false)
  patternCamera.aspect = width / height
  patternCamera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((height / 2) / 1000))
  patternCamera.updateProjectionMatrix()

  const imageScale = artRect.width / 320
  patternLayers.forEach(layer => {
    layer.source = {
      x: artRect.left - stageRect.left + layer.origin[0] * imageScale - width / 2,
      y: height / 2 - (artRect.top - stageRect.top + layer.origin[1] * imageScale),
      z: 0,
      scale: imageScale
    }
    layer.release = {
      x: layer.source.x + layer.releaseOffset[0],
      y: layer.source.y + layer.releaseOffset[1],
      z: layer.releaseZ,
      scale: imageScale * 1.14
    }
    const [nx, ny, wz, heightRatio] = layer.worldN
    const perspective = 1000 / (740 - wz)
    layer.world = {
      x: width * nx,
      y: height * ny,
      z: wz,
      scale: (height * heightRatio) / (layer.size[1] * perspective)
    }
    layer.returnTarget = { ...layer.source }
    buildPatternTimeline(layer)
  })
  buildCameraTimeline()
}

function buildPatternTimeline(layer) {
  layer.timeline?.kill()
  const l = layer.lifecycle
  Object.assign(l, layer.source, { opacity: 0 })
  layer.timeline = gsap.timeline({ paused: true })
    .to(l, { opacity: 1, duration: .07, ease: 'sine.out' }, layer.releaseAt)
    .to(l, { ...layer.release, duration: .17, ease: 'power2.inOut' }, layer.releaseAt)
    .to(l, { ...layer.world, duration: .30, ease: 'power3.inOut' }, .30 + layer.releaseAt * .18)
    .to(l, { x: layer.world.x + (layer.world.x < 0 ? -24 : 24) * layer.parallax, z: layer.world.z + 35 * layer.parallax, duration: .12, ease: 'sine.inOut' }, .62)
    .to(l, { ...layer.returnTarget, duration: .15, ease: 'power3.inOut' }, layer.returnAt)
    .to(l, { opacity: 0, duration: .025, ease: 'none' }, .975)
}

function buildCameraTimeline() {
  cameraTimeline?.kill()
  cameraLifecycle.z = 1000
  cameraTimeline = gsap.timeline({ paused: true })
    .to(cameraLifecycle, { z: 740, duration: .32, ease: 'power2.inOut' }, .31)
    .to(cameraLifecycle, { z: 690, duration: .12, ease: 'sine.inOut' }, .63)
    .to(cameraLifecycle, { z: 1000, duration: .20, ease: 'power3.inOut' }, .76)
}

window.addEventListener('resize', resizePatternScene)

function setState(next) {
  state = next
  collection.dataset.state = next
}

function cssNumber(el, name, fallback = 0) {
  const raw = getComputedStyle(el).getPropertyValue(name).trim()
  const n = parseFloat(raw)
  return Number.isFinite(n) ? n : fallback
}

const shardBase = shardEls.map((el, i) => ({
  el,
  tx: cssNumber(el, '--tx'),
  ty: cssNumber(el, '--ty'),
  tz: cssNumber(el, '--tz'),
  rx: cssNumber(el, '--rx'),
  ry: cssNumber(el, '--ry'),
  rz: cssNumber(el, '--rz'),
  ss: cssNumber(el, '--ss', 1),
  opacity: cssNumber(el, '--final-opacity', .94),
  // Deterministic per-shard coefficients. They create an authored, gallery-like
  // drift without introducing random motion on every run.
  spread: .92 + ((i * 7) % 11) / 28,
  parallax: .45 + ((i * 5) % 13) / 20,
  driftSign: i % 2 ? 1 : -1
}))
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)) }

function renderInfo() {
  nameEl.animate([{opacity:.1, transform:'translateY(6px)'},{opacity:1, transform:'translateY(0)'}], {duration:420, easing:'cubic-bezier(.2,.76,.24,1)'})
  metaEl.animate([{opacity:.1, transform:'translateY(4px)'},{opacity:1, transform:'translateY(0)'}], {duration:480, easing:'cubic-bezier(.2,.76,.24,1)'})
  nameEl.textContent = vessels[index].name
  metaEl.textContent = vessels[index].meta
  collection.dataset.vessel = vessels[index].id
  dots.forEach((d,i)=>d.classList.toggle('is-active', i === index))
}

function switchVessel(direction) {
  if (switchLock || state !== STATES.COLLECTION) return
  switchLock = true
  const outgoing = direction > 0 ? -1 : 1
  const incoming = direction > 0 ? 1 : -1
  const next = (index + direction + vessels.length) % vessels.length

  const keyframes = [
    { transform: `translate3d(0,0,0) scale(1)`, opacity: 1, filter: 'blur(0px)' },
    { transform: `translate3d(${outgoing * 18}vw,0,0) scale(.9)`, opacity: .03, filter: 'blur(4px)' }
  ]
  const outAnim = hit.animate(keyframes, {duration: 360, easing:'cubic-bezier(.55,.02,.32,1)', fill:'forwards'})
  outAnim.onfinish = () => {
    index = next
    renderInfo()
    hit.style.transform = `translate3d(${incoming * 18}vw,0,0) scale(.9)`
    hit.style.opacity = '.03'
    hit.style.filter = 'blur(4px)'
    const inAnim = hit.animate([
      { transform:`translate3d(${incoming * 18}vw,0,0) scale(.9)`, opacity:.03, filter:'blur(4px)' },
      { transform:'translate3d(0,0,0) scale(1)', opacity:1, filter:'blur(0px)' }
    ], {duration: 560, easing:'cubic-bezier(.2,.76,.24,1)', fill:'forwards'})
    inAnim.onfinish = () => {
      hit.style.transform = ''
      hit.style.opacity = ''
      hit.style.filter = ''
      switchLock = false
    }
  }

  edgeLeft.animate([{transform:'translateY(-50%) translateX(0)'},{transform:'translateY(-50%) translateX(-18px)'},{transform:'translateY(-50%) translateX(0)'}],{duration:700,easing:'ease-out'})
  edgeRight.animate([{transform:'translateY(-50%) translateX(0)'},{transform:'translateY(-50%) translateX(18px)'},{transform:'translateY(-50%) translateX(0)'}],{duration:700,easing:'ease-out'})
}

function onPointerDown(e) {
  if ([STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
    journeyPointerActive = true
    journeyPointerY = e.clientY
    collection.setPointerCapture?.(e.pointerId)
    return
  }
  if (state !== STATES.COLLECTION) return
  pointerStartedOnVessel = !!e.target.closest?.('#vesselHit')
  dragging = true
  startX = lastX = e.clientX
  dragDistance = 0
  collection.classList.add('is-dragging')
  collection.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e) {
  const nx = (e.clientX / innerWidth) * 2 - 1
  const ny = (e.clientY / innerHeight) * 2 - 1
  pointerX = clamp(nx, -1, 1)
  pointerY = clamp(ny, -1, 1)
  if (journeyPointerActive && [STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
    const dy = journeyPointerY - e.clientY
    journeyPointerY = e.clientY
    updateJourney(dy * 1.7)
    return
  }
  if (!dragging || state !== STATES.COLLECTION) return
  const dx = e.clientX - lastX
  lastX = e.clientX
  dragDistance += dx
  const limited = clamp(dragDistance, -120, 120)
  hit.style.setProperty('--drag-x', `${limited}px`)
  hit.style.transform = `translate3d(${limited * .24}px,0,0) rotate(${limited * .008}deg)`
}

function onPointerUp() {
  if (journeyPointerActive) {
    journeyPointerActive = false
    return
  }
  if (!dragging) return
  const wasTapOnVessel = pointerStartedOnVessel && Math.abs(dragDistance) <= 14
  dragging = false
  pointerStartedOnVessel = false
  collection.classList.remove('is-dragging')
  hit.style.transform = ''
  if (Math.abs(dragDistance) > 48) {
    switchVessel(dragDistance < 0 ? 1 : -1)
    return
  }
  // Pointer capture can retarget the browser's synthetic click to the collection.
  // Treat a pointer-up on the vessel with no meaningful drag as the canonical tap.
  if (wasTapOnVessel) crackCurrentVessel()
}

function crackCurrentVessel() {
  if (state !== STATES.COLLECTION || switchLock || Math.abs(dragDistance) > 14) return
  setState(STATES.CRACK)
  collection.classList.add('is-cracking')
  hit.setAttribute('aria-disabled', 'true')

  // A restrained impact: no scale pop, just a tiny recoil before the fracture reveals itself.
  hit.animate([
    { transform:'translate3d(0,0,0)' },
    { transform:'translate3d(-1px,1px,0)' },
    { transform:'translate3d(1px,-1px,0)' },
    { transform:'translate3d(0,0,0)' }
  ], { duration: 170, easing: 'ease-out' })

  hint.animate([
    { opacity: 1, transform: 'translateY(0)' },
    { opacity: 0, transform: 'translateY(4px)' }
  ], { duration: 180, easing: 'ease-out', fill: 'forwards' })

  window.setTimeout(() => {
    collection.classList.add('has-crack')
  }, 70)

  window.setTimeout(() => {
    collection.classList.add('has-micro-shards')
  }, 270)

  window.setTimeout(() => {
    hint.textContent = '裂纹正在蔓延'
    hint.animate([
      { opacity: 0, transform: 'translateY(4px)' },
      { opacity: .74, transform: 'translateY(0)' }
    ], { duration: 260, easing:'cubic-bezier(.2,.76,.24,1)', fill:'forwards' })
    shatterCurrentVessel()
  }, 690)
}

function shatterCurrentVessel() {
  if (state !== STATES.CRACK) return
  setState(STATES.SHATTER)
  collection.classList.remove('is-cracking')
  collection.classList.add('is-shattering')

  window.setTimeout(() => {
    collection.classList.remove('is-shattering')
    collection.classList.add('is-shattered')
    enterJourney()
  }, 1450)
}

function enterJourney() {
  setState(STATES.FRAGMENT_JOURNEY)
  journey.active = true
  journey.target = 0
  journey.current = 0
  journey.previous = 0
  journey.velocity = 0
  collection.classList.add('is-journey')
  collection.classList.add('is-pattern-active')
  hint.textContent = '滚动 · 穿过碎片 ↓'
  hint.animate([
    { opacity: 0, transform: 'translateY(4px)' },
    { opacity: .86, transform: 'translateY(0)' }
  ], { duration: 420, easing:'cubic-bezier(.2,.76,.24,1)', fill:'forwards' })
}

function updateJourney(delta) {
  // Trackpads emit small deltas; mouse wheels emit much larger ones. Clamp each
  // impulse so both devices retain the same slow, weighted camera feeling.
  const impulse = clamp(delta, -110, 110)
  const sensitivity = state === STATES.ENTER_WORLD ? .00024 : .00115
  journey.target = clamp(journey.target + impulse * sensitivity, 0, 1)
}

function beginPatternReturn() {
  if (state === STATES.RETURN_TO_PORCELAIN) return
  setState(STATES.RETURN_TO_PORCELAIN)
  journey.active = false
  collection.classList.add('is-pattern-returning')
  hint.textContent = '万物归瓷'
  window.clearTimeout(exitTimer)
  phase7Film.style.opacity = '1'
  exitTimer = window.setTimeout(() => {
    phase7Film.style.opacity = '0'
    window.setTimeout(resetExperience, 1050)
  }, 900)
}

function resetExperience() {
  journey.active = false
  journey.target = journey.current = journey.previous = journey.velocity = 0
  setState(STATES.COLLECTION)
  journeyPointerActive = false
  collection.className = 'collection'
  delete collection.dataset.frame
  hit.removeAttribute('aria-disabled')
  shardEls.forEach(el => {
    el.style.transform = ''
    el.style.opacity = ''
    el.style.filter = ''
  })
  document.documentElement.style.setProperty('--journey-progress', '0')
  document.documentElement.style.setProperty('--journey-speed', '0')
  collection.classList.remove('is-return-ready')
  phase7Film.style.opacity = ''
  patternLayers.forEach(layer => layer.timeline?.progress(0))
  cameraTimeline?.progress(0)
  hint.textContent = '左右滑动切换 · 点击摔碎'
  hint.animate([{opacity:0},{opacity:.86}], {duration:320, fill:'forwards'})
  renderInfo()
}


function forceShatterForQA() {
  if (state !== STATES.COLLECTION) return
  crackCurrentVessel()
}

function smoothstep(min, max, value) {
  const t = clamp((value - min) / (max - min), 0, 1)
  return t * t * (3 - 2 * t)
}

const storyboardFrames = [
  { at: .32, id: '5-1', text: '碎片悬浮 · 青花仍在瓷面' },
  { at: .37, id: '5-2', text: '远山首先离开瓷面' },
  { at: .42, id: '5-3', text: '左右山体沿深度展开' },
  { at: .48, id: '5-4', text: '松树、水面与岸石分层' },
  { at: .54, id: '5-5', text: '青花离瓷' },
  { at: .58, id: '6-1', text: '青花图层开始组成空间' },
  { at: .63, id: '6-2', text: '前景加速 · 远山缓移' },
  { at: .68, id: '6-3', text: 'Camera 正在进入画中' },
  { at: .73, id: '6-4', text: '穿过前景 · 深入山水' },
  { at: .77, id: '6-5', text: '瓷碎，境生。' },
  { at: .81, id: '7-1', text: '远处出现空白梅瓶' },
  { at: .85, id: '7-2', text: '远山率先归瓷' },
  { at: .89, id: '7-3', text: '山水向瓶腹压缩' },
  { at: .94, id: '7-4', text: '松树最后回到原位' },
  { at: .98, id: '7-5', text: '万物归瓷' }
]

const phase5FrameProgress = storyboardFrames
  .filter(frame => frame.id.startsWith('5-'))
  .map(frame => frame.at)
const phase6FrameProgress = storyboardFrames
  .filter(frame => frame.id.startsWith('6-'))
  .map(frame => frame.at)
const phase7FrameProgress = storyboardFrames
  .filter(frame => frame.id.startsWith('7-'))
  .map(frame => frame.at)

// Each leg has its own camera direction. The outgoing still keeps moving after
// its key pose while the incoming still settles into the next exact key pose.
const phase6CameraMoves = [
  { outX: -2.1, outY: .5, outScale: .065, inX: 1.2, inY: -.35, inScale: -.018 },
  { outX: 1.5, outY: -.5, outScale: .052, inX: -1.1, inY: .45, inScale: -.016 },
  { outX: -1.25, outY: .35, outScale: .047, inX: .9, inY: -.3, inScale: -.014 },
  { outX: .9, outY: -.4, outScale: .04, inX: -.75, inY: .3, inScale: -.012 }
]

function renderPatternWorld(p, v) {
  if (!patternLayers.every(layer => layer.mesh && layer.timeline) || !cameraTimeline) return
  const local = smoothstep(.28, .985, p)
  cameraTimeline.progress(local, false)
  const worldT = smoothstep(.56, .84, p)
  patternLayers.forEach(layer => {
    layer.timeline.progress(local, false)
    const l = layer.lifecycle
    const depthSpeed = 1 + Math.max(layer.world.z, 0) / 260
    const parallaxX = currentPX * layer.parallax * 12 * worldT * depthSpeed
    const parallaxY = currentPY * layer.parallax * 8 * worldT * depthSpeed
    layer.mesh.position.set(l.x + parallaxX, l.y + parallaxY, l.z)
    layer.mesh.scale.setScalar(l.scale)
    layer.mesh.rotation.z = THREE.MathUtils.degToRad(clamp(v * 540, -1.8, 1.8) * layer.parallax * worldT)
    layer.mesh.material.opacity = l.opacity
  })
  patternCamera.position.z = cameraLifecycle.z
  patternCamera.updateMatrixWorld()

  collection.classList.toggle('is-return-ready', p > .78 && p < .985)
  const currentFrame = storyboardFrames.reduce((active, frame) => p >= frame.at ? frame : active, storyboardFrames[0])
  collection.dataset.frame = currentFrame.id

  if (p < .31) setState(STATES.FRAGMENT_JOURNEY)
  else if (p < .58) setState(STATES.PATTERN_RELEASE)
  else if (p < .79) setState(STATES.ENTER_WORLD)
  else setState(STATES.RETURN_TRIGGER)

  hint.textContent = p < .32 ? '滚动 · 穿过碎片 ↓' : currentFrame.text
}

function renderPhase5Film(p) {
  let filmProgress = 0
  if (p >= phase5FrameProgress.at(-1)) {
    filmProgress = phase5Frames.length - 1
  } else if (p > phase5FrameProgress[0]) {
    const segment = phase5FrameProgress.findIndex((point, index) => index > 0 && p <= point)
    const start = phase5FrameProgress[segment - 1]
    const end = phase5FrameProgress[segment]
    filmProgress = segment - 1 + clamp((p - start) / (end - start), 0, 1)
  }
  phase5Frames.forEach((frame, index) => {
    const distance = Math.abs(filmProgress - index)
    const opacity = clamp(1 - distance, 0, 1)
    const direction = index - filmProgress
    gsap.set(frame, {
      opacity,
      xPercent: direction * 1.15,
      scale: 1 + Math.min(distance, 1) * .012,
      filter: `blur(${Math.min(distance, 1) * .35}px)`
    })
  })
}

function renderPhase6Film(p) {
  let segment = 0
  let segmentProgress = 0
  if (p >= phase6FrameProgress.at(-1)) {
    segment = phase6Frames.length - 1
    segmentProgress = 0
  } else if (p > phase6FrameProgress[0]) {
    segment = phase6FrameProgress.findIndex((point, index) => index > 0 && p <= point) - 1
    const start = phase6FrameProgress[segment]
    const end = phase6FrameProgress[segment + 1]
    segmentProgress = clamp((p - start) / (end - start), 0, 1)
  }

  const eased = .5 - Math.cos(segmentProgress * Math.PI) / 2
  phase6Frames.forEach((frame, index) => {
    let opacity = 0
    let xPercent = 0
    let yPercent = 0
    let scale = 1
    let blur = 0

    if (segment === phase6Frames.length - 1 && index === segment) {
      opacity = 1
    } else if (index === segment) {
      const move = phase6CameraMoves[segment]
      opacity = 1 - eased
      xPercent = move.outX * eased
      yPercent = move.outY * eased
      scale = 1 + move.outScale * eased
      blur = .45 * eased
    } else if (index === segment + 1) {
      const move = phase6CameraMoves[segment]
      opacity = eased
      xPercent = move.inX * (1 - eased)
      yPercent = move.inY * (1 - eased)
      scale = 1 + move.inScale * (1 - eased)
      blur = .45 * (1 - eased)
    }

    gsap.set(frame, {
      opacity,
      xPercent,
      yPercent,
      scale,
      filter: `blur(${blur}px)`
    })
  })
}

function renderPhase7Film(p) {
  let filmProgress = 0
  if (p >= phase7FrameProgress.at(-1)) {
    filmProgress = phase7Frames.length - 1
  } else if (p > phase7FrameProgress[0]) {
    const segment = phase7FrameProgress.findIndex((point, index) => index > 0 && p <= point)
    const start = phase7FrameProgress[segment - 1]
    const end = phase7FrameProgress[segment]
    const t = clamp((p - start) / (end - start), 0, 1)
    filmProgress = segment - 1 + (.5 - Math.cos(t * Math.PI) / 2)
  }

  phase7Frames.forEach((frame, index) => {
    const distance = Math.abs(filmProgress - index)
    const opacity = clamp(1 - distance, 0, 1)
    const incoming = index > filmProgress
    const transition = Math.min(distance, 1)
    gsap.set(frame, {
      opacity,
      scale: incoming ? 1 - transition * .024 : 1 + transition * .032,
      yPercent: incoming ? transition * .45 : -transition * .25,
      filter: `blur(${transition * .38}px)`
    })
  })
}


collection.addEventListener('pointerdown', onPointerDown)
collection.addEventListener('pointermove', onPointerMove)
collection.addEventListener('pointerup', onPointerUp)
collection.addEventListener('pointercancel', onPointerUp)

collection.addEventListener('wheel', (e) => {
  if ([STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
    e.preventDefault()
    updateJourney(e.deltaY)
    return
  }
  if (state !== STATES.COLLECTION) return
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * .5 || e.shiftKey) {
    if (Math.abs(e.deltaX || e.deltaY) > 18) switchVessel((e.deltaX || e.deltaY) > 0 ? 1 : -1)
  }
}, {passive:false})

// Keyboard activation still uses the native button click path. Pointer taps are handled
// in onPointerUp so pointer capture cannot swallow the click.
hit.addEventListener('click', (e) => {
  if (e.detail === 0) crackCurrentVessel()
})

window.addEventListener('keydown', (e) => {
  if (state === STATES.COLLECTION) {
    if (e.key === 'ArrowLeft') switchVessel(-1)
    if (e.key === 'ArrowRight') switchVessel(1)
    if (e.key === 'Enter' || e.key === ' ') crackCurrentVessel()
  } else if ([STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
    if (e.key === 'ArrowDown' || e.key === 'PageDown') updateJourney(72)
    if (e.key === 'ArrowUp' || e.key === 'PageUp') updateJourney(-72)
    if (e.key === 'Escape') resetExperience()
  }
})

function raf() {
  currentPX += (pointerX - currentPX) * .045
  currentPY += (pointerY - currentPY) * .045

  if ([STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
    journey.current += (journey.target - journey.current) * .065
    const rawVelocity = journey.current - journey.previous
    journey.velocity += (rawVelocity - journey.velocity) * .16
    if (Math.abs(journey.velocity) < .00002) journey.velocity = 0
    journey.previous = journey.current

    const p = journey.current
    const v = journey.velocity
    const travel = p * 720
    const spreadBoost = 1 + p * 1.12

    shardBase.forEach((base, i) => {
      const z = base.tz + travel - ((i % 5) * 24)
      const pointerDepth = 1 + Math.abs(base.tz) / 230
      const px = currentPX * 13 * base.parallax * pointerDepth
      const py = currentPY * 8 * base.parallax * pointerDepth
      const velocityDrift = clamp(v * 3600, -18, 18) * base.driftSign

      const x = base.tx * spreadBoost * base.spread + px
      const y = base.ty * (1 + p * .7) + py + velocityDrift
      const finalZ = z
      const rz = base.rz + clamp(v * 900, -5, 5) * base.driftSign
      const rx = base.rx - currentPY * 1.25 + clamp(v * 520, -2.6, 2.6)
      const ry = base.ry + currentPX * 1.7
      const scalePulse = 1 + Math.min(Math.abs(v) * 30, .035)

      // Near pieces softly defocus as they pass the viewer. Distant pieces are
      // slightly veiled. Mid-depth fragments remain crisp, like the reference.
      let blur = 0
      if (finalZ > 420) blur = clamp((finalZ - 420) / 95, 0, 5.2)
      else if (finalZ < -260) blur = clamp((-260 - finalZ) / 210, 0, 1.35)

      let opacity = base.opacity
      if (finalZ > 690) opacity *= clamp((900 - finalZ) / 210, 0, 1)
      else if (finalZ < -430) opacity *= .72

      const porcelainFade = 1 - smoothstep(.42, .88, p) * .92
      base.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${finalZ.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${(base.ss * scalePulse).toFixed(4)})`
      base.el.style.opacity = (opacity * porcelainFade).toFixed(3)
      const peel = smoothstep(.34 + (i % 5) * .018, .58 + (i % 5) * .018, p)
      const saturation = 1 - peel * .88
      const brightness = 1 + peel * .28
      const contrast = 1 - peel * .18
      base.el.style.filter = `blur(${blur.toFixed(2)}px) saturate(${saturation.toFixed(3)}) brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) drop-shadow(0 7px 10px rgba(38,58,75,.065))`
    })

    document.documentElement.style.setProperty('--journey-progress', p.toFixed(4))
    document.documentElement.style.setProperty('--journey-speed', Math.min(Math.abs(v) * 65, 1).toFixed(4))
    renderPatternWorld(p, v)
    renderPhase5Film(p)
    renderPhase6Film(p)
    renderPhase7Film(p)
    if (journey.target > .985 && journey.current > .965) beginPatternReturn()
  } else if (!dragging && !switchLock) {
    const intensity = state === STATES.COLLECTION ? 1 : (state === STATES.CRACK ? .22 : 0)
    const tx = currentPX * 9 * intensity
    const ty = currentPY * 5 * intensity
    const ry = currentPX * 1.1 * intensity
    const rx = -currentPY * .7 * intensity
    float.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotateX(${rx}deg) rotateY(${ry}deg)`
  }
  patternRenderer.render(patternScene, patternCamera)
  requestAnimationFrame(raf)
}
initPatternScene()
requestAnimationFrame(raf)
renderInfo()

// Hidden QA shortcuts for deterministic screenshots.
const debugState = new URLSearchParams(location.search).get('debug')
const storyboardFrame = new URLSearchParams(location.search).get('frame')
if (debugState === 'crack') {
  window.setTimeout(crackCurrentVessel, 220)
}
if (debugState === 'shatter') {
  window.setTimeout(forceShatterForQA, 220)
}
if (debugState === 'journey') {
  window.setTimeout(forceShatterForQA, 120)
  window.setTimeout(() => { journey.target = .58 }, 2350)
}
if (debugState === 'pine-release') {
  window.setTimeout(forceShatterForQA, 120)
  window.setTimeout(() => { journey.target = .5 }, 2350)
}
if (debugState === 'pine-world') {
  window.setTimeout(forceShatterForQA, 120)
  window.setTimeout(() => { journey.target = .78 }, 2350)
}
if (debugState === 'pine-return') {
  window.setTimeout(forceShatterForQA, 120)
  window.setTimeout(() => { journey.target = 1 }, 2350)
}
if (storyboardFrame) {
  const frame = storyboardFrames.find(item => item.id === storyboardFrame)
  if (frame) {
    window.setTimeout(forceShatterForQA, 120)
    const setFrameProgress = () => {
      if (![STATES.FRAGMENT_JOURNEY, STATES.PATTERN_RELEASE, STATES.ENTER_WORLD, STATES.RETURN_TRIGGER].includes(state)) {
        window.setTimeout(setFrameProgress, 120)
        return
      }
      journey.target = frame.at
      journey.current = journey.target
      journey.previous = journey.target
    }
    window.setTimeout(setFrameProgress, 2200)
  }
}
