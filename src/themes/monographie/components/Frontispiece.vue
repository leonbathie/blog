<script setup>
import { nextTick, onMounted, ref, shallowRef, watch } from 'vue'
import { onScroll, still } from '../../../core/motion.js'
import { t } from '../text.js'
import { pictureRelief } from '../workshop.js'
import Print from './Print.vue'

/**
 * Le frontispice : le village d'Arcade 221 gravé d'un bord à l'autre de la page. Une loupe de
 * couleur suit le pointeur ; un clic, et la couleur envahit la gravure jusqu'à ouvrir le jeu.
 */
const props = defineProps({
  /** #/arene : le jeu est ouvert */
  playing: Boolean,
})
const emit = defineEmits(['play', 'close'])

const src = `${import.meta.env.BASE_URL}arcade/village.webp`
const scene = ref(null)
const button = ref(null)
const image = shallowRef(null)
const Game = shallowRef(null)
const state = ref('closed') // closed | opening | open | failed

async function source(w, h) {
  const scale = Math.min(2, 1700 / w)
  const relief = await pictureRelief(src, w * scale, h * scale, { gamma: 0.8, bump: 0.5 })
  image.value = src
  return relief
}

/* ---------- La loupe ---------- */
const spot = ref({ x: 50, y: 50, r: 0 })
function look(event) {
  if (event.pointerType !== 'mouse' || state.value !== 'closed') return
  const { left, top } = scene.value.getBoundingClientRect()
  spot.value = { x: event.clientX - left, y: event.clientY - top, r: 150 }
}
const away = () => state.value === 'closed' && (spot.value = { ...spot.value, r: 0 })
// Au doigt, la loupe traverse le village au rythme du défilement
const coarse = window.matchMedia('(pointer: coarse)')
onScroll(() => {
  if (!coarse.matches || state.value !== 'closed' || !scene.value) return
  const { top, width, height } = scene.value.getBoundingClientRect()
  const k = 1 - (top + height / 2) / window.innerHeight
  spot.value = { x: width * (0.1 + 0.8 * k), y: height * 0.55, r: k > 0 && k < 1 ? 84 : 0 }
})

/* ---------- Le jeu ---------- */
const load = () => import('./ArcadeStage.vue')
async function play(event) {
  if (state.value === 'opening' || state.value === 'open') return
  const { left, top, width, height } = scene.value.getBoundingClientRect()
  if (event?.clientX) spot.value = { x: event.clientX - left, y: event.clientY - top, r: spot.value.r }
  state.value = 'opening'
  emit('play')
  await nextTick()
  spot.value = { ...spot.value, r: Math.hypot(width, height) }
  try {
    const [game] = await Promise.all([load(), new Promise((done) => setTimeout(done, still.value ? 0 : 620))])
    if (state.value !== 'opening') return
    Game.value = game.default
    state.value = 'open'
    await nextTick()
    scene.value?.scrollIntoView({ block: 'center', behavior: still.value ? 'auto' : 'smooth' })
  } catch {
    state.value = 'failed'
    spot.value = { ...spot.value, r: 0 }
    emit('close')
  }
}
async function close() {
  state.value = 'closed'
  Game.value = null
  spot.value = { ...spot.value, r: Math.hypot(scene.value.clientWidth, scene.value.clientHeight) }
  emit('close')
  await nextTick()
  spot.value = { ...spot.value, r: 0 }
  button.value?.focus({ preventScroll: true })
}
onMounted(() => props.playing && play())
watch(
  () => props.playing,
  (on) => {
    if (on) play()
    else if (state.value === 'open' || state.value === 'opening') close()
  },
)
</script>

<template>
  <section id="frontispice" class="mono-front mono-part" aria-labelledby="mono-front">
    <div ref="scene" class="mono-front__scene" :class="`is-${state}`" @pointermove="look" @pointerleave="away" @click="state === 'closed' && play($event)">
      <Print class="mono-front__ink" :source="source" :lines="{ pitch: 4.4, amp: 9, base: 0.02, swell: 0, tone: 0.92, hatch: 0.62 }" />
      <img
        v-if="image"
        class="mono-front__colour"
        :src="image"
        alt=""
        :style="{ '--mono-x': `${spot.x}px`, '--mono-y': `${spot.y}px`, '--mono-r': `${spot.r}px` }"
      />
      <component :is="Game" v-if="Game" class="mono-front__game" @click.stop @close="close" />
    </div>

    <div v-show="state !== 'open'" class="mono-wrap">
      <div class="mono-front__label">
        <p class="mono-note">{{ t('front.kicker') }}</p>
        <h2 id="mono-front" class="mono-h2">{{ t('front.title') }}</h2>
        <p>{{ t('front.text') }}</p>
        <p class="mono-note mono-front__hint">{{ t(state === 'failed' ? 'front.failed' : 'front.hint') }}</p>
        <button ref="button" type="button" class="mono-btn" @pointerenter.once="load().catch(() => {})" @click="play()">{{ t(state === 'opening' ? 'front.loading' : 'front.play') }}</button>
      </div>
    </div>
  </section>
</template>

<style>
@property --mono-x {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}
@property --mono-y {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}
@property --mono-r {
  syntax: '<length>';
  inherits: true;
  initial-value: 0px;
}
.mono-front__scene {
  position: relative;
  display: grid;
  place-items: center;
  height: clamp(300px, 33.333vw, 760px);
  overflow: hidden;
  cursor: pointer;
}
.mono-front__scene.is-open {
  height: auto;
  min-height: clamp(300px, 33.333vw, 760px);
  padding: 20px 0;
  cursor: auto;
}
.mono-front__ink,
.mono-front__colour {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.mono-front__colour {
  max-width: none;
  object-fit: cover;
  clip-path: circle(var(--mono-r) at var(--mono-x) var(--mono-y));
  transition:
    --mono-r 0.5s var(--mono-ease),
    --mono-x 0.16s ease-out,
    --mono-y 0.16s ease-out;
}
.is-opening .mono-front__colour {
  transition: --mono-r 0.9s cubic-bezier(0.5, 0, 0.6, 1);
}
.is-open .mono-front__colour {
  clip-path: none;
}
.mono-front__game {
  z-index: 1;
  width: min(100% - 24px, 1180px, (100svh - 190px) * 16 / 9);
}
/* Le titre est dans un cartouche posé sur le bas de la gravure, comme sur une carte ancienne */
.mono-front__label {
  position: relative;
  display: grid;
  justify-items: start;
  gap: 8px;
  width: min(100%, 400px);
  margin-top: -132px;
  padding: 24px 28px 28px;
  border: 3px double var(--mono-ink);
  background: var(--mono-paper);
}
.mono-front__label .mono-btn {
  min-width: 132px;
  margin-top: 10px;
}
.mono-front__hint {
  font-style: italic;
}
@media (max-width: 760px) {
  .mono-front__label {
    margin-top: -56px;
  }
}
</style>
