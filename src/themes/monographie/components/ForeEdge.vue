<script setup>
import { computed, ref } from 'vue'
import { clamp, onScroll } from '../../../core/motion.js'

/**
 * La tranche du livre : des pages encore à lire à droite de l'écran, des pages lues à gauche.
 * Elles passent une à une d'un bord à l'autre pendant la lecture, sans jamais sortir de la marge.
 */
const props = defineProps({
  /** Avancée de la lecture, de 0 à 1 */
  progress: { type: Number, required: true },
  pages: { type: Number, default: 20 },
})
const STEP = 3 // une page tous les 3 px
const room = ref(12)
onScroll(() => {
  const w = window.innerWidth
  room.value = Math.floor((Math.max(clamp(w * 0.044, 18, 72), (w - 1320) / 2) - 16) / STEP)
})
const all = computed(() => Math.min(props.pages, room.value))
const turned = computed(() => Math.round(props.progress * all.value))
</script>

<template>
  <div class="mono-edge" aria-hidden="true">
    <i :class="{ 'is-read': turned }" :style="{ width: `${turned * STEP}px` }" />
    <i :style="{ width: `${(all - turned) * STEP}px` }" />
    <b :style="{ transform: `scaleX(${progress})` }" />
  </div>
</template>

<style>
.mono-edge {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  pointer-events: none;
}
.mono-edge i {
  position: sticky;
  top: calc(var(--mono-bar) + 3px);
  height: calc(100svh - var(--mono-bar) - 3px);
  background: repeating-linear-gradient(90deg, var(--mono-ink) 0 1px, transparent 1px 3px);
  opacity: 0.55;
  transition: width 0.45s var(--mono-ease);
}
.mono-edge .is-read {
  border-right: 1px solid var(--mono-red);
}
/* Sur un petit écran, la tranche se couche sous le titre courant */
.mono-edge b {
  display: none;
  position: fixed;
  z-index: 21;
  top: var(--mono-bar);
  left: 0;
  width: 100%;
  height: 3px;
  background: var(--mono-red);
  transform-origin: 0 0;
}
@media (max-width: 1180px) {
  .mono-edge i {
    display: none;
  }
  .mono-edge b {
    display: block;
  }
}
</style>
