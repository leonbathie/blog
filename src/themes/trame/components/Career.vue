<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import RichText from '../../../components/RichText.vue'
import { useCanvas } from '../canvas.js'
import { STRIP, banner, inked, picture, wayOf } from '../draft.js'
import { clamp, onScroll, still } from '../motion.js'
import { weaveOnto } from '../swatch.js'
import { content, t } from '../text.js'
import Dip from './Dip.vue'
import Patch from './Patch.vue'
import Tapestry from './Tapestry.vue'
import Title from './Title.vue'

/** Parcours : le portrait tissé, une bande dont chaque étape est un morceau, et les liens pour écrire */
const about = computed(() => content.value.profile.about)

/** Hors ligne, la photo GitHub manque : les initiales la remplacent */
const known = ref(true)
watch(
  () => content.value.profile.avatar,
  (src) => picture(src).then(
    () => (known.value = true),
    () => (known.value = false),
  ),
  { immediate: true },
)

/* ---------- La bande : elle se tisse à mesure qu'on descend ---------- */
const canvas = ref(null)
const steps = ref(null)
const FRINGE = 9 // rangs
const thread = () => bande.view.w / STRIP
const WAYS = [4, 1, 2, 6]
let card = null
let ready = false
let woven = 0
function rule() {
  if (!ready) return
  card = banner([...steps.value.children].map((step, i) => ({ text: about.value.timeline[i].role, rows: Math.round(step.offsetHeight / thread()), way: wayOf(WAYS[i % WAYS.length]) })))
}
function draw(ctx, { w, dpr, dt, still: frozen }) {
  if (!card) return false
  const box = steps.value.getBoundingClientRect()
  const goal = frozen ? 1 : clamp((window.innerHeight * 0.78 - box.top) / box.height)
  woven = frozen ? 1 : Math.max(woven, woven + (goal - woven) * Math.min(1, dt * 7))
  weaveOnto(ctx, card, [0, 0, w * dpr, (card.rows + FRINGE + 1) * thread() * dpr], {
    woven: woven > 0.998 ? 1e6 : woven * card.rows,
    fringe: FRINGE,
  })
  return goal - woven > 0.002
}
const bande = useCanvas(canvas, draw, { resized: rule })
onScroll(bande.wake)
watch(content, bande.refit, { flush: 'post' })
onMounted(async () => {
  await inked()
  ready = true
  bande.refit()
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
  <section id="parcours" class="tr-sec tr-career" data-bath="4" data-nav="career" :aria-label="t('career.title')">
    <Dip into="deep" />
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <Title class="tr-h1" :text="t('career.title')" />
        <RichText class="tr-lead" tag="p" :text="about.title" />
      </header>

      <div class="tr-grid tr-career__body">
        <div class="tr-portrait">
          <Tapestry v-if="known" :src="content.profile.avatar" :alt="t('career.portrait', { x: content.profile.name })" :thread="3.6" hang />
          <Patch v-else kind="brocade" :text="content.profile.initials" :way="{ ground: 2, pick: 1, trim: 4 }" />
        </div>
        <div class="tr-career__main">
          <RichText class="tr-career__text" tag="p" :text="about.text" />
          <div class="tr-steps" :class="{ 'is-still': still }">
            <canvas ref="canvas" aria-hidden="true" />
            <ol ref="steps">
              <li v-for="step in about.timeline" :key="step.period">
                <p class="tr-steps__when">{{ step.period }}</p>
                <h3 class="tr-h3">{{ step.role }}</h3>
                <RichText tag="p" :text="step.text" />
              </li>
            </ol>
          </div>
        </div>
      </div>

      <h3 class="tr-h2 tr-career__write">{{ t('career.contact', { x: content.profile.name }) }}</h3>
      <ul class="tr-contact">
        <li v-for="l in links" :key="l.label">
          <a class="tr-fill" :href="l.href" :target="l.href.startsWith('http') ? '_blank' : undefined" rel="noopener noreferrer">
            <span>{{ l.label }}</span>
            <span class="tr-contact__text">{{ l.text }}</span>
          </a>
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-career__body {
  align-items: start;
}
/* Le portrait accompagne la lecture du parcours */
.tr-portrait {
  position: sticky;
  top: calc(var(--tr-bar) + 28px);
  grid-column: 1 / 6;
}
.tr-portrait canvas {
  height: auto;
  aspect-ratio: 1 / 1.08;
}
.tr-career__main {
  grid-column: 7 / 13;
  display: grid;
  gap: clamp(40px, 4.6vw, 76px);
}
.tr-career__text {
  max-width: 62ch;
}
.tr-steps {
  position: relative;
  padding-bottom: 56px;
}
.tr-steps > canvas {
  position: absolute;
  inset: 0 auto auto 0;
  width: 145px;
  height: 100%;
}
.tr-steps li {
  display: grid;
  gap: 8px;
  align-content: start;
  min-height: 190px;
  padding: 4px 0 44px calc(145px + var(--tr-gutter) * 1.5);
  font-size: 17px;
  line-height: 1.5;
}
.tr-steps__when {
  color: var(--tr-thread);
  font-weight: 700;
}

.tr-career__write {
  margin-top: clamp(72px, 8vw, 136px);
}
.tr-contact {
  margin-top: 28px;
  border-bottom: 2px solid var(--tr-line);
}
.tr-contact a {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 10fr);
  align-items: baseline;
  gap: 4px var(--tr-gutter);
  padding: 20px 0 22px;
  border-top: 2px solid var(--tr-line);
}
.tr-contact span {
  transition: transform 0.35s var(--tr-ease);
}
.tr-contact a:hover span,
.tr-contact a:focus-visible span {
  transform: translateX(18px);
}
.tr-contact__text {
  font: 800 clamp(20px, 5.4vw, 76px) / 1 var(--tr-display);
  overflow-wrap: anywhere;
}

@media (max-width: 980px) {
  .tr-portrait {
    position: relative;
    top: auto;
    grid-column: 1 / 9;
  }
  .tr-career__main {
    grid-column: 1 / -1;
    margin-top: 40px;
  }
}
@media (max-width: 620px) {
  .tr-portrait {
    grid-column: 1 / 11;
  }
  .tr-steps > canvas {
    width: 73px;
  }
  .tr-steps li {
    padding-left: 93px;
  }
  .tr-contact a {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
