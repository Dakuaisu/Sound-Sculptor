import { rgb } from './scenes.js'

const TAU = Math.PI * 2
const SEED = 7

function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lattice(i, seed) {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function noise(x, seed) {
  const i = Math.floor(x)
  const f = x - i
  const u = f * f * (3 - 2 * f)
  return lattice(i, seed) * (1 - u) + lattice(i + 1, seed) * u
}

const alpha = (color, a) => `rgba(${rgb(color).join(',')},${Math.max(0, Math.min(1, a))})`
const mix = (a, b, t) => {
  const [p, q] = [rgb(a), rgb(b)]
  return `#${p.map((c, i) => Math.round(c + (q[i] - c) * t).toString(16).padStart(2, '0')).join('')}`
}

function softDisc(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, alpha(color, a))
  g.addColorStop(0.4, alpha(color, a * 0.42))
  g.addColorStop(1, alpha(color, 0))
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

/** Height (0-1) of a ridge: rounded hills at jag 0, sharp peaks at jag 1. */
function ridgeHeight(x, seed, jag) {
  let hill = 0
  let peak = 0
  let gain = 0.55
  let freq = 1
  for (let octave = 0; octave < 6; octave += 1) {
    const n = noise(x * freq + octave * 9.7, seed + octave)
    if (octave < 3) hill += n * gain * (octave ? 0.55 : 1.15)
    peak += (1 - Math.abs(n * 2 - 1)) * gain
    gain *= 0.5
    freq *= 2.07
  }
  return 1.25 * Math.tanh(((hill * 0.95 * (1 - jag) + peak * 1.05 * jag) ** 1.45 * 1.4) / 1.25)
}

function paintSky(ctx, w, h, scene, unit) {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  ;[0, 0.42, 0.76, 1].forEach((stop, i) => sky.addColorStop(stop, scene.sky[i]))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  const rand = random(SEED)
  if (scene.stars > 0.02) {
    for (let i = 0; i < 230; i += 1) {
      const y = rand() ** 1.5 * h * 0.8
      const size = (0.35 + rand() ** 5 * 1.3) * unit * Math.max(0.55, Math.min(1, w / unit / 640))
      ctx.fillStyle = `rgba(255,255,255,${scene.stars * (0.25 + rand() * 0.75) * (1 - y / h)})`
      ctx.beginPath()
      ctx.arc(rand() * w, y, size, 0, TAU)
      ctx.fill()
    }
  }
  if (scene.aurora > 0.02) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    const step = Math.max(2, Math.round(w / 520))
    ;[['#3CF0A8', 0.6, 3], ['#49C6E8', 0.48, 11], ['#A57BF0', 0.36, 23]].forEach(([color, base, seed]) => {
      for (let x = 0; x < w; x += step) {
        const u = x / w
        const foot = h * (base + (noise(u * 2.6, seed) - 0.5) * 0.5 + Math.sin(u * 7 + seed) * 0.03)
        const tall = h * (0.24 + noise(u * 5, seed + 1) * 0.36)
        const bright = scene.aurora * (0.08 + noise(u * 26, seed + 2) * 0.3) * (0.35 + noise(u * 3, seed + 3) * 0.9)
        const g = ctx.createLinearGradient(0, foot - tall, 0, foot + h * 0.03)
        g.addColorStop(0, alpha(color, 0))
        g.addColorStop(0.72, alpha(color, bright * 0.75))
        g.addColorStop(0.93, alpha(color, bright))
        g.addColorStop(1, alpha(color, 0))
        ctx.fillStyle = g
        ctx.fillRect(x, foot - tall, step, tall + h * 0.03)
      }
    })
    ctx.restore()
  }

  const sx = scene.sunX * w
  const sy = scene.sunY * h
  const reach = Math.max(w, h)
  softDisc(ctx, sx, sy, reach * 0.62, scene.light, scene.glow * 0.42)
  softDisc(ctx, sx, sy, reach * 0.2, scene.light, scene.glow * 0.6)
  if (scene.sunSize > 0.002) {
    const r = scene.sunSize * Math.min(w, h * 1.4)
    softDisc(ctx, sx, sy, r * 2.6, scene.light, 0.7)
    ctx.fillStyle = mix(scene.light, '#FFFFFF', 0.55)
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, TAU)
    ctx.fill()
  }

  // Each cloud is a flat-bottomed drift of soft puffs, lit from the sun's side.
  const count = Math.round(scene.clouds * 9)
  for (let c = 0; c < count; c += 1) {
    const cx = ((c * 0.381 + 0.08 + rand() * 0.12) % 1.05) * w
    const depth = rand()
    const cy = h * (0.12 + depth * 0.56)
    const span = w * (0.1 + rand() * 0.15) * (1.15 - depth * 0.5)
    const puffs = 26
    for (let i = 0; i < puffs; i += 1) {
      const t = rand() * 2 - 1
      const lift = (1 - t * t) * rand()
      const r = span * (0.1 + (1 - Math.abs(t)) * 0.2) * (0.6 + rand() * 0.6)
      const px = cx + t * span
      const py = cy - lift * span * 0.2
      const near = Math.max(0, 1 - Math.abs(px - sx) / (w * 0.5))
      ctx.save()
      ctx.translate(px, py)
      ctx.scale(1.5, 0.52)
      softDisc(ctx, 0, 0, r, mix(scene.cloud, scene.light, near * 0.6 * lift), 0.2 * (0.55 + scene.clouds * 0.45))
      ctx.restore()
    }
  }
}

function conifer(ctx, x, y, size, rand) {
  const half = size * (0.17 + rand() * 0.06)
  ctx.moveTo(x, y - size)
  for (let i = 1; i <= 4; i += 1) {
    const level = y - size + (size * i) / 4.2
    ctx.lineTo(x + half * (i / 4) * (0.85 + rand() * 0.3), level)
    ctx.lineTo(x + half * (i / 4) * 0.45, level - size * 0.03)
  }
  ctx.lineTo(x, y + size * 0.1)
  for (let i = 4; i >= 1; i -= 1) {
    const level = y - size + (size * i) / 4.2
    ctx.lineTo(x - half * (i / 4) * 0.45, level - size * 0.03)
    ctx.lineTo(x - half * (i / 4) * (0.85 + rand() * 0.3), level)
  }
  ctx.closePath()
}

/** Paint everything above the waterline. */
export function paintLand(ctx, w, h, scene, unit) {
  paintSky(ctx, w, h, scene, unit)
  const rand = random(SEED + 1)
  const layers = 5
  const scale = Math.max(1.4, w / h) * 0.95
  const step = Math.max(1.5, w / 700)
  const detail = unit * Math.max(0.4, Math.min(1, w / unit / 640))
  const sunX = scene.sunX * w

  for (let layer = 0; layer < layers; layer += 1) {
    const near = layer / (layers - 1)
    const pick = near * (scene.ridges.length - 1)
    const at = Math.min(scene.ridges.length - 2, Math.floor(pick))
    const base = mix(scene.ridges[at], scene.ridges[at + 1], pick - at)
    const rise = h * scene.relief * (1.2 - near * 0.92)
    const jag = scene.jag * (1 - near * 0.55)
    const freq = scale * (0.95 + near * 0.75)
    const seed = 20 + layer * 13
    // Lower the ridge in the middle so the light has a gap to come through.
    const top = (x) => {
      const u = x / w
      const gap = 1 - 0.55 * Math.exp(-(((u - scene.sunX) / 0.2) ** 2)) * (0.35 + near * 0.65)
      return h * (1.012 - near * 0.012) - rise * ridgeHeight(u * freq + layer * 3.3, seed, jag) * gap
    }
    const crest = h - rise
    const trace = (offset) => {
      ctx.beginPath()
      ctx.moveTo(-2, h + 2)
      for (let x = -2; x <= w + step; x += step) ctx.lineTo(x, offset(x))
      ctx.lineTo(w + 2, h + 2)
      ctx.closePath()
    }

    const body = ctx.createLinearGradient(0, crest, 0, h)
    body.addColorStop(0, mix(base, scene.light, 0.1 * (1 - near)))
    body.addColorStop(1, mix(base, scene.haze, scene.mist * (0.6 - near * 0.48)))
    ctx.fillStyle = body
    trace(top)
    ctx.fill()

    ctx.save()
    trace(top)
    ctx.clip()
    // Folds: repeated, drifting copies of the crest read as shoulders and gullies.
    for (let fold = 1; fold <= 6; fold += 1) {
      const drop = rise * 0.13 * fold
      trace((x) => top(x) + drop * (0.35 + noise((x / w) * freq * 5 + fold * 4.1, seed + fold) * 1.5))
      ctx.fillStyle = fold % 2 ? alpha(mix(base, '#000000', 0.45), 0.1 + near * 0.05) : alpha(mix(base, scene.light, 0.5), 0.1)
      ctx.fill()
    }
    softDisc(ctx, sunX, crest + rise * 0.3, w * 0.42, scene.light, scene.glow * 0.3 * (1 - near * 0.65))
    if (scene.flowers > 0.05 && near > 0.7) {
      const petals = ['#FFF6DC', '#FFD45E', '#F59A86', '#FFFFFF']
      for (let i = 0; i < 1500 * scene.flowers; i += 1) {
        const x = rand() * w
        const y = top(x) + rand() * (h - top(x))
        const size = detail * (0.35 + Math.max(0, (y - crest) / rise) * 0.95) * (0.5 + rand() * 0.7)
        ctx.fillStyle = alpha(petals[Math.floor(rand() * 4)], 0.3 + rand() * 0.55)
        ctx.beginPath()
        ctx.ellipse(x, y, size * 1.2, size * 0.8, 0, 0, TAU)
        ctx.fill()
      }
    }
    ctx.restore()

    if (scene.trees > 0.05 && near >= 0.5) {
      const tall = h * (0.014 + near * 0.036)
      ctx.fillStyle = mix(base, '#061512', 0.12 + near * 0.3)
      ctx.beginPath()
      for (let x = 0; x < w; x += tall * 0.24) {
        const grove = noise((x / w) * freq * 4.5, seed + 90)
        if (grove < 1 - scene.trees * 0.72) continue
        const px = x + rand() * tall * 0.2
        conifer(ctx, px, top(px) + tall * 0.14, tall * (0.5 + rand() * 0.7) * (0.65 + grove * 0.5), rand)
      }
      ctx.fill()
    }

    if (scene.mist > 0.05 && layer < layers - 1) {
      const fog = ctx.createLinearGradient(0, h - rise * 0.62, 0, h)
      fog.addColorStop(0, alpha(scene.haze, 0))
      fog.addColorStop(1, alpha(scene.haze, scene.mist * (0.52 - near * 0.2)))
      ctx.fillStyle = fog
      ctx.fillRect(0, h - rise * 0.62, w, rise * 0.62)
      for (let i = 0; i < 5; i += 1) {
        ctx.save()
        ctx.translate(rand() * w, h - rise * (0.06 + rand() * 0.24))
        ctx.scale(1, 0.1)
        softDisc(ctx, 0, 0, w * (0.14 + rand() * 0.2), scene.haze, scene.mist * 0.34)
        ctx.restore()
      }
    }
  }
}

/** Reeds along the near bank; a separate layer so moving water passes behind them. */
export function paintForeground(ctx, w, h, scene) {
  if (scene.reeds < 0.05) return
  const rand = random(SEED + 2)
  const color = mix(scene.ridges[2], '#04110F', 0.45)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  const size = Math.min(h, w * 0.9)
  const clumps = [[0.03, 1], [0.13, 0.62], [0.9, 0.7], [0.985, 1.05]]
  clumps.forEach(([center, height]) => {
    const blades = Math.round(12 + scene.reeds * 24)
    for (let i = 0; i < blades; i += 1) {
      const x = center * w + (rand() - 0.5) * size * 0.17
      const tall = size * height * (0.07 + rand() * 0.17) * (0.55 + scene.reeds * 0.6)
      const lean = (rand() - 0.42) * tall * 0.42
      ctx.lineWidth = Math.max(0.7, size * 0.0017 * (0.6 + rand()))
      ctx.globalAlpha = 0.65 + rand() * 0.35
      ctx.beginPath()
      ctx.moveTo(x, h + 4)
      ctx.quadraticCurveTo(x + lean * 0.15, h - tall * 0.6, x + lean, h - tall)
      ctx.stroke()
      if (rand() < 0.24) {
        ctx.save()
        ctx.translate(x + lean * 0.93, h - tall * 0.97)
        ctx.rotate(lean / tall * 0.9)
        ctx.beginPath()
        ctx.ellipse(0, 0, size * 0.0034, size * 0.017, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    }
  })
  ctx.globalAlpha = 1
}

/** Mirror the land into the water in thin strips; the strip offsets are the ripples. */
export function paintWater(ctx, land, w, h, scene, time, unit) {
  const line = land.height
  const depth = h - line
  if (depth <= 0) return
  const strip = Math.max(1, Math.round(unit))
  ctx.save()
  ctx.translate(0, line)
  for (let y = 0; y < depth; y += strip) {
    const near = y / depth
    const spread = 1 / (0.045 + near * 0.55)
    const swell = Math.sin(spread * 5.2 + time * 0.0011) + Math.sin(spread * 11.7 - time * 0.0017) * 0.55 + Math.sin(y * 0.6 / unit + time * 0.0026) * 0.25
    const shift = swell * unit * (0.5 + near * 8) * (0.12 + scene.wave)
    const bob = swell * unit * near * 3.2 * scene.wave
    const source = Math.max(0, Math.min(line - strip, line - (y * 0.94 + bob) - strip))
    ctx.drawImage(land, 0, source, w, strip, shift - w * 0.012, y, w * 1.024, strip + 0.6)
  }
  const tint = ctx.createLinearGradient(0, 0, 0, depth)
  tint.addColorStop(0, alpha(scene.water, 0.1))
  tint.addColorStop(0.5, alpha(scene.water, 0.4))
  tint.addColorStop(1, alpha(mix(scene.water, '#04110F', 0.25), 0.8))
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, depth)

  const rand = random(SEED + 3)
  const strokes = Math.round(70 + scene.wave * 260)
  ctx.lineCap = 'round'
  for (let i = 0; i < strokes; i += 1) {
    const near = rand() ** 1.5
    const lane = (rand() + rand() + rand()) / 1.5 - 1
    const x = scene.sunX * w + lane * w * (0.03 + near * 0.16) * (1 + scene.wave)
    const length = unit * (3 + near * 46) * (0.35 + rand() * 0.8)
    const flicker = 0.45 + 0.55 * Math.sin(time * (0.0009 + rand() * 0.0016) + rand() * TAU)
    ctx.strokeStyle = alpha(scene.light, scene.glint * flicker * (0.62 - near * 0.38))
    ctx.lineWidth = unit * (0.6 + near * 1.7)
    ctx.beginPath()
    ctx.moveTo(x - length / 2, near * depth)
    ctx.lineTo(x + length / 2, near * depth)
    ctx.stroke()
  }
  const shore = ctx.createLinearGradient(0, 0, 0, depth * 0.09)
  shore.addColorStop(0, alpha(mix(scene.haze, scene.light, 0.4), 0.34))
  shore.addColorStop(1, alpha(scene.haze, 0))
  ctx.fillStyle = shore
  ctx.fillRect(0, 0, w, depth * 0.09)
  ctx.restore()
}

export function paintRain(ctx, w, h, scene, time, unit) {
  if (scene.rain < 0.05) return
  const rand = random(SEED + 4)
  ctx.lineWidth = unit * 0.7
  for (let i = 0; i < 190 * scene.rain; i += 1) {
    const speed = 0.5 + rand() * 0.5
    const length = h * 0.055 * speed
    const y = ((rand() * h + time * speed * unit * 0.55) % (h + length)) - length
    const x = rand() * w * 1.1 - y * 0.08
    ctx.strokeStyle = `rgba(235,243,245,${0.1 + rand() * 0.2})`
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - length * 0.09, y + length)
    ctx.stroke()
  }
}

/** Fixed fine grain: hides gradient banding and takes the digital edge off. */
export function grainTile(create) {
  const tile = create(160, 160)
  const ctx = tile.getContext('2d')
  const image = ctx.createImageData(160, 160)
  const rand = random(SEED + 5)
  for (let i = 0; i < image.data.length; i += 4) {
    const value = rand() * 255
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = 4
  }
  ctx.putImageData(image, 0, 0)
  return tile
}
