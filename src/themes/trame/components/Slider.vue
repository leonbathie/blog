<script setup>
import { computed, useId } from 'vue'
import RichText from '../../../components/RichText.vue'

/** Un curseur : libellé (formules acceptées), valeur lisible, et une glissière graduée */
const model = defineModel({ type: Number, required: true })
const props = defineProps({
  label: { type: String, required: true },
  min: { type: Number, required: true },
  max: { type: Number, required: true },
  step: { type: Number, default: 1 },
  value: { type: String, required: true },
})
const id = useId()
const k = computed(() => (model.value - props.min) / (props.max - props.min))
</script>

<template>
  <div class="tr-slider">
    <label :for="id"><RichText :text="label" /></label>
    <output :for="id" class="tr-label tr-num">{{ value }}</output>
    <input :id="id" v-model.number="model" type="range" :min="min" :max="max" :step="step" :aria-valuetext="value" :style="{ '--k': k }" />
  </div>
</template>

<style>
.tr-slider {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0 12px;
  font-size: 15px;
  font-weight: 500;
}
.tr-slider output {
  font-weight: 700;
}
.tr-slider input {
  --thumb: 12px;
  grid-column: 1 / -1;
  width: 100%;
  height: 40px;
  margin: 0;
  background:
    linear-gradient(var(--tr-fg) 0 0) 0 50% / calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--k)) 5px no-repeat,
    repeating-linear-gradient(90deg, var(--tr-fg) 0 1px, transparent 1px calc((100% - 1px) / 20)) 0 50% / 100% 11px no-repeat;
  cursor: grab;
  appearance: none;
  touch-action: pan-y;
}
.tr-slider input:active {
  cursor: grabbing;
}
.tr-slider input::-webkit-slider-thumb {
  width: var(--thumb);
  height: 30px;
  border: 0;
  border-radius: 0;
  background: var(--tr-key);
  box-shadow: 0 0 0 3px var(--tr-bg);
  appearance: none;
  transition: transform 0.2s var(--tr-ease);
}
.tr-slider input::-moz-range-thumb {
  width: var(--thumb);
  height: 30px;
  border: 0;
  border-radius: 0;
  background: var(--tr-key);
  box-shadow: 0 0 0 3px var(--tr-bg);
  transition: transform 0.2s var(--tr-ease);
}
.tr-slider input:hover::-webkit-slider-thumb,
.tr-slider input:focus-visible::-webkit-slider-thumb {
  transform: scaleY(1.25);
}
.tr-slider input:hover::-moz-range-thumb,
.tr-slider input:focus-visible::-moz-range-thumb {
  transform: scaleY(1.25);
}
</style>
