<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { copyText } from '../../../core/clipboard.js'
import { useCanvas } from '../canvas.js'
import { STRIP, inked, strand } from '../draft.js'
import { outline, wordsOf } from '../words.js'
import { clamp, onScroll } from '../motion.js'
import { content, lang, month, num, t, typeset } from '../text.js'
import Go from './Go.vue'
import Patch from './Patch.vue'

/**
 * La lecture d'un article : sa bande pend à côté du texte et se tisse à mesure qu'on lit.
 * La bande, le sommaire et la page avancent ensemble, dans les trois sens.
 */
const props = defineProps({ article: { type: Object, required: true } })
const { say } = inject('trame')

const page = computed(() => outline(props.article))
const domain = computed(() => content.value.categories.find((c) => c.id === props.article.category)?.label)
const metrics = computed(() => props.article.metrics.split('|').map((m) => m.trim()).filter(Boolean))
const MODELS = ['pulaar', 'glitch', 'weibull', 'pqc']
const model = computed(() => (MODELS.includes(props.article.lab) ? props.article.lab : null))
const all = computed(() => content.value.articles)
const rank = (article) => all.value.findIndex((a) => a.slug === article.slug)
const near = computed(() =>
  [
    { key: 'newer', article: all.value[rank(props.article) - 1] },
    { key: 'older', article: all.value[rank(props.article) + 1] },
  ].filter((n) => n.article),
)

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
  ].filter(([y, at], i, list) => !i || (y > list[i - 1][0] && at >= list[i - 1][1]))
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
const refresh = onScroll((y) => {
  head.value = clamp(convert(y + window.innerHeight * LINE, 0, 1))
  bande.wake()
})
const section = computed(() => page.value.toc.findLast((s) => head.value >= s.at - 0.002)?.id)
const left = computed(() => Math.ceil((1 - head.value) * props.article.readTime))

/** Amène un passage sous les yeux et l'éclaire un instant */
function seek(at, smooth = false) {
  measure()
  const y = convert(clamp(at), 1, 0)
  window.scrollTo({ top: y - window.innerHeight * LINE, behavior: smooth ? 'smooth' : 'instant' })
  const target = [...body.value.children].find((el) => el.getBoundingClientRect().bottom + window.scrollY > y)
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

/* ---------- La bande : un rang de tissu par morceau de texte lu ---------- */
const canvas = ref(null)
const START = 7 // rangs déjà tissés en haut de page : le début du premier motif
const FRINGE = 9
const SIDE = 20 // marge où la bande se balance, en pixels ; aucune quand elle est couchée
const lying = window.matchMedia('(max-width: 900px)')
let card = null
let ready = false
let grown = 0
let sway = 0
let before = 0
const side = () => (lying.matches ? 0 : SIDE)
const threadOf = ({ w }) => (w - side() * 2) / STRIP
function rule(view, cloth) {
  if (!ready) return
  const rows = Math.max(40, Math.floor(view.h / threadOf(view)) - (lying.matches ? 0 : FRINGE + 1))
  card = strand(props.article, rank(props.article), rows)
  cloth.setCells(card)
}
function draw(cloth, view) {
  if (!card) return false
  const { now, dt, dpr, still } = view
  const goal = (START + head.value * (card.rows - START)) / card.rows
  grown += (goal - grown) * (still ? 1 : Math.min(1, dt * 9))
  const push = clamp((window.scrollY - before) * 0.16, -7, 7)
  before = window.scrollY
  sway += (push - sway) * Math.min(1, dt * 4)
  const thread = threadOf(view) * dpr
  cloth.draw({
    thread,
    focus: [side() * dpr, 0],
    origin: [0, 0],
    mesh: 40,
    fold: lying.matches || still ? 0 : 0.3,
    sway: lying.matches || still ? 0 : sway,
    time: now / 1000,
    woven: grown * card.rows,
    fringe: lying.matches ? 0 : FRINGE,
  })
  return !lying.matches || Math.abs(goal - grown) > 0.0005
}
const bande = useCanvas(canvas, draw, { cloth: true, resized: rule, every: () => (Math.abs(sway) > 0.05 ? 0 : 33) })
onMounted(async () => {
  await inked()
  ready = true
  bande.refit()
})
watch(() => props.article, bande.refit)

/** Endroit du texte sous le pointeur, de 0 à 1 */
function under(event) {
  const box = event.currentTarget.getBoundingClientRect()
  const k = lying.matches ? (event.clientX - box.left) / box.width : ((event.clientY - box.top) / bande.view.h) * (bande.view.h / threadOf(bande.view) / (card?.rows ?? 1))
  return clamp((k * (card?.rows ?? 1) - START) / ((card?.rows ?? 1) - START))
}
const tip = shallowRef(null)
function hover(event) {
  if (event.pointerType === 'touch') return
  const at = under(event)
  const words = wordsOf(props.article)
  const from = Math.min(words.length - 1, Math.floor(at * words.length))
  const box = event.currentTarget.getBoundingClientRect()
  tip.value = { x: event.clientX - box.left, y: event.clientY - box.top, text: words.slice(from, from + 9).map((w) => w.text).join(' ') }
}

async function cite() {
  say(t((await copyText(props.article.bibtex)) ? 'reader.copied' : 'reader.failed'))
}
</script>

<template>
  <article ref="root" class="tr-read" data-bath="0" data-nav="research">
    <div class="tr-wrap tr-read__grid">
      <div class="tr-read__side">
        <div
          class="tr-read__strip"
          role="progressbar"
          :aria-label="t('reader.progress')"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(head * 100)"
          @click="seek(under($event), true)"
          @pointermove="hover"
          @pointerleave="tip = null"
        >
          <canvas ref="canvas" aria-hidden="true" />
          <p v-if="tip" class="tr-read__tip" :style="{ '--x': `${tip.x}px`, '--y': `${tip.y}px` }" aria-hidden="true">{{ tip.text }}…</p>
        </div>
      </div>

      <div class="tr-read__col">
        <header>
          <Go class="tr-link" :to="{ name: 'articles' }"><span aria-hidden="true">←</span> {{ t('reader.back') }}</Go>
          <h1 class="tr-read__title">{{ typeset(article.title) }}</h1>
          <p class="tr-lead">{{ typeset(article.abstract) }}</p>
          <ul class="tr-read__facts">
            <li>{{ month(article.date) }}</li>
            <li>{{ domain }}</li>
            <li>{{ t('research.min', { n: article.readTime }) }}</li>
            <li>{{ t('reader.by', { x: content.profile.name }) }}</li>
          </ul>
          <ul v-if="metrics.length" class="tr-read__facts">
            <li v-for="m in metrics" :key="m"><RichText :text="m" /></li>
          </ul>
        </header>

        <div class="tr-read__page" :class="{ 'has-toc': page.toc.length }">
          <aside v-if="page.toc.length" class="tr-toc">
            <h2>{{ t('reader.toc') }}</h2>
            <ol>
              <li v-for="s in page.toc" :key="s.id">
                <a :href="`#${s.id}`" :aria-current="section === s.id || undefined" @click.prevent="seek(s.at, true)"><span v-html="s.html" /></a>
              </li>
            </ol>
            <p class="tr-soft tr-toc__left">{{ left ? t('reader.left', { n: num(left) }) : t('reader.done') }}</p>
          </aside>

          <div class="tr-read__main">
            <p v-if="article.bodyLang !== lang" class="tr-tag tr-read__note">{{ t('reader.frOnly') }}</p>
            <!-- Markdown du dépôt, rendu par core/markdown.js : aucune saisie de visiteur -->
            <div ref="body" class="tr-prose" :lang="article.bodyLang" v-html="page.html" />

            <p v-if="model" class="tr-read__try">
              <Go class="tr-btn" :to="{ name: 'lab', params: { module: model } }">{{ t('reader.try', { x: t(`lab.tabs.${model}`) }) }}</Go>
            </p>

            <details v-if="article.bibtex" class="tr-cite">
              <summary>{{ t('reader.cite') }}</summary>
              <pre tabindex="0">{{ article.bibtex }}</pre>
              <button type="button" class="tr-btn tr-btn--line" @click="cite">{{ t('reader.copy') }}</button>
            </details>
          </div>
        </div>
      </div>
    </div>

    <nav class="tr-next" data-bath="1" data-nav="research" :aria-label="t('research.title')">
      <div class="tr-wrap">
        <Go v-for="n in near" :key="n.key" class="tr-fill" :to="{ name: 'article', params: { slug: n.article.slug } }">
          <Patch kind="strand" :article="n.article" :way="rank(n.article)" />
          <span>
            <span class="tr-soft">{{ t(`reader.${n.key}`) }}, {{ month(n.article.date) }}</span>
            <span class="tr-h3">{{ typeset(n.article.title) }}</span>
          </span>
        </Go>
      </div>
    </nav>
  </article>
</template>

<style>
.tr-read__grid {
  display: grid;
  grid-template-columns: 145px minmax(0, 1fr);
  gap: clamp(32px, 5vw, 88px);
}
/* La bande pend de la barre pendant toute la lecture */
.tr-read__strip {
  position: sticky;
  z-index: 2;
  top: var(--tr-bar);
  height: calc(100svh - var(--tr-bar) - 20px);
  cursor: pointer;
}
.tr-read__strip canvas {
  position: absolute;
  top: 0;
  left: -20px;
  width: calc(100% + 40px);
  height: 100%;
}
.tr-read__tip {
  position: absolute;
  z-index: 3;
  top: var(--y);
  left: calc(100% + 14px);
  width: 260px;
  padding: 10px 14px;
  background: var(--tr-dark);
  color: var(--tr-cotton);
  font-size: 16px;
  line-height: 1.4;
  pointer-events: none;
  transform: translateY(-50%);
}
.tr-read__col {
  min-width: 0;
  padding-block: calc(var(--tr-bar) + clamp(28px, 6svh, 72px)) var(--tr-pad);
}
.tr-read__title {
  max-width: 21ch;
  margin: 30px 0 clamp(24px, 3vw, 44px);
  font: 800 clamp(34px, 5.2vw, 88px) / 0.96 var(--tr-display);
  letter-spacing: -0.01em;
  text-wrap: balance;
  overflow-wrap: break-word;
}
.tr-read__col .tr-lead {
  max-width: 46ch;
}
.tr-read__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  margin-top: 22px;
  color: var(--tr-soft);
}
.tr-read__facts + .tr-read__facts {
  margin-top: 8px;
  color: inherit;
  font-weight: 500;
}

.tr-read__page {
  margin-top: clamp(40px, 5vw, 80px);
}
.tr-read__page.has-toc {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 260px);
  gap: 48px clamp(32px, 4vw, 72px);
  align-items: start;
}
.tr-read__main {
  grid-area: 1 / 1;
  min-width: 0;
}
.tr-read__note {
  margin-bottom: 24px;
}
.tr-toc {
  position: sticky;
  top: calc(var(--tr-bar) + 36px);
  grid-area: 1 / 2;
  max-height: calc(100svh - var(--tr-bar) - 60px);
  overflow-y: auto;
  font-size: 16px;
  line-height: 1.35;
}
.tr-toc h2 {
  margin-bottom: 8px;
  font-weight: 700;
}
/* Le chapitre en cours est souligné, jamais agrandi : au téléphone, tout l'article bougerait */
.tr-toc a {
  display: block;
  padding-block: 7px;
  color: var(--tr-soft);
  transition: color 0.2s;
}
.tr-toc a span {
  background: linear-gradient(var(--tr-gold) 0 0) 0 100% / 0 3px no-repeat;
  transition: background-size 0.4s var(--tr-ease);
}
.tr-toc a:hover,
.tr-toc a[aria-current] {
  color: var(--tr-fg);
}
.tr-toc a[aria-current] span {
  background-size: 100% 3px;
}
.tr-toc__left {
  margin-top: 14px;
}

/* ---------- Texte ---------- */
.tr-prose {
  font-size: clamp(18px, 1.35vw, 20px);
  line-height: 1.64;
}
.tr-prose > * + * {
  margin-top: 1.25em;
}
.tr-prose > :not(pre, .math-block, table) {
  max-width: 66ch;
}
.tr-prose :is(h2, h3, h4) {
  margin-top: 2em;
  font: 800 clamp(25px, 2.3vw, 36px) / 1.04 var(--tr-display);
  text-wrap: balance;
}
.tr-prose > :is(h2, h3, h4):first-child {
  margin-top: 0;
}
.tr-prose strong {
  font-weight: 700;
}
.tr-prose a {
  color: var(--tr-thread);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.tr-prose :is(ul, ol) {
  display: grid;
  gap: 0.55em;
  padding-left: 1.5em;
}
.tr-prose ul {
  list-style: square;
}
.tr-prose ol {
  list-style: decimal;
}
.tr-prose li::marker {
  color: var(--tr-thread);
}
.tr-prose blockquote {
  padding: 1em 1.3em 1.1em;
  background: var(--tr-pale);
  font-size: 1.2em;
  line-height: 1.45;
}
.tr-prose :not(pre) > code {
  padding: 0.1em 0.34em;
  background: var(--tr-pale);
}
.tr-prose pre,
.tr-cite pre {
  overflow-x: auto;
  padding: 22px 24px;
  background: var(--tr-deep);
  color: var(--tr-cotton);
  font: 400 16px/1.6 var(--tr-mono);
}
.tr-prose pre code {
  font: inherit;
}
.tr-prose .math-block {
  overflow-x: auto;
  padding: 14px 20px;
  background: var(--tr-pale);
}
.tr-prose table {
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 0.92em;
}
.tr-prose :is(th, td) {
  padding: 10px 18px 10px 0;
  border-bottom: 2px solid var(--tr-line);
  text-align: left;
}
.tr-prose .is-found {
  animation: tr-found 2.4s ease-out;
}
@keyframes tr-found {
  0%,
  35% {
    background-color: var(--tr-gold);
    box-shadow: 0 0 0 10px var(--tr-gold);
    color: var(--tr-dark);
  }
}

.tr-read__try {
  margin-top: 48px;
}
.tr-cite {
  margin-top: 40px;
  border-block: 2px solid var(--tr-line);
}
.tr-cite summary {
  padding-block: 16px;
  font-weight: 700;
  cursor: pointer;
}
.tr-cite .tr-btn {
  margin-block: 16px 22px;
}

.tr-next > .tr-wrap {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: 0 var(--tr-gutter);
  padding-block: clamp(40px, 5vw, 80px);
}
.tr-next a {
  display: grid;
  grid-template-columns: 116px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
  padding: 16px 16px 16px 0;
}
.tr-next a > span {
  display: grid;
  gap: 10px;
}
.tr-next .tr-patch {
  height: 170px;
}
.tr-next a:hover .tr-soft,
.tr-next a:focus-visible .tr-soft {
  color: inherit;
}

@media (max-width: 1180px) {
  .tr-read__page.has-toc {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr-toc {
    position: static;
    grid-area: auto;
    max-height: none;
  }
  .tr-toc__left {
    display: none;
  }
  .tr-read__main {
    grid-area: auto;
  }
}
/* Écran étroit : la bande se couche sous la barre et avance vers la droite */
@media (max-width: 900px) {
  .tr-read__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .tr-read__side {
    position: sticky;
    z-index: 20;
    top: var(--tr-bar);
    height: 36px;
    margin: var(--tr-bar) calc(var(--tr-side) * -1) 0;
    background: var(--tr-pale);
  }
  .tr-read__strip {
    position: absolute;
    inset: 0;
    height: auto;
  }
  .tr-read__strip canvas {
    left: 0;
    width: 36px;
    height: 100vw;
    transform: translateY(36px) rotate(-90deg);
    transform-origin: 0 0;
  }
  .tr-read__tip {
    display: none;
  }
  .tr-read__col {
    padding-top: 36px;
  }
}
@media (max-width: 520px) {
  .tr-next a {
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 16px;
  }
  .tr-next .tr-patch {
    height: 118px;
  }
}
</style>
