<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { cover, loadImage, useHalftone } from '../halftone.js'
import { clamp, mix, onScroll, smooth } from '../motion.js'

/**
 * Une image du blog en grandes pastilles : la trame s'affine quand on descend,
 * et encore plus sous le pointeur.
 */
const props = defineProps({
  wide: { type: String, required: true },
  tall: { type: String, default: '' },
  alt: { type: String, required: true },
  caption: { type: String, required: true },
  hint: { type: String, default: '' },
  /** Point en couleur de signal : [x, y, rayon] ; x et y en fraction de l'image */
  mark: { type: Array, default: null },
  markTall: { type: Array, default: null },
  /** Le point émet des ondes */
  beacon: Boolean,
  gain: { type: Number, default: 1.5 },
  focusX: { type: Number, default: 0.5 },
})
const canvas = ref(null)
const small = window.matchMedia('(max-width: 720px)')
const narrow = ref(small.matches)
const sync = (event) => (narrow.value = event.matches)
onMounted(() => small.addEventListener('change', sync))
onBeforeUnmount(() => small.removeEventListener('change', sync))

const upright = computed(() => narrow.value && Boolean(props.tall))
const lens = { on: false, k: 0, x: 0, y: 0, tx: 0, ty: 0 }

function frame({ w, h, now, dt, still, image }) {
  if (!image) return { focus: 0, gain: 0, again: false }
  const box = canvas.value.getBoundingClientRect()
  const near = clamp(1 - (box.top + box.height * 0.42 - window.innerHeight * 0.5) / (window.innerHeight * 0.72))
  const crop = cover(image, w, h, props.focusX, 0.5)
  lens.k += ((lens.on ? 1 : 0) - lens.k) * Math.min(1, dt * 7)
  lens.x += (lens.tx - lens.x) * Math.min(1, dt * 12)
  lens.y += (lens.ty - lens.y) * Math.min(1, dt * 12)
  const at = upright.value ? (props.markTall ?? props.mark) : props.mark
  const mark = at ? [((at[0] - crop[0]) / crop[2]) * w, ((at[1] - crop[1]) / crop[3]) * h, at[2] * (upright.value ? 0.8 : 1)] : [0, 0, 0]
  return {
    crop,
    cell: narrow.value ? 36 : 64,
    focus: still ? 1 : mix(0.1, 1, smooth(0, 1, near)),
    gain: props.gain,
    lens: [lens.x, lens.y, lens.k],
    lensR: narrow.value ? 90 : 170,
    mark,
    pulse: props.beacon && !still ? (now / 2400) % 1 : 0,
    again: props.beacon || lens.k > 0.01,
  }
}
const press = useHalftone(canvas, frame)
onScroll(() => press.wake())
watch(
  upright,
  (value) => {
    const src = value ? props.tall : props.wide
    loadImage(src)
      .then((image) => src === (upright.value ? props.tall : props.wide) && press.setImage(image))
      .catch((error) => console.warn('[trame]', error.message))
  },
  { immediate: true },
)

function look(event) {
  const box = canvas.value.getBoundingClientRect()
  lens.tx = event.clientX - box.left
  lens.ty = event.clientY - box.top
  if (!lens.on && lens.k < 0.05) [lens.x, lens.y] = [lens.tx, lens.ty]
  lens.on = true
  press.wake()
}
function away() {
  lens.on = false
  press.wake()
}
</script>

<template>
  <figure class="tr-pic" data-tone="night" data-nav="">
    <canvas ref="canvas" role="img" :aria-label="alt" @pointermove="look" @pointerdown="look" @pointerleave="away" @pointercancel="away" />
    <figcaption class="tr-wrap tr-label">
      <span>{{ caption }}</span>
      <span v-if="hint" class="tr-soft">{{ hint }}</span>
    </figcaption>
  </figure>
</template>

<style>
.tr-pic {
  position: relative;
}
.tr-pic canvas {
  display: block;
  width: 100%;
  height: clamp(420px, 88svh, 58vw);
  touch-action: pan-y;
}
.tr-pic figcaption {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding-block: 0 18px;
  pointer-events: none;
}
.tr-pic figcaption span {
  padding: 5px 8px 4px;
  background: var(--tr-night);
}
/* Au téléphone, la légende passe dessous : l'image reste entière */
@media (max-width: 720px) {
  .tr-pic canvas {
    height: min(138vw, 82svh);
  }
  .tr-pic figcaption {
    position: static;
    display: grid;
    gap: 2px;
    padding-block: 14px 18px;
  }
  .tr-pic figcaption span {
    padding: 0;
  }
}
</style>
