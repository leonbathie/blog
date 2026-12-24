<script setup>
import { ref } from 'vue'
import { still } from '../motion.js'

/**
 * Le voile entre deux endroits du blog : la chaîne descend, la trame monte,
 * et l'on arrive de l'autre côté. Rien ne se passe en mouvement réduit.
 */
const THREADS = [3, 1, 5, 2, 1, 4, 2, 6, 1, 3, 2, 5, 1, 2, 4, 1, 3]
const state = ref('open')
const label = ref('')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function cover(text) {
  if (still.value) return
  label.value = text
  state.value = 'closed'
  await wait(470)
}
async function reveal() {
  if (still.value) return
  await wait(90)
  state.value = 'opening'
  await wait(520)
  if (state.value === 'opening') state.value = 'open'
}
defineExpose({ cover, reveal })
</script>

<template>
  <div class="tr-veil" :class="`is-${state}`" aria-hidden="true">
    <i v-for="(size, n) in THREADS" :key="n" :style="{ flexGrow: size, '--n': n }" />
    <span class="tr-big">{{ label }}</span>
  </div>
</template>

<style>
.tr-veil {
  position: fixed;
  z-index: 80;
  inset: 0;
  display: flex;
  pointer-events: none;
}
.tr-veil.is-closed {
  pointer-events: auto;
}
.tr-veil i {
  flex: 1 1 0;
  margin-right: -1px;
  background: var(--tr-night);
  transform: scaleY(0);
  transform-origin: 50% 100%;
  transition: transform 0.36s cubic-bezier(0.7, 0, 0.2, 1) calc(var(--n) * 6ms);
}
.tr-veil i:nth-child(even) {
  transform-origin: 50% 0;
}
.tr-veil i:nth-child(5n + 3) {
  background: var(--tr-key);
}
.tr-veil i:nth-child(11n + 9) {
  background: var(--tr-signal);
}
.tr-veil.is-closed i {
  transform: none;
}
.tr-veil.is-opening i {
  transform-origin: 50% 0;
}
.tr-veil.is-opening i:nth-child(even) {
  transform-origin: 50% 100%;
}
.tr-veil span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 4vw;
  color: var(--tr-paper);
  text-align: center;
  opacity: 0;
  transition: opacity 0.14s;
  mix-blend-mode: difference;
}
.tr-veil.is-closed span {
  opacity: 1;
  transition-delay: 0.2s;
}
</style>
