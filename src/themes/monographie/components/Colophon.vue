<script setup>
import { computed } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { content, count, t } from '../text.js'
import { pictureRelief } from '../workshop.js'
import Print from './Print.vue'

/** Fin du livre : les autres formes du blog, comme autant d'états d'une même gravure */
const { themes, active, archive, setTheme, number } = useThemes()
const previews = import.meta.glob('../../trame/img/formes/*.webp', { eager: true, import: 'default' })
const states = computed(() => themes.map((theme) => ({ ...theme, src: previews[`../../trame/img/formes/${theme.id}.webp`], n: number(theme) })))
const source = (src) => (w, h) => pictureRelief(src, w * 2, h * 2, { gamma: 0.75, bump: 0.35, focus: [0.5, 0] })
const LINES = { pitch: 2.9, amp: 5, base: 0.06, swell: 0.1, tone: 0.84 }
const links = computed(() => content.value.profile.links)
</script>

<template>
  <footer class="mono-colophon">
    <section v-if="archive" class="mono-wrap" aria-labelledby="mono-states">
      <header class="mono-title">
        <h2 id="mono-states" class="mono-h2">{{ t('colophon.title', { count: count(themes.length) }) }}</h2>
        <p class="mono-note">{{ t('colophon.text', { count: count(themes.length) }) }}</p>
      </header>
      <ol class="mono-states">
        <li v-for="state in states" :key="state.id">
          <button type="button" :aria-current="state.id === active.id ? 'true' : undefined" :aria-label="t('colophon.open', { name: state.name })" @click="setTheme(state.id)">
            <span class="mono-plate"><Print v-if="state.src" :source="source(state.src)" :lines="LINES" /></span>
            <span class="mono-note">{{ t(state.n === 1 ? 'colophon.first' : 'colophon.number', { n: state.n }) }}</span>
            <strong>{{ state.name }}</strong>
            <em v-if="state.id === active.id">{{ t('colophon.current') }}</em>
          </button>
        </li>
      </ol>
    </section>
    <div class="mono-wrap mono-colophon__end">
      <hr class="mono-rule" />
      <p>{{ t('colophon.made') }}</p>
      <p>
        <a class="mono-link" :href="links.github" target="_blank" rel="noopener">GitHub</a>
        <a class="mono-link" :href="links.linkedin" target="_blank" rel="noopener">LinkedIn</a>
        <a class="mono-link" :href="`mailto:${links.email}`">{{ t('about.mail') }}</a>
      </p>
    </div>
  </footer>
</template>

<style>
.mono-colophon {
  padding-block: clamp(88px, 11vw, 168px) 44px;
}
.mono-states {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 34px clamp(16px, 2vw, 30px);
}
.mono-states button {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  text-align: left;
}
.mono-states .mono-plate {
  aspect-ratio: 16 / 9;
  margin-bottom: 10px;
  padding: 3%;
}
.mono-states strong {
  font: 600 1.25rem/1.2 var(--mono-title);
  transition: color 0.2s;
}
.mono-states button:hover strong,
.mono-states [aria-current] strong,
.mono-states em {
  color: var(--mono-red);
}
.mono-colophon__end {
  padding-top: clamp(64px, 8vw, 112px);
  text-align: center;
}
.mono-colophon__end p {
  max-width: 32em;
  margin: 26px auto 0;
  text-wrap: balance;
}
.mono-colophon__end .mono-link {
  display: inline-block;
  padding: 8px 10px;
}
@media (max-width: 860px) {
  .mono-states {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
