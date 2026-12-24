<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { readPref, writePref } from '../../../core/prefs.js'
import { clamp, noise, onScroll, still } from '../motion.js'
import { tick } from '../sound.js'
import { content, month, t, typeset } from '../text.js'
import Badge from './Badge.vue'
import Band from './Band.vue'
import Go from './Go.vue'

/**
 * Les articles, accrochés à un rail comme des badges de conférence. La section reste en
 * place pendant qu'on descend et le rail défile ; chaque badge est un vrai pendule.
 * Sur petit écran ou en mouvement réduit, le rail se fait défiler au doigt.
 */
const { filter } = inject('trame')
const VIEW = 'trame:recherche'
const view = ref(readPref(VIEW, 'badges') === 'liste' ? 'liste' : 'badges')
function show(id) {
  view.value = id
  writePref(VIEW, id)
}
const all = computed(() => content.value.articles)
const list = computed(() => all.value.filter((a) => !filter.value || a.category === filter.value))
const serial = (article) => all.value.length - all.value.indexOf(article)
const minutes = computed(() => all.value.reduce((n, a) => n + a.readTime, 0))
const domain = (id) => content.value.categories.find((c) => c.id === id)?.label

/* ---------- Rail ---------- */
const rack = ref(null)
const pin = ref(null)
const track = ref(null)
const compact = window.matchMedia('(max-width: 860px), (max-height: 680px)')
const small = ref(compact.matches)
const resize = (event) => (small.value = event.matches)
const pinned = computed(() => view.value === 'badges' && !small.value && !still.value)
const travel = ref(0)

let pendants = []
let raf = 0
let last = 0
let visible = false
let before = { x: 0, v: 0 }

function measure() {
  if (!track.value) return
  travel.value = pinned.value ? Math.max(0, track.value.scrollWidth - pin.value.clientWidth) : 0
  const els = [...track.value.querySelectorAll('.tr-pendant')]
  pendants = els.map((el, i) => ({ el, rest: (noise(i * 13 + 2) - 0.5) * 0.075, a: pendants[i]?.a ?? 0, v: pendants[i]?.v ?? 0 }))
  if (still.value) for (const p of pendants) p.el.style.rotate = `${p.rest}rad`
  wake()
}
const offset = () => (pinned.value ? clamp(-rack.value.getBoundingClientRect().top, 0, travel.value) : (pin.value?.scrollLeft ?? 0))

function swing(now) {
  raf = 0
  if (!track.value) return
  const dt = last ? clamp((now - last) / 1000, 0.004, 0.034) : 0.016
  last = now
  const x = offset()
  if (pinned.value) track.value.style.transform = `translate3d(${-x}px, 0, 0)`
  if (still.value) return
  const v = clamp((x - before.x) / dt, -2600, 2600)
  const push = clamp((v - before.v) / dt, -16000, 16000) * 0.0017
  before = { x, v }
  pendants.forEach((p, i) => {
    const pull = -40 * (p.a - p.rest) - 2.7 * p.v - push * (0.85 + noise(i) * 0.3) + Math.sin(now * 0.0011 + i * 1.9) * 0.34
    p.v += pull * dt
    p.a = clamp(p.a + p.v * dt, -0.5, 0.5)
    p.el.style.rotate = `${p.a.toFixed(4)}rad`
  })
  if (visible) raf = requestAnimationFrame(swing)
  else last = 0
}
function wake() {
  if (!raf && visible) raf = requestAnimationFrame(swing)
}
function nudge(event, i) {
  if (still.value || event.pointerType === 'touch' || !pendants[i]) return
  pendants[i].v -= clamp(event.movementX * 0.16, -2.6, 2.6) || 0.8
  tick(900)
}
/** Un badge atteint au clavier doit être à l'écran : on fait avancer le rail jusqu'à lui */
function reveal(event) {
  if (!pinned.value || !event.target.matches(':focus-visible')) return
  const item = event.target.closest('li')
  const x = clamp(item.offsetLeft + item.offsetWidth / 2 - pin.value.clientWidth / 2, 0, travel.value)
  window.scrollTo(0, rack.value.getBoundingClientRect().top + window.scrollY + x)
}

let observer = null
let sizes = null
onScroll(wake)
onMounted(() => {
  compact.addEventListener('change', resize)
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })
  observer.observe(rack.value)
  sizes = new ResizeObserver(measure)
  sizes.observe(rack.value)
  measure()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  observer?.disconnect()
  sizes?.disconnect()
  compact.removeEventListener('change', resize)
})
watch([list, pinned, view], async () => {
  await nextTick()
  if (track.value && !pinned.value) track.value.style.transform = ''
  measure()
})
// Filtrer raccourcit le rail : on repart du premier badge si l'on était déjà engagé dedans.
watch([filter, view], async () => {
  await nextTick()
  const top = rack.value.getBoundingClientRect().top
  if (top < 0) window.scrollTo(0, top + window.scrollY)
  if (pin.value) pin.value.scrollLeft = 0
})
</script>

<template>
  <section id="recherche" class="tr-research" data-tone="paper" data-nav="research" :aria-label="t('research.title')">
    <div ref="rack" class="tr-rack" :class="{ 'is-pinned': pinned }" :style="{ '--travel': `${travel}px` }">
      <div class="tr-rack__in">
        <div class="tr-wrap">
          <header class="tr-research__head">
            <div class="tr-grid">
              <h2 class="tr-h2">{{ t('research.title') }}</h2>
              <p class="tr-voice">{{ t('research.lead', { n: all.length, d: month(all.at(-1).date), m: minutes }) }}</p>
            </div>
            <div class="tr-research__tools">
              <div class="tr-seg" role="group" :aria-label="t('research.filter')">
                <button type="button" :aria-pressed="!filter" @click="filter = ''">{{ t('research.all') }}</button>
                <button v-for="c in content.categories" :key="c.id" type="button" :aria-pressed="filter === c.id" @click="filter = c.id">
                  {{ c.label }}
                </button>
              </div>
              <div class="tr-seg" role="group" :aria-label="t('research.view')">
                <button type="button" :aria-pressed="view === 'badges'" @click="show('badges')">{{ t('research.badges') }}</button>
                <button type="button" :aria-pressed="view === 'liste'" @click="show('liste')">{{ t('research.list') }}</button>
              </div>
            </div>
          </header>
        </div>

        <div v-if="view === 'badges'" ref="pin" class="tr-rack__pin no-scrollbar" @scroll.passive="wake" @focusin="reveal">
          <ul ref="track" class="tr-rack__track">
            <li v-for="(a, i) in list" :key="a.slug" :style="{ '--drop': `${70 + Math.round(noise(i * 17 + 4) * 58)}px` }">
              <div class="tr-pendant" @pointerenter="nudge($event, i)">
                <span class="tr-strap" aria-hidden="true">LeonTechLab · {{ a.id }} · LeonTechLab</span>
                <svg class="tr-clip" viewBox="0 0 36 44" aria-hidden="true">
                  <path d="M3 0h30v11H3z" fill="#8d929b" />
                  <path d="M3 0h30v3H3z" fill="#c9ccd2" />
                  <path d="M14 11h8v7h-8z" fill="#5c6067" />
                  <path d="M10 18h16v5a8 8 0 0 1-2 5v10a6 6 0 0 1-12 0V28a8 8 0 0 1-2-5z" fill="#a9adb5" />
                  <path d="M15 24h6v13a3 3 0 0 1-6 0z" fill="#0b0c0e" />
                  <path d="M10 18h16v2H10z" fill="#e4e6ea" />
                </svg>
                <Badge :article="a" :serial="serial(a)" />
              </div>
            </li>
          </ul>
        </div>

        <div v-else class="tr-wrap">
          <ol class="tr-list">
            <li v-for="a in list" :key="a.slug">
              <Go :to="{ name: 'article', params: { slug: a.slug } }">
                <span class="tr-label tr-soft">{{ month(a.date) }}</span>
                <span class="tr-list__title">{{ typeset(a.title) }}</span>
                <span class="tr-list__band"><Band :articles="[a]" :pitch="4.6" /></span>
                <span class="tr-label tr-soft">{{ domain(a.category) }}<br />{{ t('research.min', { n: a.readTime }) }}</span>
              </Go>
            </li>
          </ol>
        </div>
        <p v-if="!list.length" class="tr-wrap tr-voice">{{ t('research.none') }}</p>
      </div>
    </div>
  </section>
</template>

<style>
.tr-research {
  --bw: clamp(204px, 31.5svh, 304px);
}
.tr-rack__in {
  padding-top: calc(var(--tr-bar) + clamp(28px, 5svh, 56px));
  overflow: clip;
}
.tr-rack.is-pinned {
  height: calc(100svh + var(--travel));
}
.tr-rack.is-pinned .tr-rack__in {
  position: sticky;
  top: 0;
  height: 100svh;
}
.tr-research__head {
  display: grid;
  gap: clamp(16px, 2.6svh, 28px);
  margin-bottom: clamp(18px, 2.8svh, 30px);
}
.tr-research__head .tr-h2 {
  grid-column: 1 / 7;
}
.tr-research__head .tr-voice {
  grid-column: 7 / 13;
  max-width: 44ch;
}
.tr-research__tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px 20px;
}

.tr-rack__pin {
  position: relative;
}
.tr-rack__pin::before {
  content: '';
  position: absolute;
  z-index: 1;
  inset: 0 0 auto;
  height: 3px;
  background: var(--tr-night);
}
.tr-rack:not(.is-pinned) .tr-rack__pin {
  overflow: auto clip;
  scroll-snap-type: x proximity;
  padding-bottom: 56px;
}
.tr-rack__track {
  display: flex;
  gap: clamp(28px, 3.6vw, 60px);
  width: max-content;
  padding-inline: max(var(--tr-side), calc((100vw - var(--tr-max)) / 2 + var(--tr-side)));
  will-change: transform;
}
.tr-rack__track li {
  flex: none;
  scroll-snap-align: center;
}
.tr-pendant {
  display: flex;
  flex-direction: column;
  align-items: center;
  transform-origin: 50% 0;
}
.tr-strap {
  width: 28px;
  height: var(--drop);
  padding-top: 9px;
  overflow: hidden;
  background: var(--tr-key);
  color: #fff;
  font: 700 10px/28px var(--tr-mono);
  font-stretch: 87.5%;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  writing-mode: vertical-rl;
}
.tr-clip {
  position: relative;
  z-index: 1;
  width: 36px;
  height: 44px;
  margin-bottom: -22px;
}

.tr-list {
  padding-bottom: var(--tr-pad);
}
.tr-list a {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 6fr) minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--tr-gutter);
  align-items: center;
  padding-block: 18px;
  border-top: 1px solid var(--tr-line);
  transition: color 0.2s;
}
.tr-list li:last-child a {
  border-bottom: 1px solid var(--tr-line);
}
.tr-list a:hover {
  color: var(--tr-accent);
}
.tr-list__title {
  font: 900 clamp(18px, 1.7vw, 25px) / 1 var(--tr-display);
  font-stretch: 72%;
  text-transform: uppercase;
  text-wrap: balance;
}
.tr-list__band {
  height: 44px;
}
.tr-list__band .tr-band {
  pointer-events: none;
}

@media (max-width: 860px) {
  .tr-research {
    --bw: min(74vw, 290px);
  }
  .tr-research__head .tr-h2,
  .tr-research__head .tr-voice {
    grid-column: 1 / -1;
  }
  .tr-research__head .tr-voice {
    margin-top: 16px;
  }
  .tr-list a {
    grid-template-columns: 1fr;
    gap: 10px;
  }
}
</style>
