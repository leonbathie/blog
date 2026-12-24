<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import RichText from '../../../components/RichText.vue'
import { copyText } from '../../../core/clipboard.js'
import { outline, wordsOf } from '../loom.js'
import { clamp, onScroll } from '../motion.js'
import { clock, content, lang, month, t, typeset } from '../text.js'
import Band from './Band.vue'
import Go from './Go.vue'

/**
 * Un article comme une piste : ses mots en bande, une tête de lecture et un compteur.
 * La bande, le sommaire et la page avancent ensemble, dans les trois sens.
 */
const props = defineProps({ article: { type: Object, required: true } })
const { say } = inject('trame')

const page = computed(() => outline(props.article))
const strip = computed(() => [props.article])
const domain = computed(() => content.value.categories.find((c) => c.id === props.article.category)?.label)
const metrics = computed(() => props.article.metrics.split('|').map((m) => m.trim()).filter(Boolean))
const labs = { pulaar: 'pulaar', glitch: 'glitch', weibull: 'weibull', pqc: 'pqc' }
const model = computed(() => labs[props.article.lab] ?? null)
const near = computed(() => {
  const list = content.value.articles
  const i = list.findIndex((a) => a.slug === props.article.slug)
  return [
    { key: 'older', article: list[i + 1] },
    { key: 'newer', article: list[i - 1] },
  ].filter((n) => n.article)
})

/* ---------- Correspondance entre la page et le texte : [ordonnée, avancement] ---------- */
const root = ref(null)
const body = ref(null)
const LINE = 0.36 // hauteur de l'écran où se pose le regard
let marks = []
function measure() {
  if (!body.value) return
  const top = (el) => el.getBoundingClientRect().top + window.scrollY
  const words = wordsOf(props.article).length
  const lead = (props.article.title.split(/\s+/).length + props.article.abstract.split(/\s+/).length) / words
  const end = top(body.value) + body.value.offsetHeight
  marks = [
    [window.innerHeight * LINE, 0],
    [top(body.value), lead],
    ...page.value.toc.map((s) => [top(document.getElementById(s.id)), s.at]),
    [end, 1],
  ].filter(([y, at], i, all) => !i || (y > all[i - 1][0] && at >= all[i - 1][1]))
}
/** Interpole d'une colonne à l'autre : page → texte (0, 1) ou texte → page (1, 0) */
function convert(value, from, to) {
  const i = marks.findIndex((m) => m[from] > value)
  if (i === 0) return marks[0]?.[to] ?? 0
  if (i < 0) return marks.at(-1)?.[to] ?? 0
  const [a, b] = [marks[i - 1], marks[i]]
  return a[to] + ((value - a[from]) / (b[from] - a[from] || 1)) * (b[to] - a[to])
}

const head = ref(0)
const refresh = onScroll((y) => (head.value = clamp(convert(y + window.innerHeight * LINE, 0, 1))))
const section = computed(() => page.value.toc.findLast((s) => head.value >= s.at - 0.002)?.id)

/** Amène un passage sous les yeux et l'éclaire un instant */
function seek(at, smooth = false) {
  measure()
  const y = convert(clamp(at), 1, 0)
  window.scrollTo({ top: y - window.innerHeight * LINE, behavior: smooth ? 'smooth' : 'instant' })
  const blocks = [...body.value.children]
  const target = blocks.find((el) => el.getBoundingClientRect().bottom + window.scrollY > y)
  if (!target || at <= marks[1]?.[1]) return
  target.classList.remove('is-found')
  void target.offsetWidth
  target.classList.add('is-found')
}
defineExpose({ seek })

let sizes = null
onMounted(async () => {
  sizes = new ResizeObserver(() => {
    measure()
    refresh()
  })
  sizes.observe(root.value)
  await nextTick()
  measure()
})
onBeforeUnmount(() => sizes?.disconnect())

/* ---------- Bande ---------- */
const tip = shallowRef(null)
const touch = ({ bar, x, width }) =>
  (tip.value = {
    x,
    end: x > width * 0.6,
    words: bar.words.slice(0, 12).map((w) => w.text).join(' '),
    time: clock((bar.from / wordsOf(props.article).length) * props.article.readTime),
  })
const pick = (bar) => seek(bar.from / wordsOf(props.article).length, true)

async function cite() {
  say(t((await copyText(props.article.bibtex)) ? 'reader.copied' : 'reader.failed'))
}
</script>

<template>
  <article ref="root" class="tr-read">
    <header class="tr-read__head tr-cross" data-tone="paper" data-nav="research">
      <div class="tr-wrap">
        <Go class="tr-label tr-read__back" :to="{ name: 'articles' }"><span aria-hidden="true">←</span> {{ t('reader.back') }}</Go>
        <h1 class="tr-read__title">{{ typeset(article.title) }}</h1>
        <div class="tr-grid">
          <p class="tr-voice">{{ typeset(article.abstract) }}</p>
          <ul class="tr-read__facts tr-label">
            <li>{{ month(article.date) }}</li>
            <li>{{ domain }}</li>
            <li>{{ t('research.min', { n: article.readTime }) }}</li>
            <li>{{ t('reader.by', { x: content.profile.name }) }}</li>
            <li v-for="m in metrics" :key="m"><RichText class="tr-pill" :text="m" /></li>
          </ul>
        </div>
      </div>
    </header>

    <div class="tr-deck" data-tone="night">
      <div class="tr-wrap">
        <p class="tr-deck__time tr-num" aria-hidden="true">
          {{ clock(head * article.readTime) }}<span class="tr-label tr-soft">/ {{ clock(article.readTime) }}</span>
        </p>
        <div
          class="tr-deck__band"
          role="progressbar"
          :aria-label="t('reader.progress')"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(head * 100)"
          @pointerleave="tip = null"
        >
          <Band :articles="strip" :head="head" :pitch="7" night @touch="touch" @leave="tip = null" @pick="pick" />
          <div v-if="tip" class="tr-tip" :class="{ 'is-end': tip.end }" :style="{ left: `${tip.x}px` }" aria-hidden="true">
            <p>{{ tip.words }}</p>
            <span class="tr-label">{{ tip.time }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="tr-read__page" data-tone="paper" data-nav="research">
      <div class="tr-wrap tr-grid">
        <aside v-if="page.toc.length" class="tr-toc">
          <h2 class="tr-label">{{ t('reader.toc') }}</h2>
          <ol>
            <li v-for="s in page.toc" :key="s.id">
              <a :href="`#${s.id}`" :aria-current="section === s.id || undefined" @click.prevent="seek(s.at, true)">
                <span class="tr-label tr-num">{{ clock(s.at * article.readTime) }}</span>
                <span v-html="s.html" />
              </a>
            </li>
          </ol>
        </aside>

        <div class="tr-read__main">
          <p v-if="article.bodyLang !== lang" class="tr-pill">{{ t('reader.frOnly') }}</p>
          <!-- Markdown du dépôt, rendu par core/markdown.js : aucune saisie de visiteur -->
          <div ref="body" class="tr-prose" :lang="article.bodyLang" v-html="page.html" />

          <Go v-if="model" class="tr-try" data-tone="signal" :to="{ name: 'lab', params: { module: model } }">
            <span class="tr-label">{{ t('reader.try') }}</span>
            <span class="tr-h2">{{ t(`lab.tabs.${model}`) }}</span>
          </Go>

          <details v-if="article.bibtex" class="tr-cite">
            <summary class="tr-label">{{ t('reader.cite') }}</summary>
            <pre tabindex="0">{{ article.bibtex }}</pre>
            <button type="button" class="tr-btn" @click="cite">{{ t('reader.copy') }}</button>
          </details>
        </div>
      </div>
    </div>

    <nav class="tr-next" data-tone="key" data-nav="research" :aria-label="t('research.title')">
      <Go v-for="n in near" :key="n.key" :to="{ name: 'article', params: { slug: n.article.slug } }" :class="`is-${n.key}`">
        <span class="tr-label">{{ t(`reader.${n.key}`) }}, {{ month(n.article.date, 'short') }}</span>
        <span class="tr-next__title">{{ typeset(n.article.title) }}</span>
      </Go>
    </nav>
  </article>
</template>

<style>
.tr-read__head {
  position: relative;
  padding-block: calc(var(--tr-bar) + clamp(28px, 6svh, 72px)) clamp(36px, 6svh, 72px);
}
.tr-read__back {
  display: inline-block;
  padding-block: 12px;
}
.tr-read__back:hover {
  color: var(--tr-accent);
}
.tr-read__title {
  max-width: 22ch;
  margin: 14px 0 clamp(28px, 4vw, 56px);
  font: 900 clamp(34px, 6vw, 92px) / 0.88 var(--tr-display);
  font-stretch: 68%;
  text-transform: uppercase;
  text-wrap: balance;
  overflow-wrap: break-word;
}
.tr-read__head .tr-voice {
  grid-column: 1 / 8;
  max-width: 46ch;
}
.tr-read__facts {
  grid-column: 9 / 13;
  display: grid;
  gap: 7px;
  align-content: start;
  justify-items: start;
}

/* Platine : elle reste sous la barre pendant toute la lecture */
.tr-deck {
  position: sticky;
  z-index: 20;
  top: var(--tr-bar);
}
.tr-deck > .tr-wrap {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--tr-gutter);
  align-items: center;
  padding-block: 10px;
}
.tr-deck__time {
  min-width: 5.4ch;
  font: 900 clamp(26px, 2.9vw, 42px) / 1 var(--tr-display);
  font-stretch: 72%;
}
.tr-deck__time span {
  display: block;
  margin-top: 3px;
}
.tr-deck__band {
  position: relative;
  height: 60px;
  cursor: pointer;
}
.tr-deck .tr-tip {
  top: calc(100% + 10px);
  background: var(--tr-paper);
  color: var(--tr-night);
}
.tr-deck .tr-tip span {
  color: #5c6067;
}

.tr-read__page {
  padding-block: clamp(48px, 6vw, 96px);
}
.tr-read__page > .tr-grid {
  align-items: start;
}
.tr-toc {
  position: sticky;
  top: calc(var(--tr-bar) + 112px);
  grid-column: 1 / 5;
}
.tr-toc ol {
  margin-top: 12px;
  border-top: 1px solid var(--tr-line);
}
/* L'entrée active change de couleur, jamais de taille : au téléphone, tout l'article bougerait */
.tr-toc a {
  display: grid;
  grid-template-columns: 6ch 1fr;
  gap: 8px;
  align-items: baseline;
  padding: 11px 0 11px 14px;
  border-bottom: 1px solid var(--tr-line);
  box-shadow: inset 0 0 0 var(--tr-key);
  font-size: 15px;
  line-height: 1.35;
  transition:
    color 0.2s,
    box-shadow 0.3s var(--tr-ease);
}
.tr-toc a:hover,
.tr-toc a[aria-current] {
  color: var(--tr-accent);
}
.tr-toc a[aria-current] {
  box-shadow: inset 5px 0 0 var(--tr-key);
}
.tr-read__main {
  grid-column: 5 / 12;
  min-width: 0;
}
.tr-read__main > .tr-pill {
  margin-bottom: 24px;
}

.tr-prose {
  font-size: clamp(17px, 1.35vw, 19.5px);
  line-height: 1.62;
}
.tr-prose > * + * {
  margin-top: 1.25em;
}
.tr-prose > :not(pre, .math-block, table) {
  max-width: 66ch;
}
.tr-prose :is(h2, h3, h4) {
  margin-top: 2.1em;
  font: 900 clamp(23px, 2.2vw, 34px) / 0.98 var(--tr-display);
  font-stretch: 72%;
  text-transform: uppercase;
  text-wrap: balance;
}
.tr-prose > :is(h2, h3, h4):first-child {
  margin-top: 0;
}
/* Les lettres grecques n'ont pas de capitale à suivre : une formule garde sa casse */
.tr-prose .katex,
.tr-toc .katex {
  text-transform: none;
  font-stretch: 100%;
}
.tr-prose strong {
  font-weight: 650;
}
.tr-prose a {
  color: var(--tr-accent);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.tr-prose :is(ul, ol) {
  display: grid;
  gap: 0.55em;
  padding-left: 1.5em;
}
.tr-prose ul > li {
  position: relative;
}
.tr-prose ul > li::before {
  content: '';
  position: absolute;
  top: 0.62em;
  left: -1.2em;
  width: 0.42em;
  height: 0.42em;
  border-radius: 50%;
  background: var(--tr-key);
}
.tr-prose ol {
  list-style: decimal;
}
.tr-prose blockquote {
  padding-left: 1.2em;
  border-left: 5px solid var(--tr-key);
  font: italic 1.4em/1.24 var(--tr-voice);
}
.tr-prose :not(pre) > code {
  padding: 0.12em 0.36em;
  background: rgb(11 12 14 / 0.08);
}
.tr-prose pre,
.tr-cite pre {
  overflow-x: auto;
  padding: 20px;
  background: var(--tr-night);
  color: var(--tr-paper);
  font: 400 14px/1.65 var(--tr-mono);
  font-stretch: 87.5%;
}
.tr-prose pre code {
  font: inherit;
}
/* Ce qui se calcule est en couleur de signal, comme les fils de formules dans la bande */
.tr-prose .math-block {
  overflow-x: auto;
  padding: 16px 20px;
  background: var(--tr-signal);
  color: var(--tr-night);
}
.tr-prose table {
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 0.9em;
}
.tr-prose :is(th, td) {
  padding: 9px 14px 9px 0;
  border-bottom: 1px solid var(--tr-line);
  text-align: left;
}
.tr-prose .is-found {
  animation: tr-found 2.4s ease-out;
}
@keyframes tr-found {
  0%,
  35% {
    background-color: var(--tr-signal);
    box-shadow: 0 0 0 10px var(--tr-signal);
  }
}

.tr-try {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  gap: 10px;
  margin-top: 56px;
  padding: 26px 24px;
  transition: color 0.2s;
}
.tr-try::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  background: var(--tr-night);
  transform: translateY(101%);
  transition: transform 0.4s var(--tr-ease);
}
.tr-try:hover,
.tr-try:focus-visible {
  color: var(--tr-signal);
}
.tr-try:hover::before,
.tr-try:focus-visible::before {
  transform: none;
}
.tr-cite {
  margin-top: 32px;
  border-block: 1px solid var(--tr-line);
}
.tr-cite summary {
  padding-block: 16px;
  cursor: pointer;
}
.tr-cite .tr-btn {
  margin-block: 14px 20px;
}

.tr-next {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
}
.tr-next a {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  gap: 14px;
  align-content: space-between;
  min-height: 240px;
  padding: 28px var(--tr-side) 32px;
  transition: color 0.2s;
}
.tr-next a + a {
  border-left: 1px solid var(--tr-line);
}
.tr-next .is-newer {
  text-align: right;
}
.tr-next a::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  background: var(--tr-signal);
  transform: translateY(101%);
  transition: transform 0.45s var(--tr-ease);
}
.tr-next a:hover,
.tr-next a:focus-visible {
  color: var(--tr-night);
}
.tr-next a:hover::before,
.tr-next a:focus-visible::before {
  transform: none;
}
.tr-next a:focus-visible {
  outline-offset: -8px;
}
.tr-next__title {
  font: 900 clamp(24px, 2.8vw, 44px) / 0.92 var(--tr-display);
  font-stretch: 68%;
  text-transform: uppercase;
  text-wrap: balance;
}

@media (max-width: 980px) {
  .tr-read__head .tr-voice,
  .tr-read__facts,
  .tr-read__main {
    grid-column: 1 / -1;
  }
  .tr-read__facts {
    margin-top: 28px;
  }
  .tr-toc {
    position: static;
    grid-column: 1 / -1;
    margin-bottom: 44px;
  }
}
@media (max-width: 620px) {
  .tr-read__title {
    font-size: min(10.4vw, 52px);
  }
  .tr-deck__band {
    height: 44px;
  }
}
</style>
