<script setup>
import { ref, watch } from 'vue'
import { ICON_H, ICON_W, iconPixels } from '../../leontechlab/icons.js'
import { dot, useCanvas } from '../canvas.js'
import { PAPER, ink } from '../inks.js'

/** Une vignette pixel art du blog, repassée en pastilles ; elle ondule quand `alive` */
const props = defineProps({ name: { type: String, required: true }, alive: Boolean })
const canvas = ref(null)

/** Par couleur : [colonne, ligne, luminance] */
let inked = { paper: [], key: [], signal: [] }
function read() {
  inked = { paper: [], key: [], signal: [] }
  iconPixels(props.name).forEach((p, i) => {
    const [r, g, b] = [p & 255, (p >> 8) & 255, (p >> 16) & 255]
    const light = Math.min(1, ((0.3 * r + 0.59 * g + 0.11 * b) / 255) * 1.4)
    if (light < 0.02) return
    const max = Math.max(r, g, b)
    const vivid = max && ((max - Math.min(r, g, b)) / max) * (max / 255) > 0.5
    const warm = vivid && max === r && g > b
    inked[warm ? 'signal' : vivid ? 'key' : 'paper'].push([i % ICON_W, Math.floor(i / ICON_W), light])
  })
}
read()

let wave = 0
function draw(ctx, { w, now, dt, still }) {
  const cell = w / ICON_W
  wave = still ? 0 : wave + ((props.alive ? 1 : 0) - wave) * Math.min(1, dt * 6)
  for (const [group, color] of [
    ['paper', PAPER],
    ['key', ink.value.night],
    ['signal', ink.value.signal],
  ]) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (const [x, y, light] of inked[group]) {
      const swell = wave > 0.01 ? 1 + wave * 0.34 * Math.sin(Math.hypot(x - ICON_W / 2, y - ICON_H / 2) * 0.42 - now * 0.007) : 1
      dot(ctx, (x + 0.5) * cell, (y + 0.5) * cell, cell * 0.52 * Math.sqrt(light) * swell)
    }
    ctx.fill()
  }
  return props.alive || wave > 0.01
}
const toile = useCanvas(canvas, draw)
watch(() => props.name, () => (read(), toile.wake()))
watch(() => props.alive, toile.wake)
</script>

<template>
  <canvas ref="canvas" class="tr-icon" aria-hidden="true" />
</template>

<style>
.tr-icon {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
}
</style>
