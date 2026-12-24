<script setup>
import { computed, inject, ref, watch, watchEffect } from 'vue'
import PageLink from '../../../components/PageLink.vue'
import { copyText } from '../../../core/clipboard.js'
import { clamp, onScroll, still } from '../../../core/motion.js'
import { outline } from '../../../core/reading.js'
import { LABS } from '../labs.js'
import { onPlate, printOnto, warmPress } from '../print.js'
import { content, month, t, typeset } from '../text.js'
import { letterRelief } from '../workshop.js'
import ArticleCard from './ArticleCard.vue'
import ForeEdge from './ForeEdge.vue'

/** Un article, mis en page comme un chapitre : lettrine gravée, sommaire en marge, tranche qui avance */
const props = defineProps({ article: { type: Object, required: true } })
const { say } = inject('mono')

const read = computed(() => outline(props.article))
const domain = computed(() => content.value.categories.find((c) => c.id === props.article.category)?.label)
const lab = computed(() => LABS.find(({ id }) => id === props.article.lab))
const results = computed(() => props.article.metrics.split(' | ').filter(Boolean))

/* ---------- La lettrine ---------- */
/** Isole la première lettre du premier paragraphe : { html, letter } */
const opening = computed(() => {
  const body = new DOMParser().parseFromString(read.value.html, 'text/html').body
  const first = body.querySelector(':scope > p')?.firstChild
  const letter = first?.nodeType === Node.TEXT_NODE && first.nodeValue.trimStart().match(/^\p{L}/u)?.[0]
  if (!letter) return { html: read.value.html, letter: '' }
  first.nodeValue = first.nodeValue.trimStart().slice(1)
  const cap = Object.assign(document.createElement('span'), { className: 'mono-cap', textContent: letter })
  first.before(cap)
  return { html: body.innerHTML, letter: letter.toUpperCase() }
})
const cap = ref('')
const FACE = '900 $px Playfair, Georgia, serif'
const SIDE = 118
watchEffect(async (onCleanup) => {
  const [{ letter }] = [opening.value, onPlate.value]
  let [gone, address] = [false, '']
  onCleanup(() => {
    gone = true
    URL.revokeObjectURL(address)
  })
  if (!letter) return (cap.value = '')
  const [relief] = await Promise.all([letterRelief([letter], { w: SIDE * 2, h: SIDE * 2, font: FACE, fit: 1.02, round: 0.09 }), warmPress()])
  if (gone) return
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE * 2, height: SIDE * 2 })
  printOnto(canvas.getContext('2d'), relief, [0, 0, SIDE, SIDE], { dpr: 2, pitch: 3.6, amp: 10, base: 0.3, tone: 0.44 })
  const blob = await new Promise((done) => canvas.toBlob(done))
  if (gone) return
  address = URL.createObjectURL(blob)
  cap.value = `url(${address})`
})

/* ---------- La lecture ---------- */
const text = ref(null)
const progress = ref(0)
const current = ref('')
onScroll(() => {
  if (!text.value) return
  const { top, height } = text.value.getBoundingClientRect()
  const line = window.innerHeight * 0.42
  progress.value = clamp((line - top) / Math.max(1, height - window.innerHeight * 0.4))
  const passed = read.value.toc.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < line)
  current.value = passed.at(-1)?.id ?? ''
})
const left = computed(() => Math.ceil(props.article.readTime * (1 - progress.value)))
function jump(id) {
  const target = id ? document.getElementById(id) : text.value
  target?.scrollIntoView({ behavior: still.value ? 'auto' : 'smooth', block: 'start' })
  target?.focus({ preventScroll: true })
}

/* ---------- Après l'article ---------- */
async function cite() {
  say(t((await copyText(props.article.bibtex)) ? 'reader.copied' : 'reader.copyFailed'))
}
const neighbours = computed(() => {
  const list = content.value.articles
  const at = list.findIndex(({ slug }) => slug === props.article.slug)
  return { newer: list[at - 1], older: list[at + 1] }
})
watch(
  () => props.article.slug,
  () => (progress.value = 0),
)
</script>

<template>
  <article class="mono-reader">
    <ForeEdge :progress="progress" :pages="Math.min(26, 8 + article.readTime * 2)" />

    <header class="mono-wrap mono-reader__head">
      <h1 class="mono-h1">{{ typeset(article.title) }}</h1>
      <p class="mono-lead">{{ typeset(article.abstract) }}</p>
      <dl class="mono-reader__facts">
        <div>
          <dt>{{ t('reader.date') }}</dt>
          <dd>{{ month(article.date) }}</dd>
        </div>
        <div>
          <dt>{{ t('reader.domain') }}</dt>
          <dd>{{ domain }}</dd>
        </div>
        <div>
          <dt>{{ t('reader.length') }}</dt>
          <dd>{{ t('reader.minutes', { n: article.readTime }) }}</dd>
        </div>
        <div v-if="results.length">
          <dt>{{ t('reader.results') }}</dt>
          <dd v-for="line in results" :key="line">{{ typeset(line) }}</dd>
        </div>
      </dl>
    </header>

    <div class="mono-wrap mono-reader__body">
      <aside class="mono-reader__aside">
        <nav v-if="read.toc.length" class="mono-toc" :aria-label="t('reader.contents')">
          <p class="mono-note">{{ t('reader.contents') }}</p>
          <ol>
            <li v-for="item in read.toc" :key="item.id">
              <!-- eslint-disable-next-line vue/no-v-html -->
              <a :href="`#${item.id}`" :aria-current="current === item.id ? 'true' : undefined" @click.prevent="jump(item.id)" v-html="item.html" />
            </li>
          </ol>
          <p class="mono-note mono-toc__left" aria-hidden="true">{{ progress >= 1 ? t('reader.done') : t('reader.left', { n: left }) }}</p>
        </nav>
      </aside>

      <!-- eslint-disable-next-line vue/no-v-html -->
      <div ref="text" class="mono-prose" :lang="article.bodyLang" tabindex="-1" :style="{ '--mono-cap': cap }" v-html="opening.html" />

      <div class="mono-reader__margin">
        <PageLink v-if="lab" class="mono-hand" :to="{ name: 'lab', params: { module: lab.id } }">
          <span aria-hidden="true">☞</span>
          <span>
            {{ t('reader.try') }}
            <strong>{{ t(`lab.${lab.id}.title`) }}</strong>
          </span>
        </PageLink>
      </div>
    </div>

    <section class="mono-wrap mono-cite" aria-labelledby="mono-cite">
      <p class="mono-cite__leaf" aria-hidden="true">❦</p>
      <h2 id="mono-cite" class="mono-h3">{{ t('reader.cite') }}</h2>
      <pre tabindex="0">{{ article.bibtex }}</pre>
      <button type="button" class="mono-btn" @click="cite">{{ t('reader.copy') }}</button>
    </section>

    <nav class="mono-wrap mono-part mono-turn" :aria-label="t('nav.articles')">
      <ArticleCard v-if="neighbours.newer" :article="neighbours.newer" :kicker="t('reader.next')" tag="strong" />
      <ArticleCard v-if="neighbours.older" :article="neighbours.older" :kicker="t('reader.previous')" tag="strong" />
    </nav>
  </article>
</template>

<style>
.mono-reader {
  position: relative;
}
.mono-reader__head {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 1fr);
  gap: 28px clamp(28px, 6vw, 110px);
  padding-top: 20px;
}
.mono-reader__head .mono-h1 {
  grid-column: 1 / -1;
  max-width: 19em;
}
.mono-reader__facts {
  display: grid;
  align-content: start;
  gap: 10px;
  font-size: 1.0625rem;
  line-height: 1.35;
}
.mono-reader__facts dt {
  color: var(--mono-soft);
  font-style: italic;
}
.mono-reader__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 40rem) minmax(0, 1fr);
  gap: 0 clamp(28px, 4vw, 72px);
  margin-top: clamp(48px, 6vw, 88px);
}
.mono-toc {
  position: sticky;
  top: calc(var(--mono-bar) + 36px);
  max-width: 17rem;
  font-size: 1.0625rem;
  line-height: 1.32;
}
.mono-toc ol {
  margin: 10px 0 16px;
}
.mono-toc a {
  display: block;
  position: relative;
  padding: 7px 0;
  transition: color 0.2s;
}
.mono-toc a:hover,
.mono-toc a[aria-current] {
  color: var(--mono-red);
}
.mono-toc__left {
  font-style: italic;
}
.mono-hand {
  position: sticky;
  top: calc(var(--mono-bar) + 36px);
  display: flex;
  gap: 10px;
  max-width: 17rem;
  font-size: 1.0625rem;
  line-height: 1.35;
}
.mono-hand > span:first-child {
  font-size: 2.2rem;
  line-height: 0.75;
  transition: transform 0.3s var(--mono-ease);
}
.mono-hand:hover > span:first-child {
  transform: translateX(6px);
}
.mono-hand strong {
  display: block;
  font-weight: 600;
  transition: color 0.2s;
}
.mono-hand:hover strong {
  color: var(--mono-red);
}

/* ---------- Le texte ---------- */
.mono-prose {
  min-width: 0;
  font-size: 1.25rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
.mono-prose > * + * {
  margin-top: 1.1em;
}
.mono-prose :is(h2, h3, h4) {
  margin-top: 2em;
  font: 600 1.5rem/1.18 var(--mono-title);
  font-variant-numeric: lining-nums;
  text-wrap: balance;
  scroll-margin-top: calc(var(--mono-bar) + 28px);
}
.mono-prose :is(h3, h4) {
  font-size: 1.3rem;
}
.mono-prose strong {
  font-weight: 600;
}
.mono-prose a {
  text-decoration: underline;
  text-decoration-color: var(--mono-red);
  text-underline-offset: 0.2em;
}
.mono-prose ul,
.mono-prose ol {
  padding-left: 1.3em;
}
.mono-prose ul {
  list-style: '– ';
}
.mono-prose ol {
  list-style: decimal;
}
.mono-prose li + li {
  margin-top: 0.4em;
}
.mono-prose blockquote {
  padding-inline: 1.6em;
  font-style: italic;
}
.mono-prose code,
.mono-cite pre {
  font-family: var(--mono-code);
  font-size: 0.94em;
  font-variant-numeric: normal;
}
.mono-prose pre,
.mono-cite pre {
  overflow-x: auto;
  padding: 18px 0;
  border-block: 1px solid var(--mono-hair);
  font-size: 1rem;
  line-height: 1.5;
  overflow-wrap: normal;
}
.mono-prose pre code {
  font-size: inherit;
}
/* Formules numérotées, comme dans un traité */
.mono-prose {
  counter-reset: mono-formula;
}
.mono-prose .math-block {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  margin-block: 1.5em;
}
.mono-prose .math-block::after {
  counter-increment: mono-formula;
  content: '(' counter(mono-formula) ')';
  color: var(--mono-soft);
}
.mono-prose .math-block > * {
  overflow: auto hidden;
  padding-block: 6px;
}
.mono-prose .katex {
  font-size: 1.04em;
  overflow-wrap: normal;
}
/* Lettrine : la lettre est là, en toutes petites capitales invisibles, sous sa gravure */
.mono-cap {
  float: left;
  width: 5.9rem;
  height: 5.9rem;
  margin: 0.36rem 0.9rem 0 0;
  background: var(--mono-cap) center / 100% 100% no-repeat;
  color: transparent;
  font-size: 1px;
  line-height: 1;
}

/* ---------- Fin de l'article ---------- */
.mono-cite {
  display: grid;
  justify-items: center;
  gap: 18px;
  margin-top: clamp(48px, 6vw, 88px);
}
.mono-cite__leaf {
  color: var(--mono-red);
  font-size: 2.4rem;
  line-height: 1;
}
.mono-cite pre {
  max-width: min(100%, 46rem);
}
.mono-turn {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 360px));
  justify-content: center;
  gap: clamp(24px, 5vw, 80px);
}

/* Un seul voisin : il prend toute la largeur, couché */
.mono-turn:has(> :only-child) {
  grid-template-columns: minmax(0, 760px);
}
@media (min-width: 561px) {
  .mono-turn > :only-child {
    grid-template: auto auto auto 1fr / 2fr 3fr;
    gap: 8px 32px;
  }
  .mono-turn > :only-child .mono-object {
    grid-row: 1 / span 4;
    margin: 0;
  }
}

@media (max-width: 1180px) {
  .mono-reader__body {
    grid-template-columns: minmax(0, 13rem) minmax(0, 42rem);
  }
  .mono-reader__margin {
    grid-area: 2 / 2;
    margin-top: 36px;
  }
  .mono-hand {
    position: static;
    max-width: none;
  }
}
@media (max-width: 860px) {
  .mono-reader__head,
  .mono-reader__body {
    grid-template-columns: minmax(0, 1fr);
  }
  .mono-reader__facts {
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  }
  .mono-toc {
    position: static;
    max-width: none;
    margin-bottom: 34px;
    padding-block: 14px;
    border-block: 1px solid var(--mono-hair);
  }
  .mono-toc ol {
    margin-bottom: 0;
  }
  .mono-toc a {
    padding: 9px 0;
  }
  .mono-toc__left {
    display: none;
  }
  .mono-reader__margin {
    grid-area: auto;
  }
  .mono-prose {
    font-size: 1.1875rem;
  }
  .mono-cap {
    width: 5.4rem;
    height: 5.4rem;
  }
}
@media (max-width: 560px) {
  .mono-turn {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
