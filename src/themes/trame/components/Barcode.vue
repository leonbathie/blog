<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { code39 } from '../code39.js'

/**
 * Le nom d'un dépôt en Code 39, lisible par un vrai lecteur. Chaque module mesure un nombre
 * entier de pixels d'écran : sinon, deux barres égales ne le seraient plus une fois dessinées.
 * Au survol, un trait de lecture passe et chaque caractère répond.
 */
const props = defineProps({ text: { type: String, required: true } })
const MOST = 1.6 // px : la marge de l'étiquette (16 px) fait alors les dix modules blancs de la norme

const box = ref(null)
const room = ref({ px: 0, dpr: 1 })
let sizes = null
onMounted(() => {
  sizes = new ResizeObserver(([entry]) => {
    const dpr = window.devicePixelRatio || 1
    room.value = { px: Math.floor(entry.contentRect.width * dpr), dpr }
  })
  sizes.observe(box.value)
})
onBeforeUnmount(() => sizes?.disconnect())

const code = computed(() => {
  const { px, dpr } = room.value
  const cap = Math.max(1, Math.floor(MOST * dpr))
  const [three, half, two] = [3, 2.5, 2].map((wide) => {
    const lines = code39(props.text, wide)
    const unit = Math.min(cap, Math.floor(px / lines.width))
    return { ...lines, unit: (unit * wide) % 1 ? unit - 1 : unit }
  })
  // Les modules les plus gros d'abord ; barres larges de deux modules seulement si rien d'autre ne tient.
  const best = half.unit > three.unit ? half : three.unit ? three : two
  return { ...best, size: ((best.unit || px / best.width) * best.width) / dpr }
})
</script>

<template>
  <span ref="box" class="tr-bar39" aria-hidden="true">
    <span :style="{ width: `${code.size}px` }">
      <svg :viewBox="`0 0 ${code.width} 1`" preserveAspectRatio="none">
        <path v-for="(c, i) in code.chars" :key="i" :d="c.d" :style="{ '--k': (c.x + c.w / 2) / code.width }" />
      </svg>
      <i />
    </span>
  </span>
</template>

<style>
.tr-bar39 {
  display: block;
  height: 46px;
}
.tr-bar39 > span {
  position: relative;
  display: block;
  height: 100%;
}
.tr-bar39 svg {
  display: block;
  width: 100%;
  height: 100%;
  fill: var(--tr-night);
  shape-rendering: crispEdges;
}
.tr-bar39 i {
  position: absolute;
  inset: 0 auto 0 0;
  width: 2px;
  background: var(--tr-key);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--tr-key) 30%, transparent);
  opacity: 0;
}
:is(a:hover, a:focus-visible) > .tr-bar39 i {
  animation: tr-scan 0.8s linear;
}
:is(a:hover, a:focus-visible) > .tr-bar39 path {
  animation: tr-read 0.5s calc(var(--k) * 0.72s) both;
}
@keyframes tr-scan {
  from {
    left: 0;
    opacity: 1;
  }
  to {
    left: 100%;
    opacity: 1;
  }
}
@keyframes tr-read {
  0%,
  100% {
    fill: var(--tr-night);
  }
  30% {
    fill: var(--tr-key);
  }
}
</style>
