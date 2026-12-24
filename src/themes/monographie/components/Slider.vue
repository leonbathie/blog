<script setup>
/** Réglage du Laboratoire : une règle graduée et son curseur */
const model = defineModel({ type: Number, required: true })
defineProps({
  label: { type: String, required: true },
  /** Valeur telle qu'on la lit, avec son unité */
  text: { type: String, required: true },
  min: { type: Number, required: true },
  max: { type: Number, required: true },
  step: { type: Number, default: 1 },
})
</script>

<template>
  <label class="mono-slider">
    <span>{{ label }}</span>
    <output>{{ text }}</output>
    <input v-model.number="model" type="range" :min="min" :max="max" :step="step" :aria-label="label" :aria-valuetext="text" />
  </label>
</template>

<style>
.mono-slider {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0 16px;
}
.mono-slider output {
  font: 600 1.375rem/1 var(--mono-title);
  font-variant-numeric: lining-nums tabular-nums;
}
.mono-slider input {
  grid-column: 1 / -1;
  width: 100%;
  height: 40px;
  appearance: none;
  background: none;
  cursor: grab;
}
.mono-slider input:active {
  cursor: grabbing;
}
.mono-slider input::-webkit-slider-runnable-track {
  height: 26px;
  background:
    linear-gradient(var(--mono-ink), var(--mono-ink)) 0 100% / 100% 1px no-repeat,
    repeating-linear-gradient(90deg, var(--mono-soft) 0 1px, transparent 1px calc((100% - 1px) / 40)) 0 100% / 100% 7px no-repeat,
    repeating-linear-gradient(90deg, var(--mono-ink) 0 1px, transparent 1px calc((100% - 1px) / 8)) 0 100% / 100% 13px no-repeat;
}
.mono-slider input::-moz-range-track {
  height: 26px;
  background:
    linear-gradient(var(--mono-ink), var(--mono-ink)) 0 100% / 100% 1px no-repeat,
    repeating-linear-gradient(90deg, var(--mono-soft) 0 1px, transparent 1px calc((100% - 1px) / 40)) 0 100% / 100% 7px no-repeat,
    repeating-linear-gradient(90deg, var(--mono-ink) 0 1px, transparent 1px calc((100% - 1px) / 8)) 0 100% / 100% 13px no-repeat;
}
.mono-slider input::-webkit-slider-thumb {
  width: 15px;
  height: 30px;
  margin-top: 1px;
  appearance: none;
  background: var(--mono-red);
  clip-path: polygon(0 0, 100% 0, 100% 55%, 50% 100%, 0 55%);
}
.mono-slider input::-moz-range-thumb {
  width: 15px;
  height: 30px;
  border: 0;
  border-radius: 0;
  background: var(--mono-red);
  clip-path: polygon(0 0, 100% 0, 100% 55%, 50% 100%, 0 55%);
}
</style>
