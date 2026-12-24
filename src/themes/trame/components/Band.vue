<script setup>
import { computed, ref, watch } from 'vue'
import { useCanvas } from '../canvas.js'
import { ASH, NIGHT, PAPER, ink } from '../inks.js'
import { holds, plain, weave } from '../loom.js'
import { clamp, easeOut, mix, still } from '../motion.js'
import { pluck } from '../sound.js'

/**
 * La bande tissée : un fil pour quelques mots, dans l'ordre du texte.
 * Elle ondule, s'écarte sous le pointeur, et chaque fil touché vibre comme une corde.
 */
const props = defineProps({
  /** Articles dans l'ordre de la bande */
  articles: { type: Array, required: true },
  /** Mot cherché : ses fils ressortent, les autres s'effacent */
  query: { type: String, default: '' },
  /** Adresse du seul article à montrer (survol de l'axe) */
  only: { type: String, default: '' },
  /** Tête de lecture, de 0 à 1 */
  head: { type: Number, default: null },
  night: Boolean,
  cloth: Boolean,
  /** Un fil tous les `pitch` pixels environ */
  pitch: { type: Number, default: 6.4 },
  /** Vrai quand les fils se sont envolés : une autre toile les dessine */
  away: { type: Function, default: null },
})
const emit = defineEmits(['touch', 'leave', 'pick', 'woven'])

const canvas = ref(null)
let web = { bars: [], segments: [], per: 1, total: 0 }
/** Par fil : `lit` visible, `up` allongé, `amp` vibration */
let state = []
let born = 0
const hand = { on: false, k: 0, x: 0, to: 0, over: -1 }
const needle = computed(() => plain(props.query.trim()))

function restring() {
  const { w } = toile.view
  if (!w) return
  const pitch = w < 700 ? props.pitch * 0.76 : props.pitch
  web = weave(props.articles, w, { pitch, gap: pitch * 0.38, join: w < 700 ? 7 : 11 })
  state = web.bars.map(() => ({ lit: 1, up: 0, amp: 0 }))
  hand.over = -1
  aim()
  emit('woven', web)
  toile.wake()
}

/** Pose sur chaque fil sa cible : cherché, écarté ou au repos */
function aim() {
  web.bars.forEach((bar, i) => {
    const found = needle.value.length > 1 ? holds(bar, needle.value) : null
    const kept = !props.only || bar.article.slug === props.only
    state[i].goal = (found ?? true) && kept ? 1 : 0
    state[i].tall = found && kept ? 1 : 0
  })
  toile.wake()
}

const tone = (bar) => {
  if (!props.night) {
    if (bar.kind === 'math') return ink.value.signal
    if (bar.article.category === 'security') return NIGHT
    if (bar.article.category === 'industrial') return bar.over ? ASH : ink.value.key
    return ink.value.key
  }
  if (bar.kind === 'math') return ink.value.signal
  if (bar.article.category === 'security') return PAPER
  if (bar.article.category === 'industrial') return bar.over ? ASH : ink.value.night
  return ink.value.night
}

/** Où se trouve le fil i à cet instant : { x, y, w, h }, x au milieu */
function shape(i, now) {
  const bar = web.bars[i]
  const s = state[i]
  const h = toile.view.h
  const full = bar.kind === 'title' || bar.kind === 'code'
  const pad = props.cloth ? h * 0.08 : 0
  const seam = Math.max(1.5, h * 0.016)
  let x = bar.x + bar.w / 2
  let top = full || bar.over ? pad : h / 2 + seam
  let bottom = full || !bar.over ? h - pad : h / 2 - seam
  if (props.cloth) {
    const t = still.value ? 2.4 : now * 0.0009
    const a = h * 0.036
    top += (Math.sin(x * 0.0049 + t) + Math.sin(x * 0.0117 - t * 1.7) * 0.5) * a
    bottom += (Math.sin(x * 0.0049 + t + 0.8) + Math.sin(x * 0.0117 - t * 1.7 + 0.5) * 0.5) * a
  }
  if (hand.k > 0.01) {
    const d = x - hand.x
    const press = hand.k * Math.exp(-(d * d) / 3600)
    x += Math.tanh(d / 14) * press * 10
    top -= press * h * 0.05
    bottom += press * h * 0.05
  }
  if (s.amp > 0.01) x += Math.sin(now * 0.09 + i) * s.amp * 3.4
  top -= s.up * h * 0.05
  bottom += s.up * h * 0.05
  return { x, y: (top + bottom) / 2, w: bar.w * (1 + s.up * 0.25), h: Math.max(1, bottom - top) }
}

/** Abscisse d'un mot, donné par sa place dans le texte (0 à 1) */
function xAt(k) {
  const at = clamp(k) * web.total
  let before = 0
  for (const bar of web.bars) {
    const n = bar.to - bar.from
    if (before + n >= at) return bar.x + bar.w * clamp((at - before) / n)
    before += n
  }
  return toile.view.w
}

function draw(ctx, { now, dt, w, h }) {
  if (props.away?.()) return true
  if (!born) born = now
  hand.k += ((hand.on && !still.value ? 1 : 0) - hand.k) * Math.min(1, dt * 9)
  hand.x += (hand.to - hand.x) * Math.min(1, dt * 24)
  let busy = props.cloth || hand.k > 0.01
  const head = props.head === null ? null : xAt(props.head)
  web.bars.forEach((bar, i) => {
    const s = state[i]
    const speed = still.value ? 1 : Math.min(1, dt * 10)
    s.lit += (s.goal - s.lit) * speed
    s.up += (s.tall - s.up) * speed
    s.amp *= Math.exp(-dt * 4.2)
    if (Math.abs(s.goal - s.lit) > 0.01 || s.amp > 0.01) busy = true
    const grow = still.value ? 1 : easeOut(clamp((now - born - (bar.x / w) * 620) / 460))
    if (grow < 1) busy = true
    const { x, y, w: thick, h: tall } = shape(i, now)
    const ahead = head !== null && bar.x + bar.w / 2 > head
    ctx.globalAlpha = mix(props.night ? 0.2 : 0.13, 1, s.lit) * (ahead ? 0.32 : 1)
    ctx.fillStyle = tone(bar)
    ctx.fillRect(x - thick / 2, y - (tall * grow) / 2, thick, tall * grow)
  })
  if (head !== null) {
    ctx.globalAlpha = 1
    ctx.fillStyle = props.night ? ink.value.night : ink.value.key
    ctx.fillRect(head - 1, 0, 2, h)
    ctx.fillRect(head - 4, 0, 8, 8)
  }
  return busy
}

const toile = useCanvas(canvas, draw, { resized: restring })
watch(() => [props.articles, props.pitch], restring)
watch([needle, () => props.only], aim)
watch(() => props.head, () => toile.wake())

/* ---------- Pointeur ---------- */
function nearest(x, y) {
  let best = -1
  let gap = Infinity
  const upper = y < toile.view.h / 2
  web.bars.forEach((bar, i) => {
    const full = bar.kind === 'title' || bar.kind === 'code'
    const d = Math.abs(bar.x + bar.w / 2 - x) + (full || bar.over === upper ? 0 : 7)
    if (d < gap) [best, gap] = [i, d]
  })
  return best
}
function move(event) {
  const box = canvas.value.getBoundingClientRect()
  const x = event.clientX - box.left
  const i = nearest(x, event.clientY - box.top)
  if (i < 0) return
  hand.to = x
  if (!hand.on) [hand.on, hand.x] = [true, x]
  if (i !== hand.over) {
    // Tous les fils traversés vibrent, comme les cordes sous la main.
    const step = Math.sign(i - hand.over)
    const from = hand.over < 0 || Math.abs(i - hand.over) > 14 ? i : hand.over + step
    for (let j = from; j !== i + step; j += step) {
      state[j].amp = 1
      if (j === i || (i - j) % 3 === 0) pluck(web.bars[j].words[0].text.length + (web.bars[j].over ? 7 : 0))
    }
    hand.over = i
    const bar = web.bars[i]
    emit('touch', { bar, x: bar.x + bar.w / 2, width: toile.view.w })
  }
  toile.wake()
}
function leave() {
  hand.on = false
  hand.over = -1
  emit('leave')
  toile.wake()
}
function pick(event) {
  move(event)
  if (hand.over >= 0) emit('pick', web.bars[hand.over])
}

defineExpose({
  canvas,
  shape,
  tone,
  xAt,
  bars: () => web.bars,
  wake: () => toile.wake(),
  /** La bande est déjà déployée : pas d'animation d'entrée */
  settle: () => (born = 1),
})
</script>

<template>
  <canvas
    ref="canvas"
    class="tr-band"
    aria-hidden="true"
    @pointermove="move"
    @pointerdown="move"
    @pointerleave="leave"
    @pointercancel="leave"
    @click="pick"
  />
</template>

<style>
.tr-band {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
}
</style>
