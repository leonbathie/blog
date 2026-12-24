<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { still } from '../motion.js'

/**
 * Un titre qui se tisse : ses rangs arrivent l'un après l'autre, par la gauche puis par la
 * droite, comme une navette. Le vrai texte reste en place ; les rangs ne sont que du décor.
 */
defineProps({ tag: { type: String, default: 'h2' }, text: { type: String, required: true } })
const ROWS = 7
const el = ref(null)
/** wait : pas encore vu ; pass : les rangs arrivent ; done : le texte seul */
const state = ref(still.value ? 'done' : 'wait')
let observer = null
let timer = 0
onMounted(() => {
  if (state.value === 'done') return
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      state.value = 'pass'
      timer = setTimeout(() => (state.value = 'done'), 1250)
    },
    { threshold: 0.25, rootMargin: '0px 0px -8% 0px' },
  )
  observer.observe(el.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(timer)
})
</script>

<template>
  <component :is="tag" ref="el" class="tr-title" :class="`is-${state}`">
    <span class="tr-title__text">{{ text }}</span>
    <span v-if="state !== 'done'" class="tr-title__rows" aria-hidden="true">
      <i v-for="n in ROWS" :key="n" :style="{ '--a': `${((n - 1) / ROWS) * 100}%`, '--b': `${(1 - n / ROWS) * 100}%`, '--n': n }">{{ text }}</i>
    </span>
  </component>
</template>

<style>
.tr-title {
  position: relative;
}
.tr-title:not(.is-done) .tr-title__text {
  opacity: 0;
}
.tr-title__text,
.tr-title__rows i {
  display: block;
  font-style: normal;
  /* Accents et jambages débordent de la ligne : on leur garde de la place dans chaque rang */
  padding-block: 0.12em;
  margin-block: -0.12em;
}
.tr-title__rows {
  position: absolute;
  inset: 0;
  overflow: visible;
  clip-path: inset(-0.2em 0);
}
.tr-title__rows i {
  position: absolute;
  inset: 0 0 auto;
  clip-path: inset(var(--a) 0 calc(var(--b) - 0.6px));
  transform: translateX(-104%);
  transition: transform 0.72s cubic-bezier(0.16, 0.84, 0.24, 1) calc(var(--n) * 62ms);
}
.tr-title__rows i:nth-child(even) {
  transform: translateX(104%);
}
.tr-title.is-pass .tr-title__rows i {
  transform: none;
}
</style>
