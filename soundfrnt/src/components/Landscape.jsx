import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'
import { grainTile, paintForeground, paintLand, paintRain, paintWater } from '@/lib/landscape'

const FRAME = 1000 / 30
const FADE = 900

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

let grain

function paintLayers(scene, w, h, unit) {
  const land = makeCanvas(w, h * scene.horizon)
  paintLand(land.getContext('2d'), land.width, land.height, scene, unit)
  const front = makeCanvas(w, h)
  paintForeground(front.getContext('2d'), w, h, scene)
  return { scene, land, front }
}

function compose(ctx, { scene, land, front }, w, h, time, unit) {
  ctx.drawImage(land, 0, 0)
  paintWater(ctx, land, w, h, scene, time, unit)
  paintRain(ctx, w, h, scene, time, unit)
  ctx.drawImage(front, 0, 0)
}

/**
 * The painted landscape. Decorative: anything it expresses must also be in text.
 * @param {object} props
 * @param {object} props.scene - from lib/scenes.js
 * @param {boolean} [props.still] - never animate (small tiles)
 * @param {boolean} [props.fade] - cross-fade scene changes; off while a slider drives the scene
 */
export default function Landscape({ scene, still = false, fade = true, className }) {
  const canvasRef = useRef(null)
  const painter = useRef(null)
  const latest = useRef(scene)
  latest.current = scene

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let current = null
    let previous = null
    let fadeStart = 0
    let visible = false
    let frame = 0
    let last = 0
    let unit = 1
    const moving = () => !still && !calm.matches

    function draw(time) {
      const { width: w, height: h } = canvas
      const clock = moving() ? time : 4000
      const progress = previous ? Math.min(1, (time - fadeStart) / FADE) : 1
      if (progress < 1) {
        compose(ctx, previous, w, h, clock, unit)
        ctx.globalAlpha = progress
        const top = makeCanvas(w, h)
        compose(top.getContext('2d'), current, w, h, clock, unit)
        ctx.drawImage(top, 0, 0)
        ctx.globalAlpha = 1
      } else {
        previous = null
        compose(ctx, current, w, h, clock, unit)
      }
      grain ||= grainTile(makeCanvas)
      ctx.fillStyle = ctx.createPattern(grain, 'repeat')
      ctx.fillRect(0, 0, w, h)
    }

    function tick(time) {
      frame = 0
      if (!visible || !current) return
      if (time - last >= FRAME - 2) {
        last = time
        draw(time)
      }
      if (moving() || previous) frame = requestAnimationFrame(tick)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(tick) }

    function show(next, crossFade) {
      if (!visible || !canvas.width) return
      previous = crossFade && current && !calm.matches ? current : null
      fadeStart = performance.now()
      current = paintLayers(next, canvas.width, canvas.height, unit)
      last = 0
      schedule()
    }
    painter.current = show

    function resize() {
      const box = canvas.getBoundingClientRect()
      unit = Math.min(window.devicePixelRatio || 1, box.width > 700 ? 1.5 : 2)
      const w = Math.round(box.width * unit)
      const h = Math.round(box.height * unit)
      if (!w || !h || (w === canvas.width && h === canvas.height && current)) return
      canvas.width = w
      canvas.height = h
      current = null // painted for the old size; while out of view, show() doesn't replace it
      show(latest.current, false)
    }
    const sizes = new ResizeObserver(resize)
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible) return
      if (current?.scene === latest.current) schedule()
      else { current = null; resize() }
    }, { rootMargin: '120px' })
    sizes.observe(canvas)
    sight.observe(canvas)
    calm.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      sight.disconnect()
      calm.removeEventListener('change', schedule)
      painter.current = null
    }
  }, [still])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    painter.current?.(scene, fade)
  }, [scene, fade])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn('block h-full w-full', className)}
      style={{ background: `linear-gradient(${scene.sky.join(',')},${scene.water})` }}
    />
  )
}
