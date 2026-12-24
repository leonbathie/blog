<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { themeLabel } from '../../leontechlab/i18n.js'
import { INKS, ink, setInk } from '../inks.js'
import { plain, wordsOf } from '../loom.js'
import { still } from '../motion.js'
import { content, month, num, t, typeset } from '../text.js'
import Band from './Band.vue'
import Go from './Go.vue'

/** Ouverture : la bande des articles, le nom en très grand, et une recherche qui allume les fils */
const { stage, go } = inject('trame')
const { active, number } = useThemes()

const band = ref(null)
const web = shallowRef({ segments: [], per: 1, total: 0 })
const cloth = computed(() => [...content.value.articles].reverse())
const latest = computed(() => content.value.articles[0])
const total = computed(() => cloth.value.reduce((n, a) => n + wordsOf(a).length, 0))

onMounted(() => (stage.band = band.value))
onBeforeUnmount(() => (stage.band = null))

/* ---------- Lire la bande au doigt ---------- */
const tip = shallowRef(null)
function touch({ bar, x, width }) {
  const words = bar.words.slice(0, 14).map((w) => w.text)
  if (bar.words.length > words.length) words.push('…')
  tip.value = { x, end: x > width * 0.58, title: bar.article.title, words: words.join(' ') }
}
const openAt = (bar) => go({ name: 'article', params: { slug: bar.article.slug } }, { at: bar.from / wordsOf(bar.article).length })

/* ---------- Axe : un repère par article ---------- */
const only = ref('')
const short = (date, w) => (w > 84 ? month(date, 'short') : w > 47 ? date.split('-').reverse().join('/').replace('/20', '/') : '')

/* ---------- Recherche dans le texte ---------- */
const query = ref('')
const hits = computed(() => {
  const needle = plain(query.value.trim())
  if (needle.length < 2) return null
  const found = []
  for (const article of content.value.articles) {
    const words = wordsOf(article)
    let first = -1
    let count = 0
    words.forEach((w, i) => {
      if (!w.key.includes(needle)) return
      if (first < 0) first = i
      count++
    })
    if (count) found.push({ article, count, at: first / words.length })
  }
  return found.sort((a, b) => b.count - a.count)
})
const verdict = computed(() => {
  if (!hits.value) return ''
  const n = num(hits.value.reduce((sum, h) => sum + h.count, 0))
  const key = !hits.value.length ? 'none' : hits.value.length === 1 ? 'hit' : 'hits'
  return t(`hero.${key}`, { q: query.value.trim(), n, a: hits.value.length })
})

/* ---------- Le nom : les lettres s'élargissent sous le pointeur, la ligne garde sa largeur ---------- */
const lines = computed(() => content.value.profile.name.split(/\s+/))
const longest = computed(() => Math.max(...lines.value.map((line) => line.length)))
const word = ref(null)
const REST = 72
let widths = []
let aim = null
let raf = 0
function breathe() {
  raf = 0
  let moving = false
  word.value?.querySelectorAll('.tr-word__line').forEach((line, l) => {
    const letters = [...line.querySelectorAll('b')]
    const row = (widths[l] ??= letters.map(() => REST))
    const goal = letters.map((el) => {
      if (!aim) return REST
      const box = el.getBoundingClientRect()
      const d = Math.hypot(box.left + box.width / 2 - aim.x, (box.top + box.height / 2 - aim.y) * 0.8)
      return REST + 74 * Math.exp(-((d / 170) ** 2))
    })
    const scale = (REST * goal.length) / goal.reduce((a, b) => a + b, 0)
    letters.forEach((el, i) => {
      const next = Math.min(150, Math.max(50, goal[i] * scale))
      row[i] += (next - row[i]) * 0.16
      if (Math.abs(next - row[i]) > 0.15) moving = true
      el.style.fontStretch = `${row[i].toFixed(1)}%`
    })
  })
  if (moving) raf = requestAnimationFrame(breathe)
}
function lean(event) {
  if (still.value || event.pointerType === 'touch') return
  aim = event.type === 'pointerleave' ? null : { x: event.clientX, y: event.clientY }
  if (!raf) raf = requestAnimationFrame(breathe)
}
onBeforeUnmount(() => cancelAnimationFrame(raf))

const nextInk = () => setInk(INKS[(INKS.indexOf(ink.value) + 1) % INKS.length].id)
</script>

<template>
  <section class="tr-hero tr-cross" data-tone="paper" data-nav="home">
    <div class="tr-wrap tr-hero__in">
      <ul class="tr-hero__data tr-label">
        <li>{{ t('hero.form', { n: number(active), x: themeLabel(active).name }) }}</li>
        <li>{{ t('hero.count', { a: cloth.length, w: num(total) }) }}</li>
        <li>{{ t('hero.latest', { d: month(latest.date) }) }}</li>
        <li>{{ content.profile.city }}</li>
      </ul>

      <div class="tr-hero__band" @pointerleave="tip = null">
        <Band
          ref="band"
          :articles="cloth"
          :query="query"
          :only="only"
          :away="() => stage.away()"
          cloth
          @woven="web = $event"
          @touch="touch"
          @leave="tip = null"
          @pick="openAt"
        />
        <div v-if="tip" class="tr-tip" :class="{ 'is-end': tip.end }" :style="{ left: `${tip.x}px` }" aria-hidden="true">
          <p>{{ tip.words }}</p>
          <span class="tr-label">{{ tip.title }}</span>
        </div>
      </div>
      <ol class="tr-axis tr-label" :aria-label="t('nav.research')">
        <li v-for="s in web.segments" :key="s.article.slug" :style="{ left: `${s.x}px`, width: `${s.w}px` }">
          <Go
            :to="{ name: 'article', params: { slug: s.article.slug } }"
            :aria-label="`${s.article.title}, ${month(s.article.date)}`"
            @mouseenter="only = s.article.slug"
            @mouseleave="only = ''"
            @focus="only = s.article.slug"
            @blur="only = ''"
            >{{ short(s.article.date, s.w) }}</Go
          >
        </li>
      </ol>

      <div class="tr-hero__foot">
        <h1 ref="word" class="tr-word" :style="{ '--len': longest }" :aria-label="content.profile.name" @pointermove="lean" @pointerleave="lean">
          <span v-for="(line, l) in lines" :key="line" class="tr-word__line" aria-hidden="true"
            ><b v-for="(letter, i) in line" :key="i" :style="{ '--i': i + l * 3 }">{{ letter }}</b
            ><button v-if="l === lines.length - 1" type="button" class="tr-word__dot" tabindex="-1" @click="nextInk"
          /></span>
        </h1>

        <div class="tr-hero__side">
          <p class="tr-h3">{{ content.profile.role }}</p>
          <p class="tr-voice">{{ t('hero.lead', { n: web.per }) }}</p>
          <form class="tr-find" role="search" @submit.prevent="hits?.length && go({ name: 'article', params: { slug: hits[0].article.slug } }, { at: hits[0].at })">
            <label class="tr-label" for="tr-find">{{ t('hero.search') }}</label>
            <input
              id="tr-find"
              v-model="query"
              type="search"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              :placeholder="t('hero.sample')"
            />
            <p class="tr-find__say tr-label" role="status">{{ verdict }}</p>
            <ul v-if="hits?.length" class="tr-find__hits">
              <li v-for="h in hits.slice(0, 3)" :key="h.article.slug" @mouseenter="only = h.article.slug" @mouseleave="only = ''">
                <Go :to="{ name: 'article', params: { slug: h.article.slug } }" :at="h.at">
                  <span class="tr-label tr-num">{{ h.count }}</span
                  >{{ typeset(h.article.title) }}
                </Go>
              </li>
            </ul>
          </form>
          <Go class="tr-btn" :to="{ name: 'article', params: { slug: latest.slug } }">{{ t('hero.cta') }}</Go>
        </div>
      </div>
    </div>
  </section>
</template>

<style>
.tr-hero {
  --tr-cross-y: 0px;
  min-height: 100svh;
}
.tr-hero__in {
  display: flex;
  flex-direction: column;
  min-height: 100svh;
  padding-top: calc(var(--tr-bar) + 28px);
  padding-bottom: clamp(24px, 4vh, 44px);
}
.tr-hero__data {
  display: flex;
  justify-content: space-between;
  gap: 24px;
}
.tr-hero__band {
  position: relative;
  height: clamp(150px, 27vh, 300px);
  margin-top: 14px;
  background: var(--tr-bg);
  cursor: crosshair;
}
.tr-axis {
  position: relative;
  height: 28px;
  margin-top: 4px;
}
.tr-axis li {
  position: absolute;
  top: 0;
}
/* Le trait mesure 28 px, la zone à toucher 44 */
.tr-axis a {
  --tick: var(--tr-line);
  display: block;
  min-height: 44px;
  padding: 7px 0 0 7px;
  overflow: hidden;
  background: linear-gradient(var(--tick) 0 0) 0 0 / 1px 28px no-repeat;
  white-space: nowrap;
  transition: color 0.2s;
}
.tr-axis a:hover,
.tr-axis a:focus-visible {
  --tick: var(--tr-accent);
  color: var(--tr-accent);
}
.tr-tip {
  position: absolute;
  z-index: 5;
  top: calc(100% - 4px);
  width: min(330px, 78vw);
  padding: 12px 14px 11px;
  background: var(--tr-night);
  color: var(--tr-paper);
  pointer-events: none;
}
.tr-tip.is-end {
  transform: translateX(-100%);
}
.tr-tip p {
  font: italic 400 25px/1.12 var(--tr-voice);
  overflow-wrap: anywhere;
}
.tr-tip span {
  display: -webkit-box;
  margin-top: 8px;
  overflow: hidden;
  color: #a3a8b0;
  font-size: 11px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.tr-hero__foot {
  container-type: inline-size;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--tr-gutter);
  align-items: end;
  flex: 1;
  padding-top: clamp(20px, 3vh, 36px);
}
.tr-word {
  grid-column: 1 / 9;
  margin-top: 0.1em;
  /* La plus longue ligne remplit ses huit colonnes, sans jamais toucher la suivante */
  font: 900 min(65cqw / var(--len) / 0.578, 29svh) / 0.82 var(--tr-display);
  text-transform: uppercase;
  -webkit-user-select: none;
  user-select: none;
}
.tr-word__line {
  display: block;
  white-space: nowrap;
}
.tr-word b {
  display: inline-block;
  font-weight: 900;
  font-stretch: 72%;
  animation: tr-letter 0.7s var(--tr-ease) both;
  animation-delay: calc(var(--i) * 32ms);
}
@keyframes tr-letter {
  from {
    opacity: 0;
    transform: translateY(0.24em) scaleX(0.6);
  }
}
.tr-word__dot {
  position: relative;
  display: inline-block;
  width: 0.17em;
  height: 0.17em;
  margin-left: 0.05em;
  border-radius: 50%;
  background: var(--tr-key);
  transition: transform 0.35s var(--tr-ease);
}
.tr-word__dot::after {
  content: '';
  position: absolute;
  inset: -14px;
}
.tr-word__dot:hover {
  transform: scale(1.35);
}
.tr-hero__side {
  position: relative;
  grid-column: 9 / 13;
  display: grid;
  gap: 18px;
  justify-items: start;
  background: var(--tr-bg);
}
.tr-find {
  position: relative;
  width: 100%;
}
.tr-find input {
  display: block;
  width: 100%;
  height: 46px;
  margin-top: 6px;
  padding: 0 14px;
  border: 1px solid var(--tr-fg);
  border-radius: 0;
  background: transparent;
  font: 500 15px var(--tr-mono);
  font-stretch: 87.5%;
  appearance: none;
}
.tr-find input::placeholder {
  color: var(--tr-soft);
  opacity: 1;
}
.tr-find__say {
  min-height: 17px;
  margin-top: 8px;
}
.tr-find__hits {
  display: grid;
  margin-top: 4px;
  border-top: 1px solid var(--tr-line);
}
.tr-find__hits a {
  display: grid;
  grid-template-columns: 3.2ch 1fr;
  align-items: baseline;
  padding: 7px 0;
  border-bottom: 1px solid var(--tr-line);
  font-size: 15px;
  line-height: 1.3;
}
.tr-find__hits a:hover {
  color: var(--tr-accent);
}

@media (max-width: 1100px) {
  .tr-word {
    grid-column: 1 / -1;
    font-size: min(100cqw / var(--len) / 0.578, 30svh);
  }
  .tr-hero__side {
    grid-column: 1 / -1;
    margin-top: 28px;
  }
}
@media (min-width: 621px) and (max-width: 1100px) {
  .tr-hero__side {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto auto 1fr;
    grid-auto-flow: column;
    align-items: start;
    column-gap: calc(var(--tr-gutter) * 2);
  }
  .tr-hero__side > .tr-find {
    grid-area: 1 / 2 / span 3;
  }
}
@media (max-width: 860px) {
  .tr-hero__data {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 16px;
  }
  .tr-hero__data li:nth-child(even) {
    text-align: right;
  }
}
@media (max-width: 620px) {
  /* Deux lignes : la date du dernier article se lit déjà sur l'axe */
  .tr-hero__data li:nth-child(3) {
    display: none;
  }
  .tr-hero__data li:nth-child(4) {
    grid-area: 1 / 2;
  }
  .tr-hero__data li:nth-child(2) {
    grid-column: 1 / -1;
    text-align: left;
  }
  .tr-hero__in {
    padding-top: calc(var(--tr-bar) + 16px);
  }
  .tr-hero__band {
    height: clamp(130px, 22vh, 190px);
  }
  .tr-hero__side .tr-btn {
    width: 100%;
  }
}
</style>
