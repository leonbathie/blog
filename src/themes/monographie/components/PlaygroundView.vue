<script setup>
import { computed } from 'vue'
import PageLink from '../../../components/PageLink.vue'
import { LABS, labOf } from '../labs.js'
import { content, t, typeset } from '../text.js'
import LabGlitch from './LabGlitch.vue'
import LabPqc from './LabPqc.vue'
import LabPulaar from './LabPulaar.vue'
import LabWeibull from './LabWeibull.vue'

/** Le Laboratoire : quatre figures à manipuler, une par adresse #/labo/<id> */
const props = defineProps({ module: { type: String, default: '' } })
const FIGURES = { weibull: LabWeibull, glitch: LabGlitch, pulaar: LabPulaar, pqc: LabPqc }

const lab = computed(() => labOf(props.module))
const related = computed(() => content.value.articles.filter((article) => article.lab === lab.value.id))
</script>

<template>
  <section class="mono-wrap mono-bench">
    <h1 class="mono-hidden">{{ t('lab.title') }}</h1>
    <nav class="mono-tabs" :aria-label="t('lab.title')">
      <PageLink v-for="(item, i) in LABS" :key="item.id" :to="{ name: 'lab', params: { module: item.id } }" quiet :aria-current="item.id === lab.id ? 'page' : undefined">
        <span class="mono-note">{{ t('lab.figure', { n: i + 1 }) }}</span>
        {{ t(`lab.${item.id}.name`) }}
      </PageLink>
    </nav>

    <header class="mono-bench__head">
      <h2 class="mono-h1">{{ t(`lab.${lab.id}.title`) }}</h2>
      <div>
        <p>{{ t(`lab.${lab.id}.text`) }}</p>
        <p v-for="article in related" :key="article.slug" class="mono-note mono-bench__from">
          <span aria-hidden="true">☞</span>
          <PageLink class="mono-link" :to="{ name: 'article', params: { slug: article.slug } }">{{ typeset(article.title) }}</PageLink>
        </p>
      </div>
    </header>

    <component :is="FIGURES[lab.id]" :key="lab.id" />
  </section>
</template>

<style>
.mono-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid var(--mono-ink);
}
.mono-tabs a {
  position: relative;
  padding: 10px 14px 14px 0;
  font: 500 clamp(1.15rem, 1.9vw, 1.6rem)/1.15 var(--mono-title);
  transition: color 0.2s;
}
.mono-tabs .mono-note {
  display: block;
  margin-bottom: 4px;
  font-family: var(--mono-text);
  font-style: italic;
}
.mono-tabs a:hover,
.mono-tabs a[aria-current] {
  color: var(--mono-red);
}
.mono-tabs a[aria-current]::after {
  content: '';
  position: absolute;
  right: 12px;
  bottom: -2px;
  left: 0;
  height: 3px;
  background: var(--mono-red);
}
.mono-bench__head {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  align-items: end;
  gap: 20px clamp(28px, 6vw, 110px);
  margin-block: clamp(34px, 4vw, 60px) clamp(26px, 3vw, 44px);
}
.mono-bench__head .mono-h1 {
  font-size: clamp(2.1rem, 4.4vw, 3.9rem);
}
.mono-bench__from {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

/* ---------- Commun aux figures ---------- */
.mono-lab {
  display: grid;
  gap: clamp(26px, 3.4vw, 48px);
}
.mono-lab__figure {
  display: block;
  width: 100%;
  height: clamp(340px, 40vw, 560px);
}
.mono-lab__panel {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px clamp(28px, 6vw, 110px);
}
.mono-lab__settings {
  display: grid;
  align-content: start;
  gap: 14px;
}
.mono-lab__reading {
  display: grid;
  align-content: start;
  gap: 10px;
}
.mono-lab__reading .mono-choices {
  margin-top: 14px;
}
.mono-lab__big {
  font: 500 clamp(3.6rem, 7vw, 6rem)/0.9 var(--mono-title);
  font-variant-numeric: lining-nums tabular-nums;
}
.mono-lab__verdict {
  font: 500 clamp(1.4rem, 2.2vw, 1.9rem)/1.24 var(--mono-title);
  text-wrap: balance;
}
.mono-lab__verdict.is-hot {
  color: var(--mono-red);
}
.mono-lab__facts > div {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 9px 0;
  border-bottom: 1px solid var(--mono-hair);
}
.mono-lab__facts dd {
  font-weight: 600;
  text-align: right;
}
.mono-lab__go {
  min-width: 150px;
}
.mono-lab__code {
  margin-top: 14px;
}
.mono-lab__legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 18px 40px;
}
.mono-lab__legend p {
  flex: 1 1 320px;
  max-width: 44em;
}
.mono-btn:disabled {
  opacity: 0.4;
  pointer-events: none;
}
@media (max-width: 860px) {
  .mono-bench__head,
  .mono-lab__panel {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 560px) {
  .mono-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
