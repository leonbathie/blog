<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { WEIBULL_PRESETS, availability, survival } from '../../../core/lab-math.js'
import { dot, useCanvas } from '../canvas.js'
import { NIGHT, ink } from '../inks.js'
import { clamp, still } from '../motion.js'
import { tick } from '../sound.js'
import { num, pct, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * Cent machines, cent fils : chaque fil a la longueur d'une vie de machine et finit
 * par une pastille, la panne. Rangés du plus court au plus long, les cent bouts
 * dessinent exactement la courbe de survie R(t).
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

/** Vie de la machine i : le quantile (i + ½) / 100 de la loi de Weibull */
const lives = computed(() => Array.from({ length: N }, (_, i) => eta.value * (-Math.log(1 - (i + 0.5) / N)) ** (1 / beta.value)))
const alive = computed(() => Math.round(survival(hours.value, eta.value, beta.value) * N))
const regime = computed(() => (beta.value < 0.95 ? 'infant' : beta.value > 1.15 ? 'wear' : 'random'))

/* ---------- Dessin ---------- */
const canvas = ref(null)
let drawn = []
function draw(ctx, { w, h, dt, still: frozen }) {
  const at = (hours.value / SPAN) * w
  const pitch = h / N
  let busy = false
  if (!drawn.length) drawn = lives.value.map(() => 0)
  lives.value.forEach((life, i) => {
    const goal = Math.min(life / SPAN, 1.05) * w
    drawn[i] += (goal - drawn[i]) * (frozen ? 1 : Math.min(1, dt * 7))
    if (Math.abs(goal - drawn[i]) > 0.4) busy = true
  })
  const thick = Math.max(1, pitch * 0.42)
  const row = (i) => (i + 0.5) * pitch
  ctx.fillStyle = NIGHT
  drawn.forEach((end, i) => {
    const dead = end < at
    ctx.globalAlpha = dead ? 0.3 : 1
    ctx.fillRect(0, row(i) - thick / 2, Math.min(end, at), thick)
    if (dead) return
    ctx.globalAlpha = 0.16
    ctx.fillRect(at, row(i) - thick / 2, end - at, thick)
  })
  const r = clamp(pitch * 0.62, 1.6, 4)
  ctx.globalAlpha = 1
  ctx.beginPath()
  drawn.forEach((end, i) => end < at && dot(ctx, end, row(i), r))
  ctx.fill()
  ctx.globalAlpha = 0.34
  ctx.beginPath()
  drawn.forEach((end, i) => end >= at && end < w && dot(ctx, end, row(i), r * 0.8))
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = ink.value.key
  ctx.fillRect(at - 1.5, 0, 3, h)
  ctx.fillRect(at - 6, 0, 12, 12)
  ctx.beginPath()
  drawn.forEach((end, i) => end >= at && dot(ctx, at, row(i), r * 1.15))
  ctx.fill()
  return busy
}
const toile = useCanvas(canvas, draw)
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
  if (event.type === 'pointermove' && !event.buttons && event.pointerType !== 'touch') return
  stop()
  const box = canvas.value.getBoundingClientRect()
  hours.value = Math.round(clamp((event.clientX - box.left) / box.width) * SPAN)
}
const shown = computed(() => num(Math.round(hours.value)))
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-lab__title">{{ t('lab.weibull.title') }}</h3>
      <RichText tag="p" :text="t('lab.weibull.text')" />
      <div class="tr-seg" role="group">
        <button v-for="(p, i) in [wear, plan]" :key="i" type="button" :aria-pressed="isOn(p)" @click="load(p)">{{ t('lab.weibull.presets')[i] }}</button>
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
          <strong class="tr-big tr-num">{{ alive }}</strong> <span class="tr-voice">{{ t('lab.weibull.alive', { n: shown }) }}</span>
        </p>
        <button type="button" class="tr-btn" @click="run">{{ t(running ? 'lab.weibull.stop' : 'lab.weibull.run') }}</button>
      </div>
      <dl class="tr-facts tr-label">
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
