<script setup>
import { computed, useId } from 'vue'
import RichText from '../../../components/RichText.vue'

/** Un curseur : libellé (formules acceptées), valeur lisible, et un fil le long duquel glisse la navette */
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
    <output :for="id" class="tr-num">{{ value }}</output>
    <input :id="id" v-model.number="model" type="range" :min="min" :max="max" :step="step" :aria-valuetext="value" :style="{ '--k': k }" />
  </div>
</template>

<style>
.tr-slider {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 0 12px;
  font-size: 17px;
  font-weight: 500;
}
.tr-slider output {
  font-weight: 700;
}
/* À gauche de la navette, le fil est passé ; à droite, il reste à piquer */
.tr-slider input {
  --thumb: 40px;
  --at: calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--k));
  grid-column: 1 / -1;
  width: 100%;
  height: 42px;
  margin: 0;
  background:
    linear-gradient(var(--tr-fg) 0 0) 0 50% / var(--at) 6px no-repeat,
    repeating-linear-gradient(90deg, var(--tr-fg) 0 9px, transparent 9px 15px) 0 50% / 100% 2px no-repeat;
  cursor: grab;
  appearance: none;
  touch-action: pan-y;
}
.tr-slider input:active {
  cursor: grabbing;
}
/* La navette : effilée aux deux bouts, avec sa canette d'accent au milieu */
.tr-slider input::-webkit-slider-thumb {
  width: var(--thumb);
  height: 22px;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(90deg, transparent 12px, var(--tr-gold) 0 28px, transparent 0) 50% 50% / 100% 8px no-repeat, var(--tr-deep);
  appearance: none;
  transition: transform 0.2s var(--tr-ease);
}
.tr-slider input::-moz-range-thumb {
  width: var(--thumb);
  height: 22px;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(90deg, transparent 12px, var(--tr-gold) 0 28px, transparent 0) 50% 50% / 100% 8px no-repeat, var(--tr-deep);
  transition: transform 0.2s var(--tr-ease);
}
.tr-slider input:hover::-webkit-slider-thumb,
.tr-slider input:focus-visible::-webkit-slider-thumb {
  transform: scale(1.12);
}
.tr-slider input:hover::-moz-range-thumb,
.tr-slider input:focus-visible::-moz-range-thumb {
  transform: scale(1.12);
}
</style>
