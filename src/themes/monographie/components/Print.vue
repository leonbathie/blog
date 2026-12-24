<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { clamp, mix, onScroll, still } from '../../../core/motion.js'
import { lampAt } from '../plate.js'
import { onPlate, printOnto, warmPress } from '../print.js'

/**
 * Une petite gravure. Son relief se lève quand on passe sur le lien qui la porte, et la lumière
 * suit le pointeur ; au doigt, elle tourne avec le défilement.
 */
const props = defineProps({
  /** source(w, h) rend le relief, ou une promesse */
  source: { type: Function, required: true },
  /** Changer de clé demande un nouveau relief */
  id: { type: String, default: '' },
  /** Réglages du trait : voir burin.js */
  lines: { type: Object, default: () => ({}) },
  /** Proportions du relief, s'il doit garder les siennes dans un cadre qui n'a pas les mêmes */
  ratio: { type: Number, default: 0 },
})

const el = ref(null)
let relief = null
let turn = 0
let lift = 1
let raised = false
const lamp = { x: -0.55, y: -0.6, tx: -0.55, ty: -0.6 }

const { view, wake } = useCanvas(el, draw, { repaint: [onPlate, () => props.lines], margin: '240px 0px' })

async function load() {
  const ticket = ++turn
  const made = await props.source(view.w, view.h)
  if (ticket !== turn) return
  relief = made
  wake()
}
watch(() => props.id, load)

function box(w, h) {
  if (!props.ratio) return [0, 0, w, h]
  const wide = Math.min(w, h * props.ratio)
  const tall = wide / props.ratio
  return [(w - wide) / 2, (h - tall) / 2, wide, tall]
}

function draw(ctx, { w, h, dpr, dt, still: calm }) {
  if (!relief) {
    if (!turn) load()
    return false
  }
  let busy = false
  const near = (value, target, rate) => {
    if (calm || Math.abs(target - value) < 0.004) return target
    busy = true
    return mix(value, target, 1 - Math.exp(-dt * rate))
  }
  if (coarse.matches && !calm) {
    const { top, height } = el.value.getBoundingClientRect()
    lamp.tx = lamp.x = clamp(((top + height / 2) / window.innerHeight) * 1.8 - 1.2, -1, 0.8)
  }
  lift = near(lift, raised ? 1.5 : 1, 9)
  lamp.x = near(lamp.x, lamp.tx, 8)
  lamp.y = near(lamp.y, lamp.ty, 8)
  const { pitch = 3.7, amp = 14, base = 0.2, ...lines } = props.lines
  const place = box(w, h)
  // Un relief plus étroit que sa cuvette s'enfonce dans le papier avant le bord, sans couture
  const feather = place[2] < w - 1 ? 0.12 : 0
  if (!printOnto(ctx, relief, [0, 0, w, h], { dpr, pitch, base, ...lines, amp: amp * lift, light: lampAt(lamp.x, lamp.y), box: place, feather })) {
    warmPress().then(wake)
    return false
  }
  return busy
}

/* Le lien entier répond, pas seulement l'image */
let host = null
function enter(event) {
  if (still.value || event.pointerType === 'touch') return
  raised = true
  wake()
}
function leave() {
  raised = false
  Object.assign(lamp, { tx: -0.55, ty: -0.6 })
  wake()
}
function move(event) {
  if (still.value || event.pointerType !== 'mouse') return
  const { left, top, width, height } = el.value.getBoundingClientRect()
  lamp.tx = clamp(((event.clientX - left) / width) * 2 - 1, -1, 1)
  lamp.ty = clamp(((event.clientY - top) / height) * 2 - 1.2, -1, 1)
  wake()
}
const coarse = window.matchMedia('(pointer: coarse)')
onScroll(() => coarse.matches && !still.value && wake())
onMounted(() => {
  host = el.value.closest('a, button') ?? el.value
  host.addEventListener('pointerenter', enter)
  host.addEventListener('pointerleave', leave)
  host.addEventListener('pointermove', move, { passive: true })
  host.addEventListener('focus', enter)
  host.addEventListener('blur', leave)
})
onBeforeUnmount(() => {
  turn++
  host.removeEventListener('pointerenter', enter)
  host.removeEventListener('pointerleave', leave)
  host.removeEventListener('pointermove', move)
  host.removeEventListener('focus', enter)
  host.removeEventListener('blur', leave)
})
defineExpose({ wake })
</script>

<template>
  <canvas ref="el" aria-hidden="true" />
</template>
