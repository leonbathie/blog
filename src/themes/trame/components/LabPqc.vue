<script setup>
import { computed, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { kyberLevel, kyberTime, latticeStatus } from '../../../core/lab-math.js'
import { dot, useCanvas } from '../canvas.js'
import { NIGHT, PAPER, ink } from '../inks.js'
import { mix, noise } from '../motion.js'
import { pluck } from '../sound.js'
import { num, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * Un réseau de points et son bruit. Chaque message part d'un nœud et s'en écarte de σ ;
 * tant qu'il reste plus près de son nœud que des autres, on sait le déchiffrer.
 */
const LIMIT = 4.6 // au-delà, les premiers messages changent de voisin (voir latticeStatus)
const n = ref(1024)
const sigma = ref(3.2)
const level = computed(() => kyberLevel(n.value))
const status = computed(() => (latticeStatus(sigma.value).ok ? 'ok' : sigma.value < 2 ? 'low' : 'high'))

const canvas = ref(null)
let spread = sigma.value
let step = 0
function draw(ctx, { w, h, now, dt, still: frozen }) {
  const goal = mix(58, 27, (n.value - 512) / 1536) * (w < 520 ? 0.76 : 1)
  if (!step) step = goal
  const ease = frozen ? 1 : Math.min(1, dt * 6)
  step += (goal - step) * ease
  spread += (sigma.value - spread) * ease
  const reach = (spread / LIMIT) * step * 0.47
  const [ax, ay, bx, by] = [step, step * 0.2, -step * 0.2, step]
  const nodes = []
  const good = []
  const lost = []
  const threads = [new Path2D(), new Path2D()]
  const turn = frozen ? 0 : now * 0.00025
  const span = Math.ceil((w + h) / step)
  for (let i = -span; i < span; i++) {
    for (let j = -2; j < span; j++) {
      const [x, y] = [i * ax + j * bx, i * ay + j * by]
      if (x < -step || y < -step || x > w + step || y > h + step) continue
      const seed = (i + 500) * 733 + j * 97
      const far = Math.sqrt(noise(seed)) * reach * (0.6 + 0.4 * noise(seed + 9)) * 1.04
      const angle = noise(seed + 5) * Math.PI * 2 + turn * (noise(seed + 7) - 0.5) * 6
      const [px, py] = [x + Math.cos(angle) * far, y + Math.sin(angle) * far]
      const failed = far > step * 0.47
      nodes.push([x, y])
      ;(failed ? lost : good).push([px, py])
      const path = threads[failed ? 1 : 0]
      path.moveTo(x, y)
      path.lineTo(px, py)
    }
  }
  const all = (list, r) => {
    ctx.beginPath()
    for (const [x, y] of list) dot(ctx, x, y, r)
    ctx.fill()
  }
  const r = step * 0.15
  ctx.fillStyle = NIGHT
  ctx.globalAlpha = 0.5
  all(nodes, 1.4)
  ctx.globalAlpha = 1
  ctx.lineWidth = 1.2
  ctx.strokeStyle = NIGHT
  ctx.stroke(threads[0])
  all(good, r)
  ctx.lineWidth = 2
  ctx.strokeStyle = ink.value.key
  ctx.stroke(threads[1])
  ctx.fillStyle = ink.value.key
  all(lost, r * 1.5)
  ctx.fillStyle = PAPER
  all(lost, r * 0.6)
  return !frozen
}
const toile = useCanvas(canvas, draw)
watch([n, sigma], () => toile.wake())

/* ---------- Clé partagée : 64 chiffres hexadécimaux, 64 fils ---------- */
const hex = ref('8f94e2c01b7a44d9e301a7f8c21094b76e20c4f8a19d3e5b77c0912a4f6e8d10')
function renew() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  hex.value = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  ;[0, 1, 2, 3, 4].forEach((i) => pluck(bytes[i] % 21, { at: i * 0.07 }))
}
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-lab__title">{{ t('lab.pqc.title') }}</h3>
      <RichText tag="p" :text="t('lab.pqc.text')" />
      <Slider v-model="n" :label="t('lab.pqc.n')" :min="512" :max="2048" :step="256" :value="num(n)" />
      <Slider v-model="sigma" :label="t('lab.pqc.sigma')" :min="1" :max="6" :step="0.1" :value="num(sigma, 1)" />
      <dl class="tr-facts tr-label">
        <div>
          <dt>{{ t('lab.pqc.level', { n: level.level, b: level.bits }) }}</dt>
          <dd>{{ t('lab.pqc.time', { t: num(kyberTime(n), 2) }) }}</dd>
        </div>
      </dl>
    </div>

    <div class="tr-lab__main">
      <canvas ref="canvas" class="tr-lab__canvas" role="img" :aria-label="t('lab.pqc.chart', { s: num(sigma, 1) })" />
      <div class="tr-lab__verdict is-word">
        <p role="status">
          <strong class="tr-big tr-big--word">{{ t(`lab.pqc.${status}`) }}</strong>
        </p>
        <button type="button" class="tr-btn" @click="renew">{{ t('lab.pqc.run') }}</button>
      </div>
      <figure class="tr-key">
        <div aria-hidden="true">
          <i v-for="(c, i) in hex" :key="i" :style="{ flexGrow: 1 + parseInt(c, 16) }" />
        </div>
        <figcaption class="tr-label">{{ t('lab.pqc.secret') }}<code>{{ hex }}</code></figcaption>
      </figure>
    </div>
  </div>
</template>

<style>
.tr-key {
  margin-top: 28px;
}
.tr-key div {
  display: flex;
  gap: 3px;
  height: 46px;
}
.tr-key i {
  flex: 1 1 0;
  height: 48%;
  background: var(--tr-night);
  transition: flex-grow 0.6s var(--tr-ease);
}
.tr-key i:nth-child(3n) {
  align-self: flex-end;
}
.tr-key i:nth-child(7n) {
  height: 100%;
  background: var(--tr-key);
}
.tr-key figcaption {
  display: grid;
  gap: 2px;
  margin-top: 10px;
}
.tr-key code {
  overflow-wrap: anywhere;
}
</style>
