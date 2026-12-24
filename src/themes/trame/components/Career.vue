<script setup>
import { computed, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { dot, useCanvas } from '../canvas.js'
import { cover, loadImage, sample } from '../halftone.js'
import { NIGHT, ink } from '../inks.js'
import { clamp, onScroll, smooth, still } from '../motion.js'
import { content, t } from '../text.js'

/** Parcours : le portrait en pastilles, la frise, et les liens pour écrire */
const about = computed(() => content.value.profile.about)

/* ---------- Portrait : la photo GitHub en deux encres, tons chauds en noir, tons froids en couleur ---------- */
const canvas = ref(null)
const ready = ref(false)
let photo = null
let cells = 0
/** Par encre : [colonne, ligne, rayon], en cellules */
let plates = { warm: [], cool: [] }
const hand = { on: false, k: 0, x: 0, y: 0 }
function expose() {
  if (!photo || !toile.view.w) return
  cells = Math.round(clamp(toile.view.w / 5.2, 52, 88))
  const spots = sample(photo, cells, cells, cover(photo, 1, 1))
  // Le plus clair devient papier et le plus sombre aplat, quelle que soit la photo.
  const range = spots.map((s) => s.light).sort((x, y) => x - y)
  const [low, high] = [0.04, 0.94].map((k) => range[Math.floor(k * (range.length - 1))])
  plates = { warm: [], cool: [] }
  spots.forEach(({ light, cool }, i) => {
    const r = 0.64 * Math.sqrt(1 - smooth(low, high, light))
    if (r > 0.06) plates[cool ? 'cool' : 'warm'].push([i % cells, Math.floor(i / cells), r])
  })
  toile.wake()
}
function draw(ctx, { w, dt }) {
  if (!cells) return false
  const size = w / cells
  hand.k += ((hand.on ? 1 : 0) - hand.k) * Math.min(1, dt * 8)
  for (const [plate, color] of [
    [plates.cool, ink.value.key],
    [plates.warm, NIGHT],
  ]) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (const [cx, cy, r] of plate) {
      const [x, y] = [(cx + 0.5) * size, (cy + 0.5) * size]
      const [dx, dy] = [x - hand.x, y - hand.y]
      const near = hand.k > 0.01 ? hand.k * Math.exp(-(dx * dx + dy * dy) / (w * w * 0.03)) : 0
      dot(ctx, x, y, r * size * (1 - near * 0.55))
    }
    ctx.fill()
  }
  return hand.k > 0.01
}
const toile = useCanvas(canvas, draw, { resized: expose })
watch(
  () => content.value.profile.avatar,
  (src) =>
    src &&
    loadImage(src)
      .then((image) => {
        photo = image
        ready.value = true
        expose()
      })
      .catch(() => (ready.value = false)), // hors ligne : les initiales restent
  { immediate: true },
)
function look(event) {
  if (still.value) return
  const box = canvas.value.getBoundingClientRect()
  Object.assign(hand, { on: event.type !== 'pointerleave', x: event.clientX - box.left, y: event.clientY - box.top })
  toile.wake()
}

/* ---------- Frise : le fil se tend à mesure qu'on descend ---------- */
const line = ref(null)
const drawn = ref(still.value ? 1 : 0)
onScroll(() => {
  if (still.value) return (drawn.value = 1)
  const box = line.value?.getBoundingClientRect()
  if (box) drawn.value = smooth(-0.05, 1, (window.innerHeight * 0.72 - box.top) / box.height)
})

const links = computed(() => {
  const { github, linkedin, email } = content.value.profile.links
  return [
    { label: t('career.mail'), text: email, href: `mailto:${email}` },
    { label: 'GitHub', text: github.replace('https://', ''), href: github },
    { label: 'LinkedIn', text: linkedin.replace('https://', ''), href: linkedin },
  ]
})
</script>

<template>
  <section id="parcours" class="tr-sec tr-cross tr-career" data-tone="paper" data-nav="career" :aria-label="t('career.title')">
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <h2 class="tr-h2">{{ t('career.title') }}</h2>
        <RichText class="tr-voice" tag="p" :text="about.title" />
      </header>

      <div class="tr-grid tr-career__top">
        <figure class="tr-portrait">
          <canvas ref="canvas" role="img" :aria-label="t('career.portrait', { x: content.profile.name })" @pointermove="look" @pointerleave="look" />
          <span v-if="!ready" class="tr-big" aria-hidden="true">{{ content.profile.initials }}</span>
        </figure>
        <RichText class="tr-career__text" tag="p" :text="about.text" />
      </div>

      <ol ref="line" class="tr-line" :style="{ '--drawn': drawn }">
        <li v-for="(step, i) in about.timeline" :key="step.period" :class="{ 'is-now': step.current, 'is-on': drawn >= i / about.timeline.length }">
          <span class="tr-label">{{ step.period }}</span>
          <h3 class="tr-h3">{{ step.role }}</h3>
          <RichText tag="p" :text="step.text" />
        </li>
      </ol>

      <h3 class="tr-h2 tr-career__write">{{ t('career.contact', { x: content.profile.name }) }}</h3>
      <ul class="tr-contact">
        <li v-for="l in links" :key="l.label">
          <a :href="l.href" :target="l.href.startsWith('http') ? '_blank' : undefined" rel="noopener noreferrer">
            <span class="tr-label tr-soft">{{ l.label }}</span>
            <span class="tr-contact__text">{{ l.text }}</span>
          </a>
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-career__top {
  align-items: end;
  margin-bottom: clamp(56px, 7vw, 112px);
}
.tr-portrait {
  position: relative;
  grid-column: 1 / 5;
}
.tr-portrait canvas {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
.tr-portrait span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: var(--tr-key);
  color: #fff;
}
.tr-career__text {
  grid-column: 7 / 13;
  max-width: 62ch;
}

.tr-line {
  position: relative;
}
.tr-line::before,
.tr-line::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(25% - var(--tr-gutter));
  width: 1px;
  background: var(--tr-line);
}
.tr-line::after {
  width: 5px;
  margin-left: -2px;
  background: var(--tr-key);
  transform: scaleY(var(--drawn));
  transform-origin: 50% 0;
}
.tr-line li {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr) minmax(0, 4fr);
  gap: 0 var(--tr-gutter);
  align-items: start;
  padding-block: 26px 40px;
  font-size: 16px;
}
.tr-line li::before {
  content: '';
  position: absolute;
  z-index: 1;
  top: 28px;
  left: calc(25% - var(--tr-gutter) - 8px);
  width: 17px;
  height: 17px;
  border: 3px solid var(--tr-key);
  border-radius: 50%;
  background: var(--tr-paper);
  transition:
    transform 0.4s var(--tr-ease),
    background-color 0.3s;
}
.tr-line li.is-on::before {
  background: var(--tr-key);
}
.tr-line li.is-now.is-on::before {
  background: var(--tr-signal);
  transform: scale(1.4);
}
.tr-line .tr-label {
  padding-top: 3px;
}

.tr-career__write {
  margin-top: clamp(56px, 7vw, 112px);
}
.tr-contact {
  margin-top: 28px;
}
.tr-contact a {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
  align-items: baseline;
  gap: var(--tr-gutter);
  padding-block: 18px;
  border-top: 1px solid var(--tr-line);
  transition:
    color 0.2s,
    padding 0.35s var(--tr-ease);
}
.tr-contact li:last-child a {
  border-bottom: 1px solid var(--tr-line);
}
.tr-contact a::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  background: var(--tr-key);
  transform: translateY(101%);
  transition: transform 0.38s var(--tr-ease);
}
.tr-contact a:hover,
.tr-contact a:focus-visible {
  padding-inline: 18px;
  color: #fff;
}
.tr-contact a:hover::before,
.tr-contact a:focus-visible::before {
  transform: none;
}
.tr-contact a:hover .tr-soft,
.tr-contact a:focus-visible .tr-soft {
  color: inherit;
}
.tr-contact__text {
  font: 900 clamp(20px, 3.3vw, 48px) / 1 var(--tr-display);
  font-stretch: 66%;
  overflow-wrap: anywhere;
}

@media (max-width: 860px) {
  .tr-portrait {
    grid-column: 1 / 9;
  }
  .tr-career__text {
    grid-column: 1 / -1;
    margin-top: 32px;
  }
  .tr-line::before,
  .tr-line::after {
    left: 8px;
  }
  .tr-line li {
    grid-template-columns: 1fr;
    gap: 8px;
    padding-left: 40px;
  }
  .tr-line li::before {
    left: 0;
  }
  .tr-contact a {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
