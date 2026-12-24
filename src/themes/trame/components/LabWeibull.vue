<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { WEIBULL_PRESETS, availability, survival } from '../../../core/lab-math.js'
import { useCanvas } from '../canvas.js'
import { dye } from '../dyes.js'
import { clamp, noise, still } from '../motion.js'
import { tick } from '../sound.js'
import { num, pct, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * Cent machines, cent fils de chaîne : le temps descend, et chaque fil casse à la date de panne
 * de sa machine. Rangés du plus solide au plus fragile, leurs bouts dessinent la courbe de
 * survie R(t). Le fil de trame, à l'heure choisie, ne tient que sur les fils encore entiers.
 */
const N = 100
const SPAN = 300 // heures affichées
const [wear, plan] = WEIBULL_PRESETS
const eta = ref(wear.eta)
const beta = ref(wear.beta)
const mttr = ref(wear.mttr)
const hours = ref(wear.mission)

function load(p) {
  stop()
  Object.entries({ eta, beta, mttr }).forEach(([key, value]) => (value.value = p[key]))
  hours.value = p.mission
}
const isOn = (p) => eta.value === p.eta && beta.value === p.beta && mttr.value === p.mttr

/** Vie de la machine i, de la plus longue à la plus courte : un quantile de la loi de Weibull */
const lives = computed(() => Array.from({ length: N }, (_, i) => eta.value * (-Math.log(1 - (N - i - 0.5) / N)) ** (1 / beta.value)))
const alive = computed(() => Math.round(survival(hours.value, eta.value, beta.value) * N))
const regime = computed(() => (beta.value < 0.95 ? 'infant' : beta.value > 1.15 ? 'wear' : 'random'))

/* ---------- Dessin ---------- */
const canvas = ref(null)
const BEAM = 12
let drawn = []
let level = -1
function draw(ctx, { w, h, dt, now, still: frozen }) {
  const room = h - BEAM
  const pitch = w / N
  const thick = Math.max(1.6, pitch * 0.44)
  const ease = frozen ? 1 : Math.min(1, dt * 7)
  const time = frozen ? 0 : now / 1000
  if (!drawn.length) drawn = lives.value.map(() => 0)
  if (level < 0) level = 0
  level += ((hours.value / SPAN) * room - level) * (frozen || running.value ? 1 : Math.min(1, dt * 16))
  const { dark, mid, gold, red, deep } = dye.value
  const place = (i) => (i + 0.5) * pitch
  ctx.lineCap = 'round'
  lives.value.forEach((life, i) => {
    drawn[i] += (Math.min(life / SPAN, 1.06) * room - drawn[i]) * ease
    const end = drawn[i]
    const x = place(i)
    const broken = end < level
    // Un fil cassé se balance ; un fil entier reste tendu
    const swing = broken ? Math.sin(time * 1.6 + i * 0.7) * 3.4 + (noise(i * 3) - 0.5) * 5 : 0
    ctx.strokeStyle = broken ? mid : dark
    ctx.globalAlpha = broken ? 0.5 : 1
    ctx.lineWidth = thick
    ctx.beginPath()
    ctx.moveTo(x, BEAM)
    ctx.quadraticCurveTo(x, BEAM + end * 0.6, x + swing, BEAM + end)
    ctx.stroke()
    if (end > room || end < 3) return
    // Le bout s'effiloche
    ctx.globalAlpha = 1
    ctx.strokeStyle = broken ? red : dark
    ctx.lineWidth = 1.1
    ctx.beginPath()
    for (const side of [-1, 0, 1]) {
      ctx.moveTo(x + swing, BEAM + end - 1)
      ctx.lineTo(x + swing + side * pitch * 0.42, BEAM + end + 6 + (side ? 0 : 3))
    }
    ctx.stroke()
  })
  // La trame, à l'heure choisie : dessus, dessous, tant qu'il reste des fils
  const y = BEAM + level
  const held = drawn.filter((end) => end >= level).length
  ctx.globalAlpha = 1
  ctx.strokeStyle = gold
  ctx.lineWidth = 9
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(0, y)
  ctx.lineTo(held * pitch, y)
  const loose = Math.max(0, w - held * pitch)
  ctx.quadraticCurveTo(held * pitch + Math.min(34, loose), y, held * pitch + Math.min(38, loose), Math.min(h, y + 46))
  ctx.stroke()
  ctx.strokeStyle = dark
  ctx.lineWidth = thick
  ctx.beginPath()
  for (let i = 0; i < held; i += 2) {
    ctx.moveTo(place(i), y - 5)
    ctx.lineTo(place(i), y + 5)
  }
  ctx.stroke()
  ctx.fillStyle = deep
  ctx.fillRect(0, 0, w, BEAM)
  return true
}
const toile = useCanvas(canvas, draw, { every: () => (running.value ? 0 : 33) })
watch([lives, hours], () => toile.wake())

/* ---------- Temps qui passe ---------- */
const running = ref(false)
let raf = 0
let last = 0
function step(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
  last = now
  const before = alive.value
  hours.value = Math.min(SPAN, hours.value + dt * 46)
  if (alive.value < before) tick(420 + alive.value * 14)
  if (hours.value >= SPAN || !alive.value) return stop()
  raf = requestAnimationFrame(step)
}
function run() {
  if (running.value) return stop()
  if (still.value) return (hours.value = eta.value)
  hours.value = 0
  last = 0
  running.value = true
  raf = requestAnimationFrame(step)
}
function stop() {
  cancelAnimationFrame(raf)
  running.value = false
  hours.value = Math.round(hours.value)
}
onBeforeUnmount(() => cancelAnimationFrame(raf))

function drag(event) {
  if (event.type === 'pointermove' && !event.buttons) return
  stop()
  const box = canvas.value.getBoundingClientRect()
  hours.value = Math.round(clamp((event.clientY - box.top - BEAM) / (box.height - BEAM)) * SPAN)
}
const shown = computed(() => num(Math.round(hours.value)))
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-h2">{{ t('lab.weibull.title') }}</h3>
      <RichText tag="p" :text="t('lab.weibull.text')" />
      <div class="tr-seg" role="group">
        <button v-for="(p, i) in [wear, plan]" :key="i" type="button" :data-text="t('lab.weibull.presets')[i]" :aria-pressed="isOn(p)" @click="load(p)">
          {{ t('lab.weibull.presets')[i] }}
        </button>
      </div>
      <Slider v-model="eta" :label="t('lab.weibull.eta')" :min="30" :max="400" :value="t('lab.weibull.hours', { n: num(eta) })" />
      <Slider v-model="beta" :label="t('lab.weibull.beta')" :min="0.5" :max="3.5" :step="0.1" :value="num(beta, 1)" />
      <Slider v-model="mttr" :label="t('lab.weibull.mttr')" :min="0.5" :max="24" :step="0.5" :value="t('lab.weibull.hours', { n: num(mttr, 1) })" />
      <Slider v-model="hours" :label="t('lab.weibull.mission')" :min="0" :max="SPAN" :value="t('lab.weibull.hours', { n: shown })" @pointerdown="stop" />
    </div>

    <div class="tr-lab__main">
      <canvas
        ref="canvas"
        class="tr-lab__canvas is-drag"
        role="img"
        :aria-label="t('lab.weibull.chart', { n: alive, h: shown })"
        @pointerdown="drag"
        @pointermove="drag"
      />
      <div class="tr-lab__verdict">
        <p>
          <strong class="tr-lab__value tr-num">{{ alive }}</strong> <span>{{ t('lab.weibull.alive', { n: shown }) }}</span>
        </p>
        <button type="button" class="tr-btn" @click="run">{{ t(running ? 'lab.weibull.stop' : 'lab.weibull.run') }}</button>
      </div>
      <dl class="tr-facts">
        <div>
          <dt>{{ t('lab.weibull.availability') }}</dt>
          <dd>{{ pct(availability(eta, mttr), 1) }}</dd>
        </div>
        <div>
          <dt>{{ t('lab.weibull.regime') }}</dt>
          <dd>{{ t(`lab.weibull.regimes.${regime}`) }}</dd>
        </div>
      </dl>
    </div>
  </div>
</template>
