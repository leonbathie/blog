<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCanvas } from '../canvas.js'
import { picture, tapestry } from '../draft.js'
import { clamp, onScroll, still } from '../motion.js'
import { createWaves } from '../waves.js'

/**
 * Une image tissée. Elle se tisse rang par rang à mesure qu'elle monte dans l'écran,
 * et ondule sous la main. Avec `hang`, elle pend : franges en bas, bords libres.
 */
const props = defineProps({
  src: { type: String, required: true },
  /** Autre cadrage pour un écran étroit */
  tall: { type: String, default: '' },
  alt: { type: String, required: true },
  caption: { type: String, default: '' },
  /** Disque en fil d'accent : [x, y, rayon], en fractions de la largeur de l'image */
  mark: { type: Array, default: null },
  focus: { type: Array, default: () => [0.5, 0.5] },
  thread: { type: Number, default: 4 },
  gamma: { type: Number, default: 1 },
  hang: Boolean,
})
const canvas = ref(null)
const small = window.matchMedia('(max-width: 720px)')
const narrow = ref(small.matches)
const sync = (event) => (narrow.value = event.matches)
onMounted(() => small.addEventListener('change', sync))
onBeforeUnmount(() => small.removeEventListener('change', sync))
const source = computed(() => (narrow.value && props.tall) || props.src)

const FRINGE = 9 // rangs
const waves = createWaves(48, 30)
let image = null
let card = null
let woven = 0
let busy = false

function rule({ w, h }, cloth) {
  if (!image) return
  const side = props.hang ? 3 : 0
  const cols = Math.round(w / props.thread) - side * 2 + (props.hang ? 0 : 8)
  const rows = Math.round(h / props.thread) - (props.hang ? FRINGE + 1 : -8)
  card = tapestry(image, cols, rows, { focus: props.focus, mark: props.mark, gamma: props.gamma })
  cloth.setCells(card)
}
function draw(cloth, { h, dpr, now, dt, still: frozen }) {
  if (!card) return false
  const box = canvas.value.getBoundingClientRect()
  const goal = frozen ? 1 : clamp((window.innerHeight * 0.94 - box.top) / Math.min(box.height * 1.02, window.innerHeight * 0.86))
  // Le métier avance avec la page, jamais à reculons
  woven = Math.max(woven, woven + (goal - woven) * Math.min(1, dt * 7))
  if (frozen) woven = 1
  if (waves.step(dt)) cloth.setWaves(waves.cols, waves.rows, waves.data)
  const thread = props.thread * dpr
  const start = props.hang ? 3 : -4
  cloth.draw({
    thread,
    focus: [start * thread, props.hang ? 0 : -4 * thread],
    origin: [0, 0],
    mesh: 72,
    fold: 0.3,
    time: frozen ? 3 : now / 1000,
    woven: woven > 0.997 ? 1e6 : woven * card.rows,
    fringe: props.hang ? FRINGE : 0,
  })
  busy = waves.isAlive() || Math.abs(goal - woven) > 0.004
  return h > 0
}
const toile = useCanvas(canvas, draw, { cloth: true, maxDpr: 1.75, resized: rule, every: () => (busy ? 0 : 33) })
onScroll(() => {
  busy = true
  toile.wake()
})
watch(
  source,
  async (src) => {
    try {
      const loaded = await picture(src)
      if (src !== source.value) return
      image = loaded
      toile.refit()
    } catch (error) {
      console.warn('[trame]', src, error.message)
    }
  },
  { immediate: true },
)

let from = null
function stroke(event) {
  const box = canvas.value.getBoundingClientRect()
  const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height]
  if (from) {
    const speed = Math.min(1, Math.hypot(x - from[0], y - from[1]) * 14)
    if (speed > 0.03) waves.push(x, y, -0.42 * speed, 2.2)
  }
  from = [x, y]
  busy = true
  toile.wake()
}
</script>

<template>
  <figure class="tr-tapestry" :class="{ 'is-hung': hang }">
    <canvas ref="canvas" role="img" :aria-label="alt" @pointermove="stroke" @pointerdown="stroke" @pointerleave="from = null" />
    <figcaption v-if="caption" class="tr-small">{{ caption }}</figcaption>
  </figure>
</template>

<style>
.tr-tapestry {
  position: relative;
}
.tr-tapestry canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
}
.tr-tapestry figcaption {
  margin-top: 10px;
}
</style>
