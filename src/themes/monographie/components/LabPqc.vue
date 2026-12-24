<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { kyberLevel, kyberTime, latticeStatus } from '../../../core/lab-math.js'
import { clamp, mix } from '../../../core/motion.js'
import { onPlate, printOnto, warmPress } from '../print.js'
import { grain } from '../relief.js'
import { num, t } from '../text.js'
import { objectRelief } from '../workshop.js'
import Slider from './Slider.vue'

/** Fig. 4 : une clé gravée sous un bruit. La clé privée est un bouton que l'on tient. */
const [WEAK, STRONG] = [2, 4.6] // seuils de latticeStatus
const sigma = ref(3.2)
const n = ref(1024)
const held = ref(false)
const status = computed(() => (latticeStatus(sigma.value).ok ? 'good' : sigma.value < WEAK ? 'weak' : 'strong'))
const level = computed(() => kyberLevel(n.value))

const canvas = ref(null)
const noisePlate = grain()
let key = null
let noise = -1
const { wake } = useCanvas(canvas, draw, { repaint: [sigma, n, held, onPlate], margin: '160px 0px' })

/** Hauteur du bruit : la clé se devine sous 2, disparaît vers 3 ; trop fort, il en reste même après le retrait */
function amount() {
  const full = sigma.value <= WEAK ? sigma.value * 0.3 : 0.6 + (sigma.value - WEAK) * 1.15
  return held.value ? Math.max(0, sigma.value - STRONG) * 1.9 : full
}
Promise.all([objectRelief('key'), warmPress()]).then(([relief]) => {
  key = relief
  wake()
})
function draw(ctx, { w, h, dpr, dt, still: calm }) {
  if (!key) return false
  const goal = amount()
  let busy = false
  if (calm || noise < 0 || Math.abs(goal - noise) < 0.01) noise = goal
  else {
    noise = mix(noise, goal, 1 - Math.exp(-dt * 7))
    busy = true
  }
  const wide = Math.min(w, (h * 4) / 3)
  const size = (n.value - 512) / 768
  printOnto(ctx, key, [0, 0, w, h], {
    dpr,
    box: [(w - wide * 1.12) / 2, h / 2 - wide * 0.4, wide * 1.12, wide * 0.84],
    feather: 0.05,
    pitch: mix(7.4, 4.3, clamp(size)),
    amp: 15,
    base: 0.18,
    noise,
    grain: noisePlate,
  })
  return busy
}

/* Le bouton marche au doigt, à la souris et au clavier */
const release = () => (held.value = false)
window.addEventListener('pointerup', release)
window.addEventListener('blur', release)
onBeforeUnmount(() => {
  window.removeEventListener('pointerup', release)
  window.removeEventListener('blur', release)
})
defineExpose({ wake })
</script>

<template>
  <div class="mono-lab">
    <span class="mono-plate mono-secret"><canvas ref="canvas" role="img" :aria-label="t('lab.pqc.alt')" /></span>
    <div class="mono-lab__panel">
      <div class="mono-lab__settings">
        <Slider v-model="sigma" :label="t('lab.pqc.noise')" :text="num(sigma, 1)" :min="0" :max="6" :step="0.1" />
        <Slider v-model="n" :label="t('lab.pqc.size')" :text="num(n)" :min="512" :max="1280" :step="256" />
        <button
          type="button"
          class="mono-btn mono-secret__key"
          :aria-pressed="held"
          @pointerdown="held = true"
          @pointercancel="release"
          @keydown.space.enter.prevent="held = true"
          @keyup.space.enter="release"
          @blur="release"
          @contextmenu.prevent
        >
          {{ t('lab.pqc.reveal') }}
        </button>
      </div>
      <div class="mono-lab__reading">
        <p class="mono-lab__verdict" :class="{ 'is-hot': status !== 'good' }" role="status">{{ t(`lab.pqc.${status}`) }}</p>
        <dl class="mono-lab__facts">
          <div>
            <dt>{{ t('lab.pqc.level', { n: level.level }) }}</dt>
            <dd>{{ t('lab.pqc.bits', { n: level.bits }) }}</dd>
          </div>
          <div>
            <dt>ML-KEM</dt>
            <dd>{{ t('lab.pqc.time', { n: num(kyberTime(n), 2) }) }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </div>
</template>

<style>
.mono-secret {
  height: clamp(280px, 34vw, 480px);
  padding: 1.2%;
}
.mono-secret__key {
  justify-self: start;
  -webkit-user-select: none;
  user-select: none;
  touch-action: manipulation;
}
</style>
