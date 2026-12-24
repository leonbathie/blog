<script setup>
import { computed, inject, onMounted, ref, shallowRef, watch } from 'vue'
import { useCanvas } from '../canvas.js'
import { hasGpu } from '../../../core/gpu.js'
import { STRIP, compose, inked, letters, lettersWith } from '../draft.js'
import { dye } from '../dyes.js'
import { plain, wordsOf } from '../words.js'
import { clamp, easeInOut, mix, onScroll, smooth, still } from '../motion.js'
import { pluck, tick } from '../sound.js'
import { content, num, t, typeset } from '../text.js'
import { createWaves } from '../waves.js'
import Go from './Go.vue'

/**
 * Accueil : une étoffe en bandes cousues, une par article, où chaque croisement de fils porte
 * une lettre du texte. Une loupe de tisserand (un « compte-fils ») la rend lisible, et le
 * défilement plonge entre les fils jusqu'à ce qu'un seul remplisse l'écran.
 */
const { go } = inject('trame')
const articles = computed(() => content.value.articles)
const latest = computed(() => articles.value[0])

/* ---------- Mise en carte ---------- */
const canvas = ref(null)
/** Article dans lequel on plonge */
const deep = shallowRef(null)
const waves = createWaves()
const PAD = 4 // colonnes de réserve de chaque côté : les plis ne découvrent jamais le bord
let card = null
let pitch = 7 // pixels par fil
let ready = false

function weave() {
  const { w, h } = loom.view
  if (!ready || !w) return
  pitch = clamp(w / 205, 4.3, 8.6)
  const upright = w < h * 0.82
  const name = content.value.profile.name.toUpperCase()
  card = compose({
    articles: articles.value,
    cols: Math.ceil(w / pitch) + PAD * 2,
    rows: Math.ceil(h / pitch) + 8,
    lines: upright ? name.split(/\s+/) : [name],
    middle: upright ? 0.37 : 0.43,
    lit: hits.value ? articles.value.map((a) => lettersWith(a, needle.value)) : null,
  })
  deep.value = card.target.strip.article
  loom.pen()?.setCells(card)
  loom.pen()?.setLetters(letters().canvas)
  loom.wake()
}

/* ---------- Loupe ---------- */
const frame = ref(null)
const tip = shallowRef({ words: '', title: '', slug: '', at: 0 })
const lens = { x: 0, y: 0, tx: 0, ty: 0, k: 0, size: 0, held: false, left: 0, column: 0, side: '' }
const reach = (w) => (w < 700 ? 74 : 104) // demi-côté, en pixels
const BAR = 64 // hauteur de la barre de navigation
const ZOOM = 18 // pixels par fil sous la loupe

/** Mot porté par un croisement, avec ses voisins */
function read(x, y) {
  const strip = card.strips[clamp(Math.floor(x / STRIP), 0, card.strips.length - 1)]
  const { chars, word, words } = strip.stream
  const i = (strip.start + clamp(Math.floor(y), 0, card.rows - 1) * STRIP + (((Math.floor(x) % STRIP) + STRIP) % STRIP)) % chars.length
  const n = word[i]
  if (tip.value.slug === strip.article.slug && tip.value.n === n) return
  const from = Math.max(0, n - 3)
  const around = words.slice(from, n + 7).filter((w) => w.kind !== 'math' && w.kind !== 'code')
  tip.value = { n, words: `${from ? '… ' : ''}${around.map((w) => w.text).join(' ')} …`, title: strip.article.title, slug: strip.article.slug, at: n / words.length }
}

/* ---------- Plongée : 0 en haut de page, 1 quand un seul fil remplit l'écran ---------- */
const root = ref(null)
const hem = ref(null)
const gauge = ref(null)
let dive = 0
let moved = 0
onScroll(() => {
  const box = root.value.getBoundingClientRect()
  const travel = box.height - window.innerHeight
  const next = travel > 8 ? clamp(-box.top / travel) : 0
  if (next === dive) return
  dive = next
  moved = performance.now()
  loom.wake()
})

/* ---------- Ouverture : l'étoffe se tisse, une fois par visite ---------- */
let born = opened ? -1 : 0
const SPAN = 2300

function draw(cloth, { w, h, dpr, now, dt, still: frozen }) {
  if (!card) return false
  const time = frozen ? 3 : now / 1000
  if (!born) born = now
  const age = born < 0 || frozen ? 1 : clamp((now - born) / SPAN)
  if (age === 1 && born >= 0) {
    born = -1
    opened = true
    waves.push(0.5, 0.42, -0.9, 9)
  }

  const d = frozen ? 0 : dive
  const zoom = Math.exp(d ** 1.2 * Math.log((2.2 * Math.max(w, h)) / pitch))
  const at = [card.target.x + 0.5, card.target.y + 0.5]
  const home = [(at[0] - PAD) * pitch, at[1] * pitch]
  const k = smooth(0, 0.7, d)
  const focus = [mix(home[0], w / 2, k) * dpr, mix(home[1], h / 2, k) * dpr]
  if (waves.step(dt)) cloth.setWaves(waves.cols, waves.rows, waves.data)
  cloth.draw({
    thread: pitch * zoom * dpr,
    focus,
    origin: at,
    mesh: 96,
    fold: 0.36 * (1 - smooth(0, 0.4, d)),
    time,
    woven: age < 1 ? card.rows * easeInOut(age) ** 0.9 : 1e6,
    strip: STRIP,
    calm: card.calm,
    ink: 12 * dpr,
    melt: d > 0.72 ? { color: dye.value.cotton, part: smooth(0.72, 0.86, d) } : null,
  })

  // La loupe suit la main ; laissée seule, elle se promène entre la barre et le nom, et s'y fait assez petite
  const idle = clamp(((card.calm[0] + 5) * pitch - BAR) / (reach(w) * 2 + 27), 0.5, 1)
  const size = lens.held ? 1 : idle
  lens.size += (size - lens.size) * (frozen || !lens.size ? 1 : Math.min(1, dt * 8))
  const half = reach(w) * lens.size
  if (!lens.held && now - lens.left > 1400) {
    const edge = reach(w) * idle + 10
    lens.tx = Math.min(w - edge, w * (w < 700 ? 0.5 + Math.sin(time * 0.33) * 0.24 : 0.74 + Math.sin(time * 0.33) * 0.16))
    lens.ty = BAR + edge + (Math.sin(time * 0.47 + 1) + 1) * 3
  }
  const ease = frozen ? 1 : Math.min(1, dt * (lens.held ? 22 : 3))
  if (!lens.k) [lens.x, lens.y] = [lens.tx, lens.ty]
  lens.x += (lens.tx - lens.x) * ease
  lens.y += (lens.ty - lens.y) * ease
  lens.k += ((age === 1 && d < 0.02 ? 1 : 0) - lens.k) * (frozen ? 1 : Math.min(1, dt * 9))
  const shown = lens.k > 0.02
  if (shown) {
    const r = half * lens.k
    const spot = [at[0] + (lens.x - home[0]) / pitch, at[1] + (lens.y - home[1]) / pitch]
    cloth.draw({ box: [(lens.x - r) * dpr, (lens.y - r) * dpr, 2 * r * dpr, 2 * r * dpr], thread: ZOOM * dpr, focus: [lens.x * dpr, lens.y * dpr], origin: spot, strip: STRIP, calm: card.calm, ink: 12 * dpr })
    read(...spot)
    const column = Math.floor(spot[0])
    if (lens.held && column !== lens.column) pluck(((column % 21) + 21) % 21)
    lens.column = column
  }
  // Ce qu'on lit s'écrit du côté où il reste de la place
  // (au téléphone, seulement sous le doigt : au repos, la légende cacherait le nom)
  const side = w < 700 ? (!lens.held ? 'is-mute' : lens.y > h * 0.5 ? 'is-above' : 'is-below') : lens.x > w * 0.5 ? 'is-left' : 'is-right'
  if (side !== lens.side) frame.value.className = `tr-loupe ${(lens.side = side)}`
  frame.value.style.cssText = `--half:${half.toFixed(1)}px;--low:${(BAR + 8 - lens.y).toFixed(0)}px;transform:translate3d(${lens.x.toFixed(1)}px,${lens.y.toFixed(1)}px,0) scale(${lens.k.toFixed(3)});visibility:${shown ? 'visible' : 'hidden'}`

  const fade = 1 - smooth(0.01, 0.11, d)
  hem.value.style.cssText = `opacity:${fade.toFixed(3)};visibility:${fade ? 'visible' : 'hidden'};transform:translate3d(0,${((1 - fade) * 40).toFixed(1)}px,0)`
  const scale = d > 0.07 && d < 0.62
  gauge.value.style.opacity = scale ? 1 : 0
  if (scale) gauge.value.firstElementChild.textContent = num(Math.round(zoom))

  busy = age < 1 || lens.held || waves.isAlive() || now - moved < 300 || lens.k < 0.98 || Math.abs(size - lens.size) > 0.01
  return true
}
let busy = true
const loom = useCanvas(canvas, draw, { cloth: true, resized: weave, every: () => (busy ? 0 : 33) })

/* ---------- Main ---------- */
function move(event) {
  const box = canvas.value.getBoundingClientRect()
  const [x, y] = [event.clientX - box.left, event.clientY - box.top]
  if (lens.held) {
    const speed = Math.min(1, Math.hypot(x - lens.tx, y - lens.ty) / 60)
    if (speed > 0.04) waves.push(x / box.width, y / box.height, -0.34 * speed)
  }
  Object.assign(lens, { tx: x, ty: y, held: true })
  loom.wake()
}
function leave() {
  Object.assign(lens, { held: false, left: performance.now() })
  loom.wake()
}
function pick(event) {
  if (dive > 0.05) return
  move(event)
  const { x, y } = { x: event.offsetX, y: event.offsetY }
  const home = [(card.target.x + 0.5 - PAD) * pitch, (card.target.y + 0.5) * pitch]
  read(card.target.x + 0.5 + (x - home[0]) / pitch, card.target.y + 0.5 + (y - home[1]) / pitch)
  waves.push(x / canvas.value.clientWidth, y / canvas.value.clientHeight, -1.3, 3)
  go({ name: 'article', params: { slug: tip.value.slug } }, { at: tip.value.at })
}

/* ---------- Recherche dans le texte ---------- */
const query = ref('')
const needle = computed(() => plain(query.value.trim()))
const hits = computed(() => {
  if (needle.value.length < 2) return null
  const found = []
  for (const article of articles.value) {
    const words = wordsOf(article)
    let first = -1
    let count = 0
    words.forEach((w, i) => {
      if (!w.key.includes(needle.value)) return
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
const open = (hit) => hit && go({ name: 'article', params: { slug: hit.article.slug } }, { at: hit.at })

let pause = 0
watch(needle, () => {
  clearTimeout(pause)
  pause = setTimeout(() => {
    weave()
    if (!hits.value?.length) return
    waves.push(0.5, 0.5, -0.5, 10)
    tick(900)
  }, 160)
})
watch(content, weave)

onMounted(async () => {
  await inked()
  ready = true
  loom.refit()
})
</script>

<script>
/** L'ouverture ne se rejoue pas quand on revient à l'accueil */
let opened = false
</script>

<template>
  <section ref="root" class="tr-hero" :class="{ 'is-still': still || !hasGpu() }" data-bath="0" data-nav="home">
    <div class="tr-hero__pin">
      <h1 class="tr-hide">{{ content.profile.name }}</h1>
      <canvas
        ref="canvas"
        aria-hidden="true"
        @pointermove="move"
        @pointerdown="move"
        @pointerleave="leave"
        @pointercancel="leave"
        @click="pick"
      />
      <div ref="frame" class="tr-loupe" aria-hidden="true">
        <span class="tr-loupe__frame" />
        <p class="tr-small">
          <b>{{ tip.words }}</b
          >{{ typeset(tip.title) }}
        </p>
      </div>
      <p ref="gauge" class="tr-gauge" aria-hidden="true"><b class="tr-num" /><span>{{ typeset(deep?.title ?? '') }}</span></p>

      <div ref="hem" class="tr-hem tr-wrap">
        <div class="tr-hem__say" data-bath="0">
          <h2 class="tr-h3">{{ content.profile.role }}</h2>
          <p>{{ t('hero.lead') }}</p>
          <Go class="tr-btn" :to="{ name: 'article', params: { slug: latest.slug } }">{{ t('hero.cta') }}</Go>
        </div>
        <form class="tr-find" role="search" data-bath="0" @submit.prevent="open(hits?.[0])">
          <ul v-if="hits?.length" class="tr-find__hits">
            <li v-for="h in hits.slice(0, 3)" :key="h.article.slug">
              <Go :to="{ name: 'article', params: { slug: h.article.slug } }" :at="h.at">
                <b class="tr-num">{{ num(h.count) }}</b
                >{{ typeset(h.article.title) }}
              </Go>
            </li>
          </ul>
          <label for="tr-find">{{ t('hero.search') }}</label>
          <input id="tr-find" v-model="query" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" :placeholder="t('hero.sample')" />
          <p class="tr-find__say tr-small tr-soft" role="status">{{ verdict }}</p>
        </form>
      </div>
    </div>
  </section>
</template>

<style>
.tr-hero {
  position: relative;
  height: 250svh;
}
.tr-hero.is-still {
  height: 100svh;
}
.tr-hero__pin {
  position: sticky;
  top: 0;
  height: 100svh;
  overflow: hidden;
  /* La chaîne nue, en attendant le tissu */
  background: repeating-linear-gradient(90deg, var(--tr-deep) 0 4px, var(--tr-cotton) 4px 7px);
}
.tr-hero__pin > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: none;
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
}

/* Le compte-fils : un cadre gradué, et ce qu'on y lit */
.tr-loupe {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  pointer-events: none;
}
.tr-loupe__frame {
  position: absolute;
  inset: calc(var(--half) * -1) auto auto calc(var(--half) * -1);
  width: calc(var(--half) * 2);
  height: calc(var(--half) * 2);
  outline: 7px solid var(--tr-gold);
  box-shadow: 0 18px 50px 8px rgb(0 0 0 / 0.42);
}
/* Une graduation par fil */
.tr-loupe__frame::before,
.tr-loupe__frame::after {
  content: '';
  position: absolute;
  inset: -7px 0 auto;
  height: 7px;
  background: repeating-linear-gradient(90deg, var(--tr-dark) 0 1.5px, transparent 1.5px 18px);
}
.tr-loupe__frame::after {
  inset: 0 auto 0 -7px;
  width: 7px;
  height: auto;
  background: repeating-linear-gradient(var(--tr-dark) 0 1.5px, transparent 1.5px 18px);
}
/* La légende reste sous la barre, même quand la loupe y monte */
.tr-loupe p {
  position: absolute;
  top: max(calc(var(--half) * -1 - 7px), var(--low));
  width: 230px;
  padding: 12px 14px 13px;
  background: var(--tr-gold);
  color: var(--tr-dark);
  font-size: 14px;
  line-height: 1.3;
}
.tr-loupe.is-mute p {
  display: none;
}
.tr-loupe.is-left p {
  right: calc(var(--half) + 7px);
}
.tr-loupe.is-right p {
  left: calc(var(--half) + 7px);
}
.tr-loupe.is-below p,
.tr-loupe.is-above p {
  top: calc(var(--half) + 7px);
  left: calc(var(--half) * -1 - 7px);
  width: calc(var(--half) * 2 + 14px);
}
.tr-loupe.is-above p {
  top: auto;
  bottom: calc(var(--half) + 7px);
}
.tr-loupe b {
  display: block;
  margin-bottom: 4px;
  font-size: 17px;
  font-weight: 500;
}

.tr-gauge {
  position: absolute;
  bottom: clamp(20px, 4vh, 40px);
  left: var(--tr-side);
  display: flex;
  align-items: baseline;
  gap: 14px;
  max-width: min(560px, calc(100% - 2 * var(--tr-side)));
  padding: 10px 16px 12px;
  background: var(--tr-gold);
  color: var(--tr-dark);
  font-size: 16px;
  line-height: 1.3;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.25s;
}
.tr-gauge b {
  font: 800 26px/1 var(--tr-display);
  white-space: nowrap;
}
.tr-gauge b::before {
  content: '×';
  margin-right: 4px;
  font: 500 22px/1 var(--tr-text);
}

/* L'ourlet : deux étiquettes cousues au bas de l'étoffe */
.tr-hem {
  position: absolute;
  inset: auto 0 clamp(16px, 4vh, 40px);
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 24px;
  pointer-events: none;
}
.tr-hem > * {
  padding: 22px 24px 24px;
  box-shadow: 0 14px 40px rgb(0 0 0 / 0.34);
  pointer-events: auto;
}
.tr-hem__say {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px 28px;
  align-items: center;
  max-width: 720px;
}
.tr-hem__say p {
  max-width: 46ch;
  font-size: 17px;
  line-height: 1.42;
}
.tr-hem__say .tr-h3 {
  grid-column: 1 / -1;
}
.tr-hem__say .tr-btn {
  align-self: end;
}
.tr-find {
  position: relative;
  width: min(380px, 100%);
  flex: none;
  font-size: 16px;
}
.tr-find label {
  font-weight: 500;
}
.tr-find input {
  display: block;
  width: 100%;
  height: 48px;
  margin-top: 8px;
  padding: 0 14px;
  border: 0;
  border-bottom: 4px solid var(--tr-gold);
  border-radius: 0;
  background: color-mix(in oklab, var(--tr-dark) 8%, var(--tr-cotton));
  font: 400 18px var(--tr-text);
  appearance: none;
}
.tr-find input::placeholder {
  color: var(--tr-soft);
  opacity: 1;
}
.tr-find__say {
  min-height: 21px;
  margin: 8px 0 -8px;
}
.tr-find__hits {
  position: absolute;
  inset: auto 0 100%;
  background: var(--tr-gold);
  color: var(--tr-dark);
}
.tr-find__hits a {
  display: grid;
  grid-template-columns: 3.4ch 1fr;
  gap: 10px;
  padding: 11px 16px 11px 12px;
  border-bottom: 1px solid color-mix(in oklab, var(--tr-dark) 30%, transparent);
  font-size: 15px;
  line-height: 1.3;
  transition: background-color 0.15s;
}
.tr-find__hits a:hover,
.tr-find__hits a:focus-visible {
  background: var(--tr-dark);
  color: var(--tr-cotton);
}
.tr-find__hits b {
  text-align: right;
}

@media (max-width: 1100px) {
  .tr-hem {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
  }
  .tr-hem__say,
  .tr-find {
    width: 100%;
    max-width: none;
  }
  .tr-find {
    padding-top: 0;
  }
  .tr-find__hits {
    inset: 100% 0 auto;
    transform: translateY(-100%);
    display: none;
  }
}
@media (max-width: 620px) {
  .tr-hem {
    bottom: 0;
    padding-inline: 0;
  }
  .tr-hem > * {
    padding: 18px var(--tr-side);
    box-shadow: none;
  }
  .tr-hem__say {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .tr-find {
    padding-top: 0;
  }
  .tr-loupe b {
    font-size: 15px;
  }
  .tr-loupe p {
    font-size: 13px;
  }
}
</style>
