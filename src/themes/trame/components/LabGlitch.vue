<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { ASM_PIPELINE, BNE_WINDOW, CALIBRATION, glitchOutcome } from '../../../core/lab-math.js'
import { useCanvas } from '../canvas.js'
import { dye } from '../dyes.js'
import { clamp, easeInOut, mix, noise, still } from '../motion.js'
import { string } from '../sound.js'
import { num, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * L'alimentation d'une puce, tissée : un fil de chaîne toutes les quelques nanosecondes, haut
 * comme la tension. L'impulsion tire les fils vers le bas ; si elle tombe pendant le décodage
 * de BNE (fils d'accent), l'instruction saute.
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
  const size = w < 520 ? 6 : 8
  const cols = Math.floor(w / size)
  const wave = 30
  const room = h - wave
  const rows = Math.floor(room / size)
  const { dark, mid, gold, deep } = dye.value
  const level = (ns) => {
    const dip = volt.value * Math.exp(-(((ns - offset.value) / (width.value * 0.62)) ** 2))
    const hum = frozen ? 0 : (noise(Math.round(ns) * 7 + Math.floor(now / 90) * 131) - 0.5) * 0.05
    return clamp((RAIL - dip + hum) / RAIL)
  }
  for (let x = 0; x < cols; x++) {
    const ns = ((x + 0.5) / cols) * SPAN
    const inside = ns >= BNE_WINDOW.start && ns <= BNE_WINDOW.end
    const top = room * (1 - level(ns) * 0.97)
    const cx = (x + 0.5) * size
    // Le fil de chaîne monte jusqu'à la tension ; au-dessus, il n'en reste que la trace
    ctx.fillStyle = dark
    ctx.globalAlpha = 0.2
    ctx.fillRect(cx - 0.5, 0, 1, top)
    ctx.globalAlpha = 1
    ctx.fillStyle = inside ? gold : x % 6 < 2 ? mid : deep
    ctx.fillRect(cx - size * 0.41, top, size * 0.82, room - top)
    // La trame passe dessus un fil sur deux
    ctx.fillStyle = inside ? dark : dye.value.light
    ctx.globalAlpha = inside ? 0.24 : 0.36
    for (let y = 0; y < rows; y++) {
      const cy = room - (y + 1) * size
      if (cy > top && (x + y) % 2) ctx.fillRect(cx - size * 0.41, cy + size * 0.2, size * 0.82, size * 0.42)
    }
  }
  // Horloge à 40 MHz : une période toutes les 25 ns, comme un fil qui passe dessus puis dessous
  ctx.globalAlpha = 1
  ctx.strokeStyle = dark
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const [low, high] = [h - 4, h - 18]
  const at = (ns) => (ns / SPAN) * cols * size
  for (let ns = 0; ns < SPAN; ns += 25) {
    if (!ns) ctx.moveTo(0, low)
    ctx.lineTo(at(ns + 3), high)
    ctx.lineTo(at(ns + 10), high)
    ctx.lineTo(at(ns + 14), low)
    ctx.lineTo(at(ns + 25), low)
  }
  ctx.stroke()
  return !frozen
}
const toile = useCanvas(canvas, draw, { every: () => 85 })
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
      <h3 class="tr-h2">{{ t('lab.glitch.title') }}</h3>
      <RichText tag="p" :text="t('lab.glitch.text')" />
      <Slider v-model="offset" :label="t('lab.glitch.offset')" :min="50" :max="300" :value="`${num(offset)} ns`" />
      <Slider v-model="width" :label="t('lab.glitch.width')" :min="5" :max="90" :value="`${num(width)} ns`" />
      <Slider v-model="volt" :label="t('lab.glitch.volt')" :min="0.5" :max="2.8" :step="0.05" :value="`${num(volt, 2)} V`" />
      <ol class="tr-asm" :class="`is-${state}`">
        <li v-for="line in ASM_PIPELINE" :key="line.addr" :class="`is-${line.op.toLowerCase()}`">
          <span>{{ line.addr }}</span
          ><b>{{ line.op }}</b
          ><span>{{ line.arg }}</span>
        </li>
      </ol>
    </div>

    <div class="tr-lab__main">
      <div class="tr-scope">
        <p :style="{ marginLeft: at(BNE_WINDOW.start) }">{{ t('lab.glitch.window') }}, {{ BNE_WINDOW.start }}–{{ BNE_WINDOW.end }} ns</p>
        <canvas
          ref="canvas"
          class="tr-lab__canvas is-drag"
          role="img"
          :aria-label="t('lab.glitch.chart', { t: offset, w: width })"
          @pointerdown="drag"
          @pointermove="drag"
        />
        <p class="tr-scope__axis tr-small"><span>0 ns</span><span>{{ t('lab.glitch.clock') }}, 40 MHz</span><span>{{ SPAN }} ns</span></p>
      </div>
      <div class="tr-lab__verdict">
        <p role="status">
          <strong class="tr-lab__value is-word">{{ verdict[0] }}</strong> <span>{{ verdict[1] }}</span>
        </p>
        <button type="button" class="tr-btn" @click="calibrate">{{ t('lab.glitch.calibrate') }}</button>
      </div>
    </div>
  </div>
</template>

<style>
.tr-scope > p:first-child {
  width: max-content;
  max-width: 60%;
  margin-bottom: 8px;
  padding-left: 9px;
  border-left: 5px solid var(--tr-gold);
  font-size: 16px;
  line-height: 1.3;
}
.tr-scope__axis {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
}
.tr-asm {
  display: grid;
  font: 400 16px/1 var(--tr-mono);
}
.tr-asm li {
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
  background: var(--tr-gold);
  color: var(--tr-dark);
  text-decoration: line-through;
}
.tr-asm.is-success li:last-child,
.tr-asm:not(.is-success) .is-bne {
  background: var(--tr-deep);
  color: var(--tr-cotton);
}
</style>
