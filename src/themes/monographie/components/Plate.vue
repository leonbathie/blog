<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { hasGpu } from '../../../core/gpu.js'
import { clamp, easeInOut, mix, onScroll, still } from '../../../core/motion.js'
import { createBurin } from '../burin.js'
import { createFlat } from '../etching.js'
import { layout, lampAt, reliefOf } from '../plate.js'
import { METAL, onPlate, PAPER } from '../print.js'

/**
 * La planche en tête de chaque page. Elle ne quitte jamais l'écran : d'une page à l'autre, le
 * burin repasse de gauche à droite et grave le nouveau sujet à la place de l'ancien. En bas, ses
 * lignes s'espacent jusqu'à devenir celles du texte.
 *
 * Le pointeur tient la lampe, et appuie sous le papier. Au repos, plus rien n'est redessiné.
 */
const props = defineProps({
  /** Sujet de la page : voir plate.js */
  subject: { type: Object, required: true },
})
const emit = defineEmits(['lines'])

const WIPE = 950
const CUT = 1500
const REST = [-0.52, -0.5]

const el = ref(null)
let now = null // { subject, relief }
let old = null
let began = 0 // début du passage du burin
let opened = 0 // début de la première gravure
let side = onPlate.value ? -1 : 1
let lift = 0
let speed = 0
const lamp = { x: REST[0], y: REST[1], tx: REST[0], ty: REST[1] }
const finger = { x: 0, y: 0, tx: 0, ty: 0, force: 0, push: 0, until: 0 }
const wave = { x: 0, y: 0, at: 0 }
let told = 0
let settling = 0

const { view, wake } = useCanvas(el, draw, {
  gpu: true,
  open: (canvas) => (hasGpu() ? createBurin(canvas) : createFlat(canvas)),
  begin: (pen) => pen.clear(),
  // Les mots sont sculptés à la taille de l'écran : on attend que le visiteur ait fini de le redimensionner
  resized() {
    clearTimeout(settling)
    if (now) settling = setTimeout(() => prepare(now.subject, true), 200)
  },
  repaint: [onPlate],
})

let turn = 0
async function prepare(subject, resized = false) {
  const ticket = ++turn
  if (!view.w) return
  const relief = await reliefOf(subject, view.w, view.h)
  if (ticket !== turn) return
  if (!now) opened = performance.now()
  else if (!resized) {
    old = now
    began = performance.now()
  }
  now = { subject, relief }
  wake()
}
watch(
  () => props.subject.key,
  () => prepare(props.subject),
)

const blend = (a, b, k) =>
  `#${[1, 3, 5]
    .map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0'))
    .join('')}`

function draw(burin, { w, h, dpr, now: time, dt, still: calm }) {
  if (!now) {
    prepare(props.subject)
    return false
  }
  let busy = false
  /** Rapproche une valeur de sa cible, et retient s'il faut une image de plus */
  const near = (value, target, rate, eps = 0.002) => {
    if (calm || Math.abs(target - value) < eps) return target
    busy = true
    return mix(value, target, 1 - Math.exp(-dt * rate))
  }

  // Le passage du burin
  let k = 1
  if (old) {
    k = calm ? 1 : clamp((time - began) / WIPE)
    if (k === 1) old = null
    else busy = true
  }
  const pace = easeInOut(k)
  const place = layout(now.subject, w, h)
  const from = old && layout(old.subject, w, h)
  const height = from ? mix(from.height, place.height, pace) : place.height

  // La première gravure : les lignes d'abord, le relief ensuite, avec un léger rebond
  const cut = calm ? 1 : clamp((time - opened) / CUT)
  if (cut < 1) busy = true
  if (calm) lift = 1
  else if (cut > 0.28 && (Math.abs(1 - lift) > 0.001 || Math.abs(speed) > 0.001)) {
    speed += ((1 - lift) * 46 - speed * 7.5) * dt
    lift += speed * dt
    busy = true
  }

  side = near(side, onPlate.value ? -1 : 1, 6)
  lamp.x = near(lamp.x, lamp.tx, 5)
  lamp.y = near(lamp.y, lamp.ty, 5)
  finger.x = near(finger.x, finger.tx, 14, 0.4)
  finger.y = near(finger.y, finger.ty, 14, 0.4)
  if (time > finger.until) finger.push = 0
  else if (!calm) busy = true
  finger.force = near(finger.force, finger.push, 5)
  const spread = (time - wave.at) / 1000
  const ringing = wave.at && spread < 1.6 && !calm
  if (ringing) busy = true

  const tint = (1 - side) / 2
  burin.draw({
    relief: now.relief,
    box: place.box,
    feather: place.feather,
    old: old?.relief,
    oldBox: from?.box,
    oldFeather: from?.feather,
    front: old ? mix(-130, w + 130, pace) : undefined,
    cut: cut < 1 ? mix(0, w + 320, 1 - (1 - cut) ** 1.7) : undefined,
    zone: [0, 0, w, Math.min(h, height + 30)],
    dpr,
    pitch: place.pitch,
    ...place.lines,
    amp: (place.lines?.amp ?? 17) * lift * side,
    spread: [height * 0.6, height * 0.4],
    light: lampAt(lamp.x, lamp.y),
    press: [finger.x, finger.y, place.pitch * 17, finger.force * 0.85],
    ring: ringing ? [wave.x, wave.y, spread * 620, 0.7 * (1 - spread / 1.6) ** 2] : undefined,
    ink: blend(PAPER.ink, METAL.ink, tint),
    hot: blend(PAPER.hot, METAL.hot, tint),
  })

  const lines = Math.floor((height * 0.6 + (height * 0.4 * (1 - Math.exp(-4.2))) / 4.2) / place.pitch)
  if (lines !== told) emit('lines', (told = lines))
  return busy
}

/* ---------- La lampe et le doigt ---------- */
const reach = () => view.h * 0.8 - window.scrollY > 0
function move(event) {
  if (event.pointerType !== 'mouse' || still.value || !reach()) return
  const top = el.value.getBoundingClientRect().top
  lamp.tx = (event.clientX / view.w) * 2 - 1
  lamp.ty = clamp(((event.clientY - top) / (view.h * 0.6)) * 2 - 1.3, -1, 1)
  if (!finger.push && finger.force < 0.05) Object.assign(finger, { x: event.clientX, y: event.clientY - top })
  Object.assign(finger, { tx: event.clientX, ty: event.clientY - top, push: 1, until: performance.now() + 900 })
  wake()
}
function tap(event) {
  if (still.value || !reach() || event.target.closest('a, button, input')) return
  const y = event.clientY - el.value.getBoundingClientRect().top
  if (y > layout(props.subject, view.w, view.h).height) return
  Object.assign(wave, { x: event.clientX, y, at: performance.now() })
  wake()
}
// Au doigt, c'est le défilement qui déplace la lampe
const coarse = window.matchMedia('(pointer: coarse)')
onScroll((y) => {
  if (!coarse.matches || still.value || !view.h || y > view.h) return
  lamp.tx = REST[0] + (y / view.h) * 1.7
  lamp.ty = REST[1] + (y / view.h) * 0.5
  wake()
})
onMounted(() => {
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerdown', tap, { passive: true })
})
onBeforeUnmount(() => {
  turn++
  clearTimeout(settling)
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerdown', tap)
})
</script>

<template>
  <canvas ref="el" class="mono-relief" aria-hidden="true" />
</template>

<style>
.mono-relief {
  position: absolute;
  z-index: 3;
  top: 0;
  left: 0;
  width: 100%;
  height: 100svh;
  pointer-events: none;
}
</style>
