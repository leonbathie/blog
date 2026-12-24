<script setup>
import { ref } from 'vue'
import { useCanvas } from '../canvas.js'
import { dye } from '../dyes.js'
import { clamp, mix, noise, onScroll, still } from '../motion.js'

/**
 * La ligne de trempage, entre deux bains. Chaque fil boit la teinture à sa hauteur,
 * et elle monte un peu quand on descend dans la page.
 */
const props = defineProps({
  /** Teinte du bain qui commence : clé d'un bain de dyes.js */
  into: { type: String, required: true },
})
const canvas = ref(null)
const THREAD = 3
let rise = still.value ? 1 : 0
let shape = []

/** Hauteur bue par chaque fil : des paquets de fils liés ensemble, comme pour un ikat, et un peu de hasard */
function soak({ w }) {
  let bundle = 0
  let left = 0
  shape = Array.from({ length: Math.ceil(w / THREAD) }, (_, i) => {
    if (!left--) {
      left = 3 + Math.floor(noise(i * 5 + 2) * 9)
      bundle = noise(i * 11 + 7)
    }
    const swell = 0.5 + 0.5 * Math.sin(i * 0.021 + 1.3) * Math.sin(i * 0.0067 + 0.4)
    return 0.12 + swell * 0.34 + bundle * 0.32 + noise(i * 3 + 1) * 0.22
  })
}
function draw(ctx, { h }) {
  ctx.fillStyle = dye.value[props.into]
  shape.forEach((k, i) => {
    const top = h * k * mix(0.35, 1, rise)
    // La teinture s'éclaircit vers la pointe du fil
    for (const [part, alpha] of [[1, 0.34], [0.82, 0.5], [0.66, 1]]) {
      ctx.globalAlpha = alpha
      ctx.fillRect(i * THREAD, h - top * part, THREAD, top * part + 1)
    }
  })
  return false
}
const toile = useCanvas(canvas, draw, { maxDpr: 1.5, resized: soak })
onScroll(() => {
  if (still.value || !canvas.value) return
  const { top } = canvas.value.getBoundingClientRect()
  const next = clamp(1.15 - top / window.innerHeight)
  if (Math.abs(next - rise) < 0.004) return
  rise = next
  toile.wake()
})
</script>

<template>
  <canvas ref="canvas" class="tr-dip" aria-hidden="true" />
</template>

<style>
.tr-dip {
  position: absolute;
  inset: auto 0 calc(100% - 1px);
  width: 100%;
  height: var(--tr-dip);
  pointer-events: none;
}
</style>
