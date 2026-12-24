<script setup>
import { computed, reactive, ref } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { availability, survival, WEIBULL_PRESETS } from '../../../core/lab-math.js'
import { mix } from '../../../core/motion.js'
import { rule } from '../etching.js'
import { inks } from '../print.js'
import { lang, num, pct, t } from '../text.js'
import Slider from './Slider.vue'

/** Fig. 1 : la surface de survie, une ligne par valeur de β */
const HOURS = 300
const [LOW, HIGH] = [0.5, 4]
const COUNT = 46

const set = reactive({ beta: 2.2, eta: 95, mttr: 6.5, mission: 72 })
const still = computed(() => survival(set.mission, set.eta, set.beta))
const regime = computed(() => (set.beta < 0.95 ? 'young' : set.beta > 1.15 ? 'worn' : 'random'))
const hours = (n) => t('lab.weibull.hours', { n: num(n, Number.isInteger(n) ? 0 : 1) })
const presets = WEIBULL_PRESETS.map(({ eta, mttr, mission, beta }) => ({ eta, mttr, mission, beta }))
const isOn = (preset) => Object.entries(preset).every(([key, value]) => set[key] === value)

const canvas = ref(null)
const shown = { beta: set.beta, eta: set.eta, mission: set.mission }
useCanvas(canvas, draw, { repaint: [() => ({ ...set }), lang, inks], margin: '120px 0px' })

function draw(ctx, { w, h, dt, still: calm }) {
  let busy = false
  for (const key of Object.keys(shown)) {
    const gap = set[key] - shown[key]
    if (calm || Math.abs(gap) < 0.004) shown[key] = set[key]
    else {
      shown[key] += gap * (1 - Math.exp(-dt * 10))
      busy = true
    }
  }
  const { ink, paper, hot } = inks.value
  const narrow = w < 620
  const lean = narrow ? 26 : w * 0.09 // la surface fuit vers la droite et vers le fond
  const [x0, x1] = [narrow ? 4 : 30, w - lean - (narrow ? 26 : 70)]
  const tall = h * 0.46
  const floor = [h * 0.5, h - 40]
  const place = (k) => ({ x: mix(x0 + lean, x0, k), y: mix(floor[0], floor[1], k) })
  const points = narrow ? 90 : 170

  const curve = (beta, k, thick) => {
    const { x, y } = place(k)
    const path = []
    let last = 1
    for (let i = 0; i <= points; i++) {
      const time = (i / points) * HOURS
      const r = survival(time, shown.eta, beta)
      path.push(x + (i / points) * (x1 - x0), y - r * tall, thick * (0.32 + Math.min(1.5, (last - r) * points * 0.42)))
      last = r
    }
    return { path, x, y }
  }
  const mine = (shown.beta - LOW) / (HIGH - LOW)
  let drawn = false
  for (let i = 0; i < COUNT; i++) {
    const k = i / (COUNT - 1)
    if (!drawn && k >= mine) {
      drawn = true
      trace(curve(shown.beta, mine, 2.1), hot, true)
    }
    trace(curve(mix(LOW, HIGH, k), k, 1), ink)
  }
  if (!drawn) trace(curve(shown.beta, mine, 2.1), hot, true)

  /** Une ligne cache celles qui sont derrière elle */
  function trace({ path, x, y }, color, own = false) {
    ctx.beginPath()
    ctx.moveTo(x, y + 2)
    for (let i = 0; i < path.length; i += 3) ctx.lineTo(path[i], path[i + 1])
    ctx.lineTo(x1 + (x - x0), y + 2)
    ctx.fillStyle = paper
    ctx.fill()
    ctx.fillStyle = color
    rule(ctx, path)
    if (!own) return
    // La mission, plantée dans la surface
    const mx = x + (shown.mission / HOURS) * (x1 - x0)
    const my = y - survival(shown.mission, shown.eta, shown.beta) * tall
    ctx.fillRect(mx - 0.75, my, 1.5, y - my)
    ctx.beginPath()
    ctx.arc(mx, my, 5, 0, 7)
    ctx.fill()
  }

  // Échelles : les heures devant, β sur le côté
  ctx.fillStyle = ink
  ctx.font = `${narrow ? 14 : 16}px "Libertinus Serif", Georgia, serif`
  ctx.textAlign = 'center'
  for (let time = 0; time <= HOURS; time += narrow ? 100 : 50) {
    const x = x0 + (time / HOURS) * (x1 - x0)
    ctx.fillRect(x - 0.5, floor[1] + 3, 1, 7)
    ctx.textAlign = time ? (time === HOURS ? 'right' : 'center') : 'left'
    ctx.fillText(hours(time), time ? x : x - 1, floor[1] + 28)
  }
  ctx.textAlign = 'left'
  for (const beta of [1, 2, 3, 4]) {
    const { x, y } = place((beta - LOW) / (HIGH - LOW))
    ctx.fillText(narrow ? `${beta}` : `β = ${beta}`, x + x1 - x0 + 10, y + 5)
  }
  return busy
}
</script>

<template>
  <div class="mono-lab">
    <canvas ref="canvas" class="mono-lab__figure" role="img" :aria-label="t('lab.weibull.alt')" />
    <div class="mono-lab__panel">
      <div class="mono-lab__settings">
        <Slider v-model="set.beta" :label="t('lab.weibull.beta')" :text="num(set.beta, 1)" :min="0.5" :max="4" :step="0.1" />
        <Slider v-model="set.eta" :label="t('lab.weibull.eta')" :text="hours(set.eta)" :min="30" :max="300" :step="5" />
        <Slider v-model="set.mission" :label="t('lab.weibull.mission')" :text="hours(set.mission)" :min="8" :max="200" :step="4" />
        <Slider v-model="set.mttr" :label="t('lab.weibull.mttr')" :text="hours(set.mttr)" :min="0.5" :max="24" :step="0.5" />
      </div>
      <div class="mono-lab__reading" aria-live="polite">
        <p class="mono-lab__big">{{ pct(still * 100) }}</p>
        <p>{{ t('lab.weibull.still', { h: hours(set.mission) }) }}</p>
        <dl class="mono-lab__facts">
          <div>
            <dt>{{ t('lab.weibull.regime') }}</dt>
            <dd>{{ t(`lab.weibull.regimes.${regime}`) }}</dd>
          </div>
          <div>
            <dt>{{ t('lab.weibull.available') }}</dt>
            <dd>{{ pct(availability(set.eta, set.mttr), 1) }}</dd>
          </div>
        </dl>
        <div class="mono-choices">
          <button v-for="(preset, i) in presets" :key="i" type="button" class="mono-btn" :aria-pressed="isOn(preset)" @click="Object.assign(set, preset)">{{ t('lab.weibull.presets')[i] }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
