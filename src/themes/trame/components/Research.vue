<script setup>
import { computed, inject, nextTick, onMounted, ref, watch } from 'vue'
import { readPref, writePref } from '../../../core/prefs.js'
import { useCanvas } from '../canvas.js'
import { STRIP, inked, strand } from '../draft.js'
import { wordsOf } from '../words.js'
import { clamp, noise, onScroll, still } from '../motion.js'
import { pluck } from '../sound.js'
import { content, month, t, typeset } from '../text.js'
import Dip from './Dip.vue'
import Go from './Go.vue'
import Patch from './Patch.vue'
import Title from './Title.vue'

/**
 * Les articles sont des bandes qui pendent d'une même barre. Chacune garde le motif qu'elle a
 * dans l'étoffe de l'accueil, et sa longueur suit le nombre de mots du texte.
 */
const { filter } = inject('trame')
const VIEW = 'trame:recherche'
const view = ref(readPref(VIEW, 'bandes') === 'liste' ? 'liste' : 'bandes')
function show(id) {
  view.value = id
  writePref(VIEW, id)
}
const all = computed(() => content.value.articles)
const list = computed(() => all.value.filter((a) => !filter.value || a.category === filter.value))
const minutes = computed(() => all.value.reduce((n, a) => n + a.readTime, 0))
const domain = (id) => content.value.categories.find((c) => c.id === id)?.label

/* ---------- Bandes ---------- */
const canvas = ref(null)
const rack = ref(null)
const FRINGE = 7 // rangs
const MARGIN = 40 // la toile dépasse de chaque côté : une bande qui se balance n'est jamais coupée
const single = window.matchMedia('(max-width: 1020px)') // une bande par ligne
/** Pixels par fil : moins quand les colonnes se resserrent, pour que les bandes ne se touchent pas (même calcul en CSS) */
const threadOf = ({ w }) => (single.matches ? 4.7 : clamp(((w - MARGIN * 2) / Math.max(5, list.value.length) - 22) / STRIP, 3, 4.7))
const longest = computed(() => Math.max(...all.value.map((a) => wordsOf(a).length)))
const rowsOf = (article) => 44 + Math.round((66 * wordsOf(article).length) / longest.value)

/** Par article : la carte, sa place (x, y), son balancement (angle, vitesse) et le survol (k) */
const strips = new Map()
let ready = false
function hang() {
  if (!ready) return
  const items = [...rack.value.children]
  strips.forEach((s) => (s.on = false))
  list.value.forEach((article, i) => {
    const item = items[i]
    if (!item) return
    const key = `${article.slug}:${article.title}`
    if (!strips.has(key)) {
      const n = all.value.indexOf(article)
      strips.set(key, { article, card: strand(article, n, rowsOf(article)), x: item.offsetLeft, y: item.offsetTop, a: 0, v: (noise(n * 9) - 0.5) * 26, k: 0, woven: 0, delay: i * 0.09 })
    }
    Object.assign(strips.get(key), { on: true, i, tx: item.offsetLeft, ty: item.offsetTop })
  })
  bars.wake()
}

let gust = 0
let near = -1
function draw(cloth, { w, dpr, now, dt, still: frozen }) {
  if (!ready) return false
  const pitch = threadOf({ w }) * dpr
  gust *= Math.exp(-dt * 3)
  for (const s of strips.values()) {
    if (!s.on) continue
    const ease = frozen ? 1 : Math.min(1, dt * 7)
    s.x += (s.tx - s.x) * ease
    s.y += (s.ty - s.y) * ease
    s.k += ((near === s.i ? 1 : 0) - s.k) * ease
    s.delay -= dt
    if (frozen) s.woven = 1
    else if (s.delay < 0) s.woven = Math.min(1, s.woven + dt / 1.5)
    if (!frozen) {
      s.v += (-26 * s.a - 1.9 * s.v + gust * (0.7 + 0.6 * noise(s.i * 7)) + Math.sin(now * 0.0009 + s.i * 1.7) * 7) * dt
      s.a = clamp(s.a + s.v * dt, -9, 9)
    }
    cloth.setCells(s.card)
    cloth.draw({
      box: [(MARGIN + s.x) * dpr - 9 * pitch, s.y * dpr, (STRIP + 18) * pitch, (s.card.rows + FRINGE + 1) * pitch],
      thread: pitch,
      focus: [(MARGIN + s.x) * dpr, s.y * dpr],
      origin: [0, 0],
      mesh: 12,
      fold: frozen ? 0.15 : 0.32 + s.k * 0.4,
      sway: s.a * 0.75,
      time: frozen ? 3 : now / 1000 + s.i * 2.3,
      woven: s.woven < 1 ? s.woven * s.card.rows : 1e6,
      fringe: FRINGE,
    })
  }
  return true
}
const bars = useCanvas(canvas, draw, { cloth: true, maxDpr: 1.75, margin: '0px', resized: hang, every: () => (Math.abs(gust) > 1 || near >= 0 ? 0 : 33) })

let before = 0
onScroll((y) => {
  gust = clamp(gust + (y - before) * 0.05, -46, 46)
  before = y
  bars.wake()
})
/** Le pointeur pousse la bande qu'il traverse */
function brush(event, i) {
  if (event.type === 'pointerleave') return (near = -1)
  if (near !== i) pluck(i * 3 + 2)
  near = i
  const s = [...strips.values()].find((one) => one.on && one.i === i)
  if (s && !still.value) s.v -= clamp(event.movementX * 0.9, -14, 14)
  bars.wake()
}
watch([list, view], async () => {
  near = -1
  await nextTick()
  bars.refit()
})
onMounted(async () => {
  await inked()
  ready = true
  bars.refit()
})
</script>

<template>
  <section id="recherche" class="tr-sec tr-research" data-bath="1" data-nav="research" :aria-label="t('research.title')">
    <Dip into="pale" />
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <Title class="tr-h1" :text="t('research.title')" />
        <p class="tr-lead">{{ t('research.lead', { n: all.length, d: month(all.at(-1).date), m: minutes }) }}</p>
      </header>
      <div class="tr-research__tools">
        <div class="tr-seg" role="group" :aria-label="t('research.filter')">
          <button type="button" :data-text="t('research.all')" :aria-pressed="!filter" @click="filter = ''">{{ t('research.all') }}</button>
          <button v-for="c in content.categories" :key="c.id" type="button" :data-text="c.label" :aria-pressed="filter === c.id" @click="filter = c.id">
            {{ c.label }}
          </button>
        </div>
        <div class="tr-seg" role="group" :aria-label="t('research.view')">
          <button v-for="id in ['bandes', 'liste']" :key="id" type="button" :data-text="t(`research.${id}`)" :aria-pressed="view === id" @click="show(id)">
            {{ t(`research.${id}`) }}
          </button>
        </div>
      </div>

      <div v-show="view === 'bandes'" class="tr-rack">
        <canvas ref="canvas" aria-hidden="true" />
        <ol ref="rack" :style="{ '--n': list.length }">
          <li v-for="(a, i) in list" :key="a.slug" :style="{ '--rows': rowsOf(a) + FRINGE }">
            <Go :to="{ name: 'article', params: { slug: a.slug } }" @pointerenter="brush($event, i)" @pointermove="brush($event, i)" @pointerleave="brush($event, i)">
              <span class="tr-rack__title">{{ typeset(a.title) }}</span>
              <span class="tr-small tr-soft">{{ month(a.date) }}<br />{{ t('research.min', { n: a.readTime }) }}</span>
            </Go>
          </li>
        </ol>
      </div>

      <ol v-if="view === 'liste'" class="tr-list">
        <li v-for="a in list" :key="a.slug">
          <Go :to="{ name: 'article', params: { slug: a.slug } }">
            <Patch kind="strand" :article="a" :way="all.indexOf(a)" />
            <span class="tr-list__title">{{ typeset(a.title) }}</span>
            <span>{{ typeset(a.abstract) }}</span>
            <span class="tr-small tr-soft">{{ month(a.date) }}<br />{{ domain(a.category) }}<br />{{ t('research.min', { n: a.readTime }) }}</span>
          </Go>
        </li>
      </ol>
      <p v-if="!list.length" class="tr-lead">{{ t('research.none') }}</p>
    </div>
  </section>
</template>

<style>
.tr-research__tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 14px 32px;
  margin-bottom: 44px;
}

/* La barre, et ce qui pend */
.tr-rack {
  container-type: inline-size;
  position: relative;
  border-top: 12px solid var(--tr-deep);
}
.tr-rack canvas {
  position: absolute;
  inset: 0 -40px auto;
  width: calc(100% + 80px);
  height: 100%;
  pointer-events: none;
}
.tr-rack ol {
  /* Largeur d'un fil : voir threadOf() */
  --thread: clamp(3px, (100cqw / max(5, var(--n)) - 22px) / 29, 4.7px);
  position: relative;
  display: grid;
  grid-template-columns: repeat(max(5, var(--n)), minmax(0, 1fr));
  margin-inline: -8px;
  padding-inline: 8px;
}
.tr-rack li {
  --drop: calc(var(--rows) * var(--thread));
  min-width: 0;
}
.tr-rack a {
  display: block;
  padding: calc(var(--drop) + 14px) 14px 24px 0;
}
.tr-rack__title {
  display: block;
  margin-bottom: 10px;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.28;
  overflow-wrap: break-word;
  hyphens: auto;
  text-decoration: underline transparent 3px;
  text-underline-offset: 4px;
  transition: text-decoration-color 0.2s;
}
.tr-rack a:hover .tr-rack__title,
.tr-rack a:focus-visible .tr-rack__title {
  text-decoration-color: var(--tr-gold);
}

.tr-list a {
  display: grid;
  grid-template-columns: 116px minmax(0, 5fr) minmax(0, 6fr) minmax(0, 2fr);
  gap: 8px calc(var(--tr-gutter) * 1.25);
  align-items: start;
  padding-block: 20px;
  border-top: 2px solid var(--tr-line);
  line-height: 1.45;
}
.tr-list li:last-child a {
  border-bottom: 2px solid var(--tr-line);
}
.tr-list canvas {
  width: 116px;
  height: 118px;
}
.tr-list__title {
  font-size: clamp(19px, 1.5vw, 23px);
  font-weight: 700;
  line-height: 1.24;
  text-wrap: balance;
  text-decoration: underline transparent 3px;
  text-underline-offset: 4px;
  transition: text-decoration-color 0.2s;
}
.tr-list a:hover .tr-list__title,
.tr-list a:focus-visible .tr-list__title {
  text-decoration-color: var(--tr-gold);
}

@media (max-width: 1180px) {
  .tr-rack__title {
    font-size: 15px;
  }
  .tr-list a {
    grid-template-columns: 116px minmax(0, 1fr);
  }
  .tr-list a > :not(canvas) {
    grid-column: 2;
  }
  .tr-list canvas {
    grid-row: 1 / 4;
  }
}
/* Écran étroit : une bande par ligne, le texte à côté */
@media (max-width: 1020px) {
  .tr-rack ol {
    --thread: 4.7px;
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
  .tr-rack a {
    min-height: calc(var(--drop) + 8px);
    padding: 20px 0 0 calc(var(--thread) * 29 + 24px);
  }
  .tr-rack__title {
    font-size: 19px;
  }
}
@media (max-width: 520px) {
  .tr-list a {
    grid-template-columns: 72px minmax(0, 1fr);
    column-gap: 16px;
  }
  .tr-list canvas {
    width: 72px;
    height: 118px;
  }
}
</style>
