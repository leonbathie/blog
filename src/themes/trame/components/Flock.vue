<script setup>
import { inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { dot, useCanvas } from '../canvas.js'
import { matrix } from '../glyphs.js'
import { NIGHT, PAPER, blend, ink } from '../inks.js'
import { clamp, easeInOut, mix, noise, shuffled, smooth, still } from '../motion.js'
import { dakarTime, t } from '../text.js'

/**
 * L'envol. Les fils de la bande se replient en pastilles et partent former les
 * chiffres de la section suivante, au rythme du défilement (et retour).
 * À l'ouverture, le trajet inverse : l'heure de Dakar se défait et tisse la bande.
 *
 * Au passage d'un aplat à l'autre, chaque pastille change d'encre exactement sur la ligne.
 */
const props = defineProps({ intro: Boolean })
const emit = defineEmits(['done'])
const { stage } = inject('trame')
const canvas = ref(null)

/* ---------- Défilement : 0 en haut de page, 1 quand les chiffres sont en place ---------- */
function progress() {
  if (still.value) return 1
  const box = stage.digits?.canvas.value?.getBoundingClientRect()
  if (!box || !stage.band) return 1
  const travel = box.top + window.scrollY + box.height / 2 - window.innerHeight * 0.52
  return travel > 0 ? clamp(window.scrollY / travel) : 1
}

/** Un fil (k = 0) devient une pastille (k = 1) */
function morph(bar, spot, k, i) {
  const fold = smooth(0, 0.24, k)
  const move = easeInOut(clamp((k - 0.06) / 0.94))
  const [dx, dy] = [spot.x - bar.x, spot.y - bar.y]
  const far = Math.hypot(dx, dy) || 1
  const bend = (noise(i * 7 + 3) - 0.5) * Math.min(420, far * 0.7) * Math.sin(Math.PI * move)
  const small = 2.2 + noise(i * 5) * 5.4
  return {
    x: bar.x + dx * move - (dy / far) * bend,
    y: bar.y + dy * move + (dx / far) * bend,
    w: mix(bar.w, small * 2, fold),
    h: mix(bar.h, small * 2, fold),
    r: mix(small, spot.r, smooth(0.74, 1, k)),
    fold,
    color: bar.color,
    late: k > 0.93,
    i,
  }
}

function trace(ctx, shapes) {
  ctx.beginPath()
  for (const s of shapes) {
    if (s.fold >= 1) dot(ctx, s.x, s.y, s.r)
    else ctx.roundRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, (Math.min(s.w, s.h) / 2) * s.fold)
  }
  ctx.fill()
}
function paint(ctx, shapes, color) {
  const groups = new Map()
  for (const s of shapes) {
    const c = color(s)
    if (groups.has(c)) groups.get(c).push(s)
    else groups.set(c, [s])
  }
  for (const [c, group] of groups) {
    ctx.fillStyle = c
    trace(ctx, group)
  }
}
/** Peint les mêmes formes avec deux encres, séparées par une ligne horizontale */
function split(ctx, w, h, line, shapes, above, below) {
  const y = clamp(line, 0, h)
  for (const [top, height, color] of [
    [0, y, above],
    [y, h - y, below],
  ]) {
    if (height <= 0) continue
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, top, w, height)
    ctx.clip()
    paint(ctx, shapes, color)
    ctx.restore()
  }
}

/** Les fils de la bande, en coordonnées d'écran */
function threads(now) {
  const box = stage.band.canvas.getBoundingClientRect()
  return stage.band.bars().map((bar, i) => {
    const s = stage.band.shape(i, now)
    return { ...s, x: s.x + box.left, y: s.y + box.top, color: stage.band.tone(bar), order: bar.x / box.width }
  })
}
const own = (s) => s.color
const delay = (i, order) => 0.2 * noise(i * 3 + 5) + 0.16 * order

/* ---------- Ouverture ---------- */
const phase = ref(props.intro && !still.value ? 'show' : 'idle')
const time = dakarTime().slice(0, 5)
const face = matrix(time)
const leds = shuffled(
  face.cells.filter((c) => c[2]),
  4,
)
let start = 0
const LIT = 560
const HOLD = 1050
const FLY = 1350

function clockSpots(w, h) {
  const p = Math.min((w * 0.76) / face.cols, (h * 0.42) / face.rows, 58)
  const [left, top] = [(w - p * face.cols) / 2, (h - p * face.rows) / 2]
  return leds.map(([x, y]) => ({ x: left + (x + 0.5) * p, y: top + (y + 0.5) * p, r: p * 0.45 }))
}
function open(ctx, { w, h, now }) {
  if (!start) start = now
  const spots = clockSpots(w, h)
  if (phase.value === 'show') {
    ctx.fillStyle = NIGHT
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = PAPER
    ctx.beginPath()
    spots.forEach((s, i) => dot(ctx, s.x, s.y, s.r * smooth(0, 1, (now - start - (i / spots.length) * LIT) / 220)))
    ctx.fill()
    if (now - start > LIT + HOLD) takeOff()
    return true
  }
  const q = clamp((now - start) / FLY)
  if (q >= 1 || !stage.band) {
    finish()
    return false
  }
  // Le rideau obsidienne remonte ; les pastilles deviennent des fils en passant dessous.
  const line = h * (1 - easeInOut(smooth(0.12, 0.96, q)))
  ctx.fillStyle = NIGHT
  ctx.fillRect(0, 0, w, line)
  const shapes = threads(now).map((bar, i) => morph(bar, spots[i % spots.length], 1 - clamp((q - delay(i, bar.order)) / 0.64), i))
  split(ctx, w, h, line, shapes, () => PAPER, own)
  return true
}
function takeOff() {
  if (phase.value !== 'show') return
  phase.value = 'fly'
  start = 0
  toile.wake()
}
function finish() {
  if (phase.value === 'idle') return
  phase.value = 'idle'
  stage.band?.settle()
  emit('done')
}

/* ---------- Dessin ---------- */
function draw(ctx, view) {
  const p = progress()
  const flying = p > 0 && p < 1
  const opening = phase.value !== 'idle' && open(ctx, view)
  // Au repos, la toile plein écran disparaît : elle ne coûte plus rien à composer.
  canvas.value.style.visibility = opening || flying ? '' : 'hidden'
  if (opening || !flying) return opening
  const { w, h, now } = view
  const goal = stage.digits.canvas.value.getBoundingClientRect()
  const line = stage.digits.canvas.value.closest('[data-tone]').getBoundingClientRect().top
  const pale = blend(ink.value.key, PAPER, 0.55)
  const shapes = threads(now).map((bar, i) => {
    const spot = stage.digits.cell(i)
    return morph(bar, { x: goal.left + spot.x, y: goal.top + spot.y, r: spot.r }, clamp((p - delay(i, bar.order)) / 0.64), i)
  })
  split(ctx, w, h, line, shapes, own, (s) => {
    if (s.late) return PAPER
    if (s.color === ink.value.signal) return s.color
    return s.i % 4 === 0 ? pale : PAPER
  })
  return true
}
const toile = useCanvas(canvas, draw, { maxDpr: 1.5 })

// Tout se réveille dans la même image : aucun clignotement quand une toile passe le relais à l'autre.
function nudge() {
  toile.wake()
  stage.band?.wake()
  stage.digits?.wake()
}
const SKIP = ['wheel', 'touchmove', 'keydown']
onMounted(() => {
  stage.away = () => phase.value !== 'idle' || (!still.value && progress() > 0)
  stage.landed = () => phase.value === 'idle' && progress() >= 1
  window.addEventListener('scroll', nudge, { passive: true })
  for (const type of SKIP) window.addEventListener(type, takeOff, { passive: true })
  nudge()
})
onBeforeUnmount(() => {
  stage.away = () => false
  stage.landed = () => true
  window.removeEventListener('scroll', nudge)
  for (const type of SKIP) window.removeEventListener(type, takeOff)
  if (phase.value !== 'idle') emit('done')
})
</script>

<template>
  <div class="tr-flock" :class="{ 'is-open': phase !== 'idle', 'is-dark': phase === 'show' }">
    <canvas ref="canvas" aria-hidden="true" />
    <div v-if="phase === 'show'" class="tr-flock__intro" data-tone="night">
      <p class="tr-label" role="status">{{ t('intro.time') }}<span class="tr-hide"> {{ time }}</span></p>
      <button type="button" class="tr-btn tr-btn--line" @click="takeOff">{{ t('intro.skip') }}</button>
    </div>
  </div>
</template>

<style>
.tr-flock {
  position: fixed;
  z-index: 30;
  inset: 0;
  pointer-events: none;
}
.tr-flock canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.tr-flock.is-open {
  z-index: 90;
  pointer-events: auto;
}
.tr-flock.is-dark {
  background: var(--tr-night);
}
.tr-flock__intro {
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding: max(4vw, 16px);
}
.theme-trame .tr-flock__intro[data-tone] {
  background: transparent;
}
</style>
