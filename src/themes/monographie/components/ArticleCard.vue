<script setup>
import PageLink from '../../../components/PageLink.vue'
import { objectOf } from '../objects.js'
import { month, t, typeset } from '../text.js'
import ObjectPlate from './ObjectPlate.vue'

/** Un article dans la table des planches : son objet, son titre, sa date */
defineProps({
  article: { type: Object, required: true },
  tag: { type: String, default: 'h3' },
  kicker: { type: String, default: '' },
})
</script>

<template>
  <PageLink class="mono-card" :to="{ name: 'article', params: { slug: article.slug } }">
    <ObjectPlate :name="objectOf(article)" />
    <span v-if="kicker" class="mono-note">{{ kicker }}</span>
    <component :is="tag" class="mono-h3">{{ typeset(article.title) }}</component>
    <span class="mono-note">{{ month(article.date) }}, {{ t('reader.minutes', { n: article.readTime }) }}</span>
  </PageLink>
</template>

<style>
/* Colonne bornée : Safari donnerait sinon à la carte la largeur réelle de sa toile */
.mono-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 8px;
}
.mono-card .mono-object {
  margin-bottom: 10px;
}
.mono-card .mono-h3 {
  transition: color 0.2s;
}
.mono-card:hover .mono-h3 {
  color: var(--mono-red);
}
</style>
