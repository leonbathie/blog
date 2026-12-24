<script setup>
import { computed, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import { content, t } from '../text.js'
import Dip from './Dip.vue'
import Patch from './Patch.vue'
import Title from './Title.vue'

/**
 * Les dépôts, cousus en damier : un carré de tissu, un carré de texte. Le motif d'un carré est
 * le nom du dépôt, chaque lettre écrite en binaire, du centre vers le bord.
 */
const WAYS = [
  { ground: 0, pick: 1, trim: 4 },
  { ground: 4, pick: 6, trim: 1 },
  { ground: 1, pick: 2, trim: 5 },
  { ground: 6, pick: 3, trim: 4 },
  { ground: 3, pick: 0, trim: 1 },
  { ground: 0, pick: 4, trim: 8 },
  { ground: 1, pick: 0, trim: 4 },
]
const cat = ref('')
const near = ref('')
const all = computed(() => content.value.repos)
const repos = computed(() => all.value.filter((r) => !cat.value || r.cat === cat.value))
const index = computed(() => `${content.value.profile.links.github}?tab=repositories`)
const way = (r) => WAYS[all.value.indexOf(r) % WAYS.length]
/** Longueur du plus long morceau d'un nom, entre deux tirets : le corps du texte s'y ajuste */
const longest = (name) => Math.max(...name.split(/(?<=-)|\s/).map((part) => part.length))

/** « H&D MADAR & IBS » → « H&D Madar & IBS » : seuls les sigles gardent leurs capitales */
const calm = (text) => text.replace(/[A-Z]{2,}/g, (word) => (/^(GPU|IBS|VPS)$/.test(word) ? word : word[0] + word.slice(1).toLowerCase()))
const works = computed(() => content.value.systems.map((s) => ({ ...s, place: calm(s.code.replace(/^.*\/\/ /, '')), state: calm(s.status) })))
const machines = computed(() => content.value.infrastructure.map((n) => ({ ...n, place: calm(n.node.replace(/^.* : /, '')), state: calm(n.status) })))
</script>

<template>
  <section id="projets" class="tr-sec tr-projects" data-bath="3" data-nav="projects" :aria-label="t('projects.title')">
    <Dip into="mid" />
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <Title class="tr-h1" :text="t('projects.title')" />
        <p class="tr-lead">{{ t('projects.lead', { n: all.filter((r) => r.public).length, m: all.length }) }}</p>
      </header>
      <div class="tr-seg tr-projects__tools" role="group" :aria-label="t('projects.filter')">
        <button type="button" :data-text="t('projects.all')" :aria-pressed="!cat" @click="cat = ''">{{ t('projects.all') }}</button>
        <button v-for="c in content.repoCategories" :key="c.id" type="button" :data-text="c.label" :aria-pressed="cat === c.id" @click="cat = c.id">{{ c.label }}</button>
      </div>
    </div>

    <TransitionGroup tag="ul" name="tr-sew" class="tr-quilt">
      <li v-for="(r, i) in repos" :key="r.name" @pointerenter="near = r.name" @pointerleave="near = ''" @focusin="near = r.name" @focusout="near = ''">
        <div class="tr-quilt__cloth"><Patch :text="r.name" :way="way(r)" :thread="6" :delay="(i % 3) * 0.12" :stir="near === r.name" /></div>
        <div class="tr-quilt__text tr-fill">
          <h3 :style="{ '--n': longest(r.name) }">
            <a :href="r.url" target="_blank" rel="noopener noreferrer">{{ r.name }}<span class="tr-hide">, {{ t(r.public ? 'projects.open' : 'projects.private') }}</span></a>
          </h3>
          <p>{{ r.desc }}</p>
          <p class="tr-quilt__foot">
            <span>{{ r.lang }}</span>
            <a v-if="r.site" :href="r.site" target="_blank" rel="noopener noreferrer">{{ t('projects.site') }}</a>
            <span v-else-if="!r.public">{{ t('projects.private') }}</span>
          </p>
        </div>
      </li>
      <li key="*" @pointerenter="near = '*'" @pointerleave="near = ''" @focusin="near = '*'" @focusout="near = ''">
        <div class="tr-quilt__cloth"><Patch text="leonbathie" :way="WAYS[2]" :thread="6" :stir="near === '*'" /></div>
        <div class="tr-quilt__text tr-fill">
          <h3 :style="{ '--n': 9 }"><a :href="index" target="_blank" rel="noopener noreferrer">{{ t('projects.index') }}</a></h3>
          <p>{{ content.profile.links.github.replace('https://', '') }}</p>
        </div>
      </li>
    </TransitionGroup>

    <div class="tr-wrap">
      <h3 class="tr-h2 tr-projects__sub">{{ t('projects.systems') }}</h3>
      <ul class="tr-works">
        <li v-for="s in works" :key="s.code" class="tr-grid">
          <div>
            <h4 class="tr-h3">{{ s.title }}</h4>
            <p class="tr-soft">{{ s.place }}. {{ s.state }}.</p>
          </div>
          <div>
            <RichText tag="p" :text="s.text" />
            <p class="tr-soft">{{ s.stack.join(', ') }}</p>
          </div>
        </li>
      </ul>

      <h3 class="tr-h2 tr-projects__sub">{{ t('projects.infra') }}</h3>
      <ul class="tr-machines">
        <li v-for="n in machines" :key="n.node">
          <h4 class="tr-h3">{{ n.place }}</h4>
          <p class="tr-soft">{{ n.title }}. {{ n.state }}.</p>
          <RichText tag="p" :text="n.text" />
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-projects__tools {
  margin-bottom: clamp(28px, 3vw, 48px);
}
.tr-projects__sub {
  margin: clamp(72px, 8vw, 136px) 0 clamp(20px, 2.4vw, 36px);
}

/* Le patchwork : d'un bord à l'autre de l'écran, sans marge entre les carrés */
.tr-quilt {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.tr-quilt li {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.tr-quilt__cloth {
  position: relative;
}
/* Carré au moins ; plus haut si le texte voisin en a besoin */
.tr-quilt__cloth::before {
  content: '';
  display: block;
  padding-top: 100%;
}
.tr-quilt__cloth canvas {
  position: absolute;
  inset: 0;
}
.tr-quilt__text {
  container-type: inline-size;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 20px 18px;
  font-size: 16px;
  line-height: 1.4;
}
.tr-quilt li:hover .tr-fill,
.tr-quilt li:focus-within .tr-fill {
  --pass: 1;
  color: var(--tr-dark);
}
/* Le point devant qui assemble les carrés */
.tr-quilt__text::before {
  content: '';
  position: absolute;
  inset: 5px;
  border: 2px dashed currentColor;
  opacity: 0.34;
  pointer-events: none;
}
.tr-quilt h3 {
  font: 800 min(27px, calc(100cqi / (var(--n) * 0.66))) / 1.02 var(--tr-display);
}
/* Tout le carré mène au dépôt */
.tr-quilt h3 a::after {
  content: '';
  position: absolute;
  z-index: 1;
  inset: 0;
}
.tr-quilt li:has(h3 a:focus-visible) {
  z-index: 1;
  outline: 3px solid var(--tr-thread);
  outline-offset: 3px;
}
.tr-quilt h3 a:focus-visible {
  outline: none;
}
.tr-quilt__foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
  margin-top: auto;
  font-size: 15px;
  font-weight: 500;
}
.tr-quilt__foot a {
  position: relative;
  z-index: 2;
  text-decoration: underline;
  text-underline-offset: 3px;
}
/* Cible assez grande pour un pouce */
.tr-quilt__foot a::after {
  content: '';
  position: absolute;
  inset: -12px -12px -14px;
}
.tr-quilt__foot a:hover {
  text-decoration-thickness: 3px;
}

/* Un rang sur deux commence par le texte */
@media (min-width: 1700px) {
  .tr-quilt li:nth-child(8n + 5) > :first-child,
  .tr-quilt li:nth-child(8n + 6) > :first-child,
  .tr-quilt li:nth-child(8n + 7) > :first-child,
  .tr-quilt li:nth-child(8n + 8) > :first-child {
    order: 1;
  }
}
@media (min-width: 1100px) and (max-width: 1699.9px) {
  .tr-quilt {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .tr-quilt li:nth-child(6n + 4) > :first-child,
  .tr-quilt li:nth-child(6n + 5) > :first-child,
  .tr-quilt li:nth-child(6n + 6) > :first-child {
    order: 1;
  }
}
@media (min-width: 740px) and (max-width: 1099.9px) {
  .tr-quilt {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .tr-quilt li:nth-child(4n + 3) > :first-child,
  .tr-quilt li:nth-child(4n + 4) > :first-child {
    order: 1;
  }
}
@media (max-width: 739.9px) {
  .tr-quilt {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr-quilt li {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  }
  .tr-quilt li:nth-child(even) {
    grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  }
  .tr-quilt li:nth-child(even) > :first-child {
    order: 1;
  }
  .tr-quilt__text {
    padding: 18px 16px 16px;
  }
}

.tr-sew-enter-active,
.tr-sew-leave-active,
.tr-sew-move {
  transition:
    transform 0.55s var(--tr-ease),
    opacity 0.25s;
}
.tr-sew-enter-from,
.tr-sew-leave-to {
  opacity: 0;
}
.tr-sew-leave-active {
  position: absolute !important;
  visibility: hidden;
}

.tr-works li,
.tr-machines li {
  border-top: 2px solid var(--tr-line);
  padding-block: 24px 40px;
}
.tr-works li > div,
.tr-machines li {
  display: grid;
  gap: 10px;
  align-content: start;
}
.tr-works li > :first-child {
  grid-column: 1 / 6;
}
.tr-works li > :last-child {
  grid-column: 7 / 13;
}
.tr-machines {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 var(--tr-gutter);
}
@media (max-width: 860px) {
  .tr-works li > :first-child,
  .tr-works li > :last-child {
    grid-column: 1 / -1;
  }
  .tr-works li {
    row-gap: 14px;
  }
  .tr-machines {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
