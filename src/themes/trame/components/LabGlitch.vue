<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { ASM_PIPELINE, BNE_WINDOW, CALIBRATION, glitchOutcome } from '../../../core/lab-math.js'
import { dot, useCanvas } from '../canvas.js'
import { NIGHT, ink } from '../inks.js'
import { clamp, easeInOut, mix, noise, still } from '../motion.js'
import { string } from '../sound.js'
import { num, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * L'alimentation d'une puce, en colonnes de pastilles. L'impulsion y creuse un trou ;
 * bien placé dans la fenêtre de décodage, il fait sauter l'instruction BNE.
 */
const SPAN = 400 // nanosecondes affichées
const RAIL = 3.3 // volts
const offset = ref(110)
const width = ref(25)
const volt = ref(1.2)

const state = computed(() => {
  const { brownout, success } = glitchOutcome({ offset: offset.value, width: width.value, volt: volt.value })
  return success ? 'success' : brownout ? 'brownout' : 'miss'
})
const verdict = computed(() => t(`lab.glitch.${state.value}`))

const canvas = ref(null)
function draw(ctx, { w, h, now, still: frozen }) {
  const size = w < 520 ? 7 : 10
  const cols = Math.floor(w / size)
  const wave = 26
  const rows = Math.floor((h - wave) / size)
  const live = { night: [], key: [], ghost: [] }
  for (let x = 0; x < cols; x++) {
    const ns = ((x + 0.5) / cols) * SPAN
    const dip = volt.value * Math.exp(-(((ns - offset.value) / (width.value * 0.62)) ** 2))
    const hum = frozen ? 0 : (noise(x * 7 + Math.floor(now / 90) * 131) - 0.5) * 0.07
    const level = clamp((RAIL - dip + hum) / RAIL) * rows
    const inside = ns >= BNE_WINDOW.start && ns <= BNE_WINDOW.end
    for (let y = 0; y < rows; y++) {
      const fill = clamp(level - y)
      const cy = (rows - y - 0.5) * size
      if (fill > 0.04) live[inside ? 'key' : 'night'].push([(x + 0.5) * size, cy, size * 0.44 * Math.sqrt(fill)])
      else live.ghost.push([(x + 0.5) * size, cy, 1])
    }
  }
  for (const [group, color, alpha] of [
    ['ghost', NIGHT, 0.45],
    ['night', NIGHT, 1],
    ['key', ink.value.key, 1],
  ]) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.beginPath()
    for (const [x, y, r] of live[group]) dot(ctx, x, y, r)
    ctx.fill()
  }
  // Horloge à 40 MHz : une période toutes les 25 ns
  ctx.globalAlpha = 1
  ctx.strokeStyle = NIGHT
  ctx.lineWidth = 1.5
  ctx.beginPath()
  const [low, high] = [h - 2, h - 15]
  for (let ns = 0; ns < SPAN; ns += 25) {
    const [a, b, c] = [ns, ns + 12.5, ns + 25].map((v) => (v / SPAN) * cols * size)
    ctx.moveTo(a, low)
    ctx.lineTo(a, high)
    ctx.lineTo(b, high)
    ctx.lineTo(b, low)
    ctx.lineTo(c, low)
  }
  ctx.stroke()
  return !frozen
}
const toile = useCanvas(canvas, draw, { every: 85 })
watch([offset, width, volt], () => toile.wake())
watch(state, (value) => value === 'success' && [7, 9, 11, 14].forEach((n, i) => ring(n, i * 0.07)))
let asked = false
const ring = (n, at) => asked && string(n, { at })

/* ---------- Réglages ---------- */
let raf = 0
function calibrate() {
  asked = true
  cancelAnimationFrame(raf)
  const from = { offset: offset.value, width: width.value, volt: volt.value }
  const start = performance.now()
  const step = (now) => {
    const k = still.value ? 1 : easeInOut(clamp((now - start) / 900))
    offset.value = Math.round(mix(from.offset, CALIBRATION.offset, k))
    width.value = Math.round(mix(from.width, CALIBRATION.width, k))
    volt.value = Math.round(mix(from.volt, CALIBRATION.volt, k) * 100) / 100
    if (k < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}
onBeforeUnmount(() => cancelAnimationFrame(raf))
function drag(event) {
  if (event.type === 'pointermove' && !event.buttons && event.pointerType !== 'touch') return
  asked = false
  cancelAnimationFrame(raf)
  const box = canvas.value.getBoundingClientRect()
  offset.value = Math.round(clamp(((event.clientX - box.left) / box.width) * SPAN, 50, 300))
  volt.value = Math.round(clamp(((event.clientY - box.top) / box.height) * RAIL, 0.5, 2.8) * 20) / 20
}
const at = (ns) => `${(ns / SPAN) * 100}%`
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-lab__title">{{ t('lab.glitch.title') }}</h3>
      <RichText tag="p" :text="t('lab.glitch.text')" />
      <Slider v-model="offset" :label="t('lab.glitch.offset')" :min="50" :max="300" :value="`${num(offset)} ns`" />
      <Slider v-model="width" :label="t('lab.glitch.width')" :min="5" :max="90" :value="`${num(width)} ns`" />
      <Slider v-model="volt" :label="t('lab.glitch.volt')" :min="0.5" :max="2.8" :step="0.05" :value="`${num(volt, 2)} V`" />
      <ol class="tr-asm" :class="`is-${state}`">
        <li v-for="line in ASM_PIPELINE" :key="line.addr" :class="`is-${line.op.toLowerCase()}`">
          <span class="tr-soft">{{ line.addr }}</span
          ><b>{{ line.op }}</b
          ><span>{{ line.arg }}</span>
        </li>
      </ol>
    </div>

    <div class="tr-lab__main">
      <div class="tr-scope">
        <p class="tr-label" :style="{ left: at(BNE_WINDOW.start) }">{{ t('lab.glitch.window') }}, {{ BNE_WINDOW.start }}–{{ BNE_WINDOW.end }} ns</p>
        <canvas
          ref="canvas"
          class="tr-lab__canvas is-drag"
          role="img"
          :aria-label="t('lab.glitch.chart', { t: offset, w: width })"
          @pointerdown="drag"
          @pointermove="drag"
        />
        <p class="tr-scope__axis tr-label"><span>0 ns</span><span>{{ t('lab.glitch.clock') }}, 40 MHz</span><span>{{ SPAN }} ns</span></p>
      </div>
      <div class="tr-lab__verdict is-word">
        <p role="status">
          <strong class="tr-big tr-big--word">{{ verdict[0] }}</strong> <span class="tr-voice">{{ verdict[1] }}</span>
        </p>
        <button type="button" class="tr-btn" @click="calibrate">{{ t('lab.glitch.calibrate') }}</button>
      </div>
    </div>
  </div>
</template>

<style>
.tr-scope > p:first-child {
  position: relative;
  width: max-content;
  max-width: 56%;
  margin-bottom: 6px;
  padding-left: 7px;
  border-left: 3px solid var(--tr-key);
}
.tr-scope__axis {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
}
.tr-asm {
  display: grid;
  font: 500 13px/1 var(--tr-mono);
  font-stretch: 87.5%;
}
.tr-asm li {
  position: relative;
  display: grid;
  grid-template-columns: 11ch 5ch 1fr;
  gap: 8px;
  padding: 9px 10px;
  border-top: 1px solid var(--tr-line);
  transition:
    background-color 0.25s,
    color 0.25s;
}
.tr-asm.is-success .is-bne {
  background: var(--tr-key);
  color: #fff;
  text-decoration: line-through;
}
.tr-asm.is-success .is-bne .tr-soft {
  color: inherit;
}
.tr-asm.is-success li:last-child,
.tr-asm:not(.is-success) .is-bne {
  background: var(--tr-night);
  color: var(--tr-paper);
}
.tr-asm.is-success li:last-child .tr-soft,
.tr-asm:not(.is-success) .is-bne .tr-soft {
  color: #a3a8b0;
}
.tr-asm:not(.is-success) li:last-child {
  opacity: 0.55;
}
</style>
