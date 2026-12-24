<script setup>
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { dot, useCanvas } from '../canvas.js'
import { matrix } from '../glyphs.js'
import { PAPER } from '../inks.js'
import { still } from '../motion.js'

/**
 * Des chiffres en pastilles : une matrice éteinte où les fils de la bande viennent se poser.
 * Le pointeur repousse les pastilles, qui reviennent comme sur des ressorts.
 */
const props = defineProps({ text: { type: String, required: true } })
const { stage } = inject('trame')
const canvas = ref(null)
const { cols, rows, cells } = matrix(props.text)
const lit = cells.filter((c) => c[2]).map(([x, y]) => ({ x, y, dx: 0, dy: 0, vx: 0, vy: 0 }))
const hand = { on: false, x: 0, y: 0 }

const pitch = () => Math.min(toile.view.w / cols, toile.view.h / rows)
/** Place et rayon de la pastille n, dans la toile */
function cell(n) {
  const p = pitch()
  const c = lit[n % lit.length]
  return { x: (c.x + 0.5) * p, y: (c.y + 0.5) * p, r: p * 0.46 }
}

function draw(ctx, { dt, still: frozen }) {
  const p = pitch()
  ctx.fillStyle = PAPER
  ctx.globalAlpha = 0.34
  ctx.beginPath()
  for (const [x, y, on] of cells) if (!on) dot(ctx, (x + 0.5) * p, (y + 0.5) * p, Math.max(1, p * 0.055))
  ctx.fill()
  if (!frozen && !stage.landed()) return false
  ctx.globalAlpha = 1
  ctx.beginPath()
  let busy = false
  lit.forEach((c, n) => {
    const { x, y, r } = cell(n)
    let [ax, ay] = [-c.dx * 130, -c.dy * 130]
    if (hand.on) {
      const [ex, ey] = [x + c.dx - hand.x, y + c.dy - hand.y]
      const d = Math.hypot(ex, ey) || 1
      const force = Math.exp(-((d / (p * 1.7)) ** 2)) * p * 95
      ax += (ex / d) * force
      ay += (ey / d) * force
    }
    c.vx = (c.vx + ax * dt) * Math.exp(-dt * 7)
    c.vy = (c.vy + ay * dt) * Math.exp(-dt * 7)
    c.dx += c.vx * dt
    c.dy += c.vy * dt
    if (Math.abs(c.vx) + Math.abs(c.vy) > 0.4 || Math.abs(c.dx) + Math.abs(c.dy) > 0.2) busy = true
    dot(ctx, x + c.dx, y + c.dy, r)
  })
  ctx.fill()
  return busy || hand.on
}
const toile = useCanvas(canvas, draw)

function move(event) {
  if (still.value) return
  const box = canvas.value.getBoundingClientRect()
  Object.assign(hand, { on: true, x: event.clientX - box.left, y: event.clientY - box.top })
  toile.wake()
}
function leave() {
  hand.on = false
  toile.wake()
}

onMounted(() => (stage.digits = { canvas, cell, count: lit.length, wake: () => toile.wake() }))
onBeforeUnmount(() => (stage.digits = null))
</script>

<template>
  <canvas
    ref="canvas"
    class="tr-digits"
    :style="{ aspectRatio: `${cols} / ${rows}` }"
    aria-hidden="true"
    @pointermove="move"
    @pointerleave="leave"
    @pointercancel="leave"
  />
</template>

<style>
.tr-digits {
  display: block;
  width: 100%;
  touch-action: pan-y;
}
</style>
