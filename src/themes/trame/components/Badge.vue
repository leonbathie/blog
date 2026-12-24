<script setup>
import { computed, ref } from 'vue'
import { content, month, t, typeset } from '../text.js'
import Band from './Band.vue'
import Go from './Go.vue'
import IconDots from './IconDots.vue'

/** Un article en badge de conférence : vignette en pastilles, titre, et sa propre bande de texte */
const props = defineProps({ article: { type: Object, required: true }, serial: { type: Number, required: true } })
const alive = ref(false)
const ICONS = { 'speech-ai': 'mic', security: 'chip', industrial: 'gear' }
const icon = computed(() => props.article.icon ?? ICONS[props.article.category] ?? 'computer')
const domain = computed(() => content.value.categories.find((c) => c.id === props.article.category)?.label)
const strip = computed(() => [props.article])
</script>

<template>
  <Go
    class="tr-badge"
    data-tone="night"
    :to="{ name: 'article', params: { slug: article.slug } }"
    @pointerenter="alive = true"
    @pointerleave="alive = false"
    @focus="alive = true"
    @blur="alive = false"
  >
    <span class="tr-badge__slot" aria-hidden="true" />
    <span class="tr-badge__row tr-label"
      ><span>LeonTechLab</span><span class="tr-num">{{ String(serial).padStart(3, '0') }}</span></span
    >
    <IconDots :name="icon" :alive="alive" />
    <span class="tr-label tr-soft">{{ domain }}</span>
    <span class="tr-badge__title">{{ typeset(article.title) }}</span>
    <span class="tr-badge__band"><Band :articles="strip" :pitch="4.6" night /></span>
    <span class="tr-badge__row tr-label tr-soft"
      ><span>{{ month(article.date, 'short') }}</span
      ><span>{{ t('research.min', { n: article.readTime }) }}</span></span
    >
  </Go>
</template>

<style>
.tr-badge {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 9px;
  width: var(--bw);
  height: calc(var(--bw) * 1.56);
  padding: 26px 14px 13px;
  text-align: left;
  transition: box-shadow 0.25s;
}
.tr-badge:hover,
.tr-badge:focus-visible {
  box-shadow: 0 0 0 4px var(--tr-key);
}
.tr-badge__slot {
  position: absolute;
  top: 9px;
  left: 50%;
  width: 52px;
  height: 8px;
  border-radius: 4px;
  background: var(--tr-paper);
  transform: translateX(-50%);
}
.tr-badge__row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.tr-badge__title {
  display: -webkit-box;
  flex: 1;
  overflow: hidden;
  font: 900 calc(var(--bw) * 0.0665) / 1 var(--tr-display);
  font-stretch: 70%;
  text-transform: uppercase;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 5;
}
.tr-badge__band {
  height: 26px;
  flex: none;
}
.tr-badge__band .tr-band {
  pointer-events: none;
}
</style>
