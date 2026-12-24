<script setup>
import { ref } from 'vue'
import { still } from '../motion.js'

/**
 * Le voile entre deux endroits du blog : neuf duites se croisent, et le nom de la destination
 * se lit quand elles se rejoignent. Rien ne se passe en mouvement réduit.
 */
const ROWS = 9
const state = ref('open')
const label = ref('')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function cover(text) {
  if (still.value) return
  label.value = text
  state.value = 'closed'
  await wait(560)
}
async function reveal() {
  if (still.value) return
  await wait(140)
  state.value = 'opening'
  await wait(560)
  if (state.value === 'opening') state.value = 'open'
}
defineExpose({ cover, reveal })
</script>

<template>
  <div class="tr-veil" :class="`is-${state}`" :style="{ '--rows': ROWS }" aria-hidden="true">
    <i v-for="n in ROWS" :key="n" :style="{ '--n': n - 1 }"><span>{{ label }}</span></i>
  </div>
</template>

<style>
.tr-veil {
  position: fixed;
  z-index: 80;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.tr-veil.is-closed {
  pointer-events: auto;
}
.tr-veil i {
  --color: var(--tr-deep);
  position: absolute;
  top: calc(100% / var(--rows) * var(--n));
  left: 0;
  width: 100%;
  height: calc(100% / var(--rows));
  overflow: hidden;
  background: repeating-linear-gradient(90deg, rgb(0 0 0 / 0.16) 0 1px, transparent 1px 6px), var(--color);
  box-shadow: 0 1px 0 var(--color);
  color: var(--tr-cotton);
  font-style: normal;
  transform: translateX(-101%);
  transition: transform 0.4s cubic-bezier(0.5, 0, 0.15, 1) calc(var(--n) * 13ms);
}
.tr-veil i:nth-child(even) {
  --color: var(--tr-mid);
  transform: translateX(101%);
}
.tr-veil.is-open i {
  transition: none;
  visibility: hidden;
}
.tr-veil.is-closed i:nth-child(n) {
  transform: none;
}
.tr-veil.is-opening i {
  transform: translateX(101%);
}
.tr-veil.is-opening i:nth-child(even) {
  transform: translateX(-101%);
}
/* Chaque duite porte sa tranche du mot */
.tr-veil span {
  position: absolute;
  top: calc(var(--n) * -100%);
  left: 0;
  display: grid;
  place-items: center;
  width: 100%;
  height: calc(var(--rows) * 100%);
  font: 800 clamp(64px, 15vw, 260px) / 1 var(--tr-display);
  white-space: nowrap;
}
</style>
