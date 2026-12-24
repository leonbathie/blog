<script setup>
import { objectRelief } from '../workshop.js'
import Print from './Print.vue'

/** Un objet du livre dans sa cuvette (objects.js) */
defineProps({
  name: { type: String, required: true },
  lines: { type: Object, default: () => ({}) },
})
</script>

<template>
  <span class="mono-plate mono-object"><Print :id="name" :source="() => objectRelief(name)" :lines="lines" :ratio="4 / 3" /></span>
</template>

<style>
.mono-object {
  aspect-ratio: 4 / 3;
  padding: 3%;
}
</style>
