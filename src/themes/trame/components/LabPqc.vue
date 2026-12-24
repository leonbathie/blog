<script setup>
import { computed, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { kyberLevel, kyberTime, latticeStatus } from '../../../core/lab-math.js'
import { useCanvas } from '../canvas.js'
import { bitwise } from '../draft.js'
import { dye } from '../dyes.js'
import { mix, noise } from '../motion.js'
import { pluck } from '../sound.js'
import { weaveOnto } from '../swatch.js'
import { num, t } from '../text.js'
import Slider from './Slider.vue'

/**
 * Le réseau de points de Kyber, tendu comme un filet. Chaque nœud s'écarte de sa place de σ ;
 * tant qu'il en reste plus près que des nœuds voisins, on sait défaire le bruit et déchiffrer.
 */
const LIMIT = 4.6 // au-delà, les premiers nœuds changent de voisin (voir latticeStatus)
const n = ref(1024)
const sigma = ref(3.2)
const level = computed(() => kyberLevel(n.value))
const status = computed(() => (latticeStatus(sigma.value).ok ? 'ok' : sigma.value < 2 ? 'low' : 'high'))

const canvas = ref(null)
let spread = sigma.value
let step = 0
function draw(ctx, { w, h, now, dt, still: frozen }) {
  const goal = mix(64, 32, (n.value - 512) / 1536) * (w < 520 ? 0.8 : 1)
  if (!step) step = goal
  const ease = frozen ? 1 : Math.min(1, dt * 6)
  step += (goal - step) * ease
  spread += (sigma.value - spread) * ease
  const reach = (spread / LIMIT) * step * 0.47
  const [ax, ay, bx, by] = [step, step * 0.2, -step * 0.2, step]
  const turn = frozen ? 0 : now * 0.00025
  const span = Math.ceil((w + h) / step) + 2
  const { dark, mid, gold, red, cotton } = dye.value
  const knots = new Map()
  const knot = (i, j) => {
    const id = i * 4096 + j
    if (knots.has(id)) return knots.get(id)
    const [x, y] = [i * ax + j * bx, i * ay + j * by]
    const seed = (i + 500) * 733 + j * 97
    const far = Math.sqrt(noise(seed)) * reach * (0.6 + 0.4 * noise(seed + 9)) * 1.04
    const angle = noise(seed + 5) * Math.PI * 2 + turn * (noise(seed + 7) - 0.5) * 6
    const made = { x, y, px: x + Math.cos(angle) * far, py: y + Math.sin(angle) * far, lost: far > step * 0.47, seen: x > -step * 2 && y > -step * 2 && x < w + step * 2 && y < h + step * 2 }
    knots.set(id, made)
    return made
  }
  // Les fils du filet : un tracé par sens, la chaîne puis la trame par-dessus
  ctx.lineJoin = 'round'
  for (const [across, color] of [[false, mid], [true, dark]]) {
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(2, step * 0.085)
    ctx.beginPath()
    for (let i = -span; i < span; i++) {
      let pen = false
      for (let j = -span; j < span; j++) {
        const k = across ? knot(j, i) : knot(i, j)
        if (!k.seen) {
          pen = false
          continue
        }
        if (pen) ctx.lineTo(k.px, k.py)
        else ctx.moveTo(k.px, k.py)
        pen = true
      }
    }
    ctx.stroke()
  }
  const side = step * 0.17
  for (const k of knots.values()) {
    if (!k.seen) continue
    // La vraie place du nœud reste marquée ; un nœud perdu tire un fil rouge jusqu'à elle
    if (k.lost) {
      ctx.strokeStyle = red
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(k.x, k.y)
      ctx.lineTo(k.px, k.py)
      ctx.stroke()
    }
    ctx.fillStyle = cotton
    ctx.fillRect(k.x - 2, k.y - 2, 4, 4)
    ctx.fillStyle = k.lost ? red : gold
    const r = k.lost ? side * 1.5 : side
    ctx.fillRect(k.px - r, k.py - r, r * 2, r * 2)
  }
  return !frozen
}
const toile = useCanvas(canvas, draw)
watch([n, sigma], () => toile.wake())

/* ---------- Clé partagée : 256 bits, tissés tels quels. Dessus, 1 ; dessous, 0 ---------- */
const hex = ref('8f94e2c01b7a44d9e301a7f8c21094b76e20c4f8a19d3e5b77c0912a4f6e8d10')
const secret = ref(null)
let woven = 1
let card = null
const key = useCanvas(
  secret,
  (ctx, { dt }) => {
    card ??= bitwise(hex.value)
    woven = Math.min(1, woven + dt / 0.7)
    weaveOnto(ctx, card, [0, 0, secret.value.width, secret.value.height], { woven: woven < 1 ? woven * card.rows : 1e6 })
    return woven < 1
  },
  { margin: '0px' },
)
function renew() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  hex.value = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  card = null
  woven = toile.view.still ? 1 : 0
  key.wake()
  ;[0, 1, 2, 3, 4].forEach((i) => pluck(bytes[i] % 21, { at: i * 0.07 }))
}
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-h2">{{ t('lab.pqc.title') }}</h3>
      <RichText tag="p" :text="t('lab.pqc.text')" />
      <Slider v-model="n" :label="t('lab.pqc.n')" :min="512" :max="2048" :step="256" :value="num(n)" />
      <Slider v-model="sigma" :label="t('lab.pqc.sigma')" :min="1" :max="6" :step="0.1" :value="num(sigma, 1)" />
      <dl class="tr-facts">
        <div>
          <dt>{{ t('lab.pqc.level', { n: level.level, b: level.bits }) }}</dt>
          <dd>{{ t('lab.pqc.time', { t: num(kyberTime(n), 2) }) }}</dd>
        </div>
      </dl>
    </div>

    <div class="tr-lab__main">
      <canvas ref="canvas" class="tr-lab__canvas" role="img" :aria-label="t('lab.pqc.chart', { s: num(sigma, 1) })" />
      <div class="tr-lab__verdict">
        <p role="status">
          <strong class="tr-lab__value is-word">{{ t(`lab.pqc.${status}`) }}</strong>
        </p>
        <button type="button" class="tr-btn" @click="renew">{{ t('lab.pqc.run') }}</button>
      </div>
      <figure class="tr-secret">
        <canvas ref="secret" aria-hidden="true" />
        <figcaption>
          {{ t('lab.pqc.secret') }}<code>{{ hex }}</code>
        </figcaption>
      </figure>
    </div>
  </div>
</template>

<style>
.tr-secret {
  margin-top: 28px;
}
.tr-secret canvas {
  display: block;
  width: 100%;
  aspect-ratio: 66 / 10;
}
.tr-secret figcaption {
  display: grid;
  gap: 2px;
  margin-top: 12px;
  font-size: 16px;
}
.tr-secret code {
  overflow-wrap: anywhere;
}
</style>
