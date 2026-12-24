<script setup>
import { computed, reactive, ref } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { ASM_PIPELINE, BNE_WINDOW, CALIBRATION, glitchOutcome } from '../../../core/lab-math.js'
import { clamp, mix, noise, smooth, still } from '../../../core/motion.js'
import { rule } from '../etching.js'
import { inks } from '../print.js'
import { lang, num, t } from '../text.js'
import Slider from './Slider.vue'

/** Fig. 2 : l'alimentation de la puce, une ligne par tir */
const [FIRST, LAST] = [100, 300] // retards tracés, en ns
const SPAN = 380 // durée tracée après 60 ns
const COUNT = 41

const set = reactive({ offset: 150, width: 25, volt: 1.95 })
const tally = reactive({ shots: 0, hits: 0 })
const verdict = ref('idle')
const ns = (n) => t('lab.glitch.ns', { n: num(n) })
function judge({ offset, width, volt }) {
  const { inWindow, brownout, success } = glitchOutcome({ offset, width, volt })
  return brownout ? 'brownout' : success ? 'success' : inWindow ? 'weak' : 'missed'
}

const canvas = ref(null)
const shown = { ...set }
let fired = 0 // début du tir en cours
const { wake } = useCanvas(canvas, draw, { repaint: [() => ({ ...set }), lang, inks, verdict], margin: '120px 0px' })

function fire() {
  if (fired) return
  verdict.value = 'idle'
  fired = performance.now()
  if (still.value) land()
  wake()
}
function land() {
  fired = 0
  verdict.value = judge(set)
  tally.shots++
  if (verdict.value === 'success') tally.hits++
}

/** Tension au temps x, en ns, pour un tir de retard `offset` : 1 = nominale, 0 = masse */
function supply(x, { offset, width, volt }) {
  const dip = smooth(offset - 4, offset + 5, x) * (1 - smooth(offset + width - 3, offset + width + 9, x))
  const after = x - offset - width
  const ring = after > 0 ? 0.16 * Math.sin(after * 0.34) * Math.exp(-after / 26) : 0
  const depth = Math.min(1.05, volt / 2.35)
  if (glitchOutcome({ offset, width, volt }).brownout && after > 18) return 0.04
  return 1 - dip * depth + ring * depth
}

function draw(ctx, { w, h, now, dt, still: calm }) {
  let busy = false
  for (const key of Object.keys(shown)) {
    const gap = set[key] - shown[key]
    if (calm || Math.abs(gap) < 0.01) shown[key] = set[key]
    else {
      shown[key] += gap * (1 - Math.exp(-dt * 12))
      busy = true
    }
  }
  const { ink, paper, hot } = inks.value
  const narrow = w < 620
  const [x0, x1] = [narrow ? 4 : 64, w - (narrow ? 4 : 20)]
  const X = (time) => x0 + ((time - 60) / SPAN) * (x1 - x0)
  const [top, bottom] = [58, h - 34]
  const tall = (bottom - top) * 0.13
  const points = narrow ? 120 : 260
  const Y = (offset) => mix(top + tall, bottom, (offset - FIRST) / (LAST - FIRST))

  const trace = (offset, thick, color, until = 1) => {
    const y = Y(offset)
    const shot = { ...shown, offset }
    const path = []
    for (let i = 0; i <= points * until; i++) {
      const time = 60 + (i / points) * SPAN
      const v = supply(time, shot) + (noise(i * 31 + Math.round(offset) * 7) - 0.5) * 0.035
      path.push(X(time), y - v * tall, thick * (0.45 + 0.9 * (1 - clamp(v))))
    }
    ctx.beginPath()
    ctx.moveTo(path[0], y + 2)
    for (let i = 0; i < path.length; i += 3) ctx.lineTo(path[i], path[i + 1])
    ctx.lineTo(path.at(-3), y + 2)
    ctx.fillStyle = paper
    if (thick === 1) ctx.globalAlpha = 0.72
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = color
    rule(ctx, path)
    return path
  }

  let mine = false
  const firing = fired ? clamp((now - fired) / 620) : 1
  const own = () => {
    mine = true
    const outcome = judge(set)
    const path = trace(shown.offset, 2.3, !fired && verdict.value === 'success' && outcome === 'success' ? hot : ink, firing)
    ctx.fillStyle = hot
    ctx.beginPath()
    if (fired) ctx.arc(path.at(-3), path.at(-2), 6, 0, 7)
    else ctx.arc(X(shown.offset + shown.width / 2), Y(shown.offset) + 9, 4.5, 0, 7)
    ctx.fill()
  }
  for (let i = 0; i < COUNT; i++) {
    const offset = mix(FIRST, LAST, i / (COUNT - 1))
    if (!mine && offset >= shown.offset) own()
    trace(offset, 1, glitchOutcome({ ...shown, offset }).success ? hot : ink)
  }
  if (!mine) own()

  // La fenêtre où passe l'instruction visée, par transparence
  const [a, b] = [X(BNE_WINDOW.start), X(BNE_WINDOW.end)]
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.09
  ctx.fillRect(a, 30, b - a, bottom - 30)
  ctx.globalAlpha = 1
  ctx.textAlign = 'center'
  ctx.font = `italic ${narrow ? 14 : 16}px "Libertinus Serif", Georgia, serif`
  ctx.fillText(t('lab.glitch.window'), (a + b) / 2, 20)
  ctx.font = `${narrow ? 14 : 16}px "Libertinus Serif", Georgia, serif`
  for (let time = 100; time <= 400; time += 100) {
    ctx.fillRect(X(time) - 0.5, bottom + 4, 1, 7)
    ctx.fillText(ns(time), X(time), bottom + 28)
  }
  if (fired) {
    if (firing === 1) land()
    busy = true
  }
  return busy
}
const story = computed(() => t(`lab.glitch.${verdict.value}`, { a: BNE_WINDOW.start, b: BNE_WINDOW.end }))
</script>

<template>
  <div class="mono-lab">
    <canvas ref="canvas" class="mono-lab__figure" role="img" :aria-label="t('lab.glitch.alt')" />
    <div class="mono-lab__panel">
      <div class="mono-lab__settings">
        <Slider v-model="set.offset" :label="t('lab.glitch.offset')" :text="ns(set.offset)" :min="100" :max="300" :step="1" />
        <Slider v-model="set.width" :label="t('lab.glitch.width')" :text="ns(set.width)" :min="5" :max="80" :step="1" />
        <Slider v-model="set.volt" :label="t('lab.glitch.volt')" :text="t('lab.glitch.v', { n: num(set.volt, 2) })" :min="1" :max="3" :step="0.05" />
        <div class="mono-choices">
          <button type="button" class="mono-btn mono-lab__go" @click="fire">{{ t('lab.glitch.fire') }}</button>
          <button type="button" class="mono-btn" @click="Object.assign(set, CALIBRATION)">{{ t('lab.glitch.calibrate') }}</button>
        </div>
      </div>
      <div class="mono-lab__reading">
        <p class="mono-lab__verdict" :class="{ 'is-hot': verdict === 'success' }" role="status">{{ story }}</p>
        <p class="mono-note">{{ t('lab.glitch.tally', { n: num(tally.shots), ok: num(tally.hits) }) }}</p>
        <p class="mono-note mono-lab__code">{{ t('lab.glitch.code') }}</p>
        <pre class="mono-asm"><span v-for="line in ASM_PIPELINE" :key="line.addr" :class="{ 'is-target': line.tone === 'target', 'is-skipped': line.tone === 'target' && verdict === 'success' }">{{ line.addr }}  {{ line.op.padEnd(4) }}{{ line.arg }}
</span></pre>
      </div>
    </div>
  </div>
</template>

<style>
.mono-asm {
  overflow-x: auto;
  font: 1rem/1.6 var(--mono-code);
}
.mono-asm .is-target {
  color: var(--mono-red);
  font-weight: 700;
}
.mono-asm .is-skipped {
  text-decoration: line-through;
}
</style>
