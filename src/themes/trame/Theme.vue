<script setup>
import { computed, onBeforeUnmount, onMounted, provide, reactive, ref } from 'vue'
// Le socle d'abord : le style de chaque composant vient ensuite le préciser.
import './theme.css'
import { dyeVars } from './dyes.js'
import village from './img/village.webp'
import { warm } from './swatch.js'
import { warmUp } from './canvas.js'
import { usePages, usePageTitle } from '../../core/pages.js'
import { content, t } from './text.js'
import Career from './components/Career.vue'
import Forms from './components/Forms.vue'
import Go from './components/Go.vue'
import Hero from './components/Hero.vue'
import Intro from './components/Intro.vue'
import Lab from './components/Lab.vue'
import Nav from './components/Nav.vue'
import Projects from './components/Projects.vue'
import Reader from './components/Reader.vue'
import Research from './components/Research.vue'
import Tapestry from './components/Tapestry.vue'
import Veil from './components/Veil.vue'

/*
 * Forme 8, « Trame ».
 * « Texte » et « tissu » sont le même mot latin. Ici le blog est une étoffe : une bande par
 * article, comme sur les métiers d'Afrique de l'Ouest, et une lettre à chaque croisement de fils.
 * Plus on descend dans la page, plus elle a été trempée dans la teinture.
 *
 * L'accueil est une seule longue page : #/recherche, #/labo, #/projets et #/parcours
 * mènent à leur section, derrière un voile. #/recherche/<article> ouvre la lecture.
 */

/* ---------- Ce que partagent les composants ---------- */
const toast = reactive({ text: '', show: false })
let toastTimer = 0
function say(text) {
  Object.assign(toast, { text, show: true })
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.show = false), 2600)
}
/** Domaine choisi dans la section Recherche */
const filter = ref('')

/* ---------- Adresses ---------- */
const ANCHORS = { articles: 'recherche', lab: 'labo', arena: 'labo', projects: 'projets', about: 'parcours' }
const anchorOf = (s) => (s.name === 'home' ? s.hash.slice(1) : ANCHORS[s.name])
const LABELS = { articles: 'nav.research', lab: 'nav.lab', arena: 'nav.lab', projects: 'nav.projects', about: 'nav.career' }
const labelOf = (s) => (s.name === 'article' ? '' : s.hash === '#formes' ? t('nav.forms') : t(LABELS[s.name] ?? 'nav.home'))

/* ---------- Montage : l'accueil d'abord, puis une section par image, pour ne pas faire attendre ---------- */
const LAST = 6
const stage = ref(LAST)
let growing = 0
function grow() {
  if (stage.value >= LAST) return
  growing = requestAnimationFrame(() =>
    setTimeout(() => {
      stage.value++
      grow()
    }),
  )
}

/* ---------- Pages : l'adresse affichée ne change qu'une fois le voile fermé ---------- */
const veil = ref(null)
const nav = ref(null)
const reader = ref(null)
const lab = (page) => page.name === 'lab' || page.name === 'arena'
const { shown, go: travel } = usePages({
  leave: (next) => veil.value?.cover(labelOf(next)),
  swap: () => (stage.value = LAST),
  place(page, { at }) {
    if (page.name === 'article') return at ? reader.value?.seek(at) : window.scrollTo(0, 0)
    const el = document.getElementById(anchorOf(page))
    window.scrollTo(0, el ? el.getBoundingClientRect().top + window.scrollY : 0)
  },
  enter() {
    nav.value?.refresh()
    return veil.value?.reveal()
  },
  // Un onglet du labo change de module sur place, sans voile ni saut
  quiet: (next, previous, { back, quiet }) => lab(next) && (quiet || (back && lab(previous))),
})
if (shown.value.name === 'home' && !shown.value.hash) stage.value = 0
function go(to, options) {
  nav.value?.close()
  return travel(to, options)
}
provide('pages', { go })
provide('trame', { go, say, filter })

const reading = computed(() => shown.value.name === 'article')
const article = computed(() => (reading.value ? (content.value.articles.find((a) => a.slug === shown.value.slug) ?? null) : null))
usePageTitle(() => article.value?.title ?? (shown.value.name === 'home' ? t('title') : labelOf(shown.value)))

let later = 0
onMounted(() => {
  grow()
  // Une fois l'étoffe de l'accueil tissée
  later = setTimeout(() => {
    warm()
    warmUp()
  }, 2800)
})
onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  clearTimeout(later)
  cancelAnimationFrame(growing)
  document.documentElement.classList.remove('tr-locked')
})
</script>

<template>
  <div class="theme-trame" :style="dyeVars">
    <a class="tr-skip tr-btn" href="#tr-main" @click.prevent="$refs.main.focus()">{{ t('skip') }}</a>
    <Nav ref="nav" :reading="reading" />

    <main id="tr-main" ref="main" tabindex="-1">
      <template v-if="!reading">
        <Hero />
        <Intro v-if="stage > 0" />
        <Research v-if="stage > 1" />
        <Lab v-if="stage > 2" :module="shown.module" />
        <Projects v-if="stage > 3" />
        <Tapestry v-if="stage > 4" class="tr-village" :src="village" :alt="t('village.alt')" :caption="t('village.caption')" :mark="[0.9254, 0.391, 0.042]" :focus="[1, 0.5]" />
        <Career v-if="stage > 4" />
      </template>
      <Reader v-else-if="article" :key="article.slug" ref="reader" :article="article" />
      <section v-else class="tr-lost" data-bath="0" data-nav="research">
        <div class="tr-wrap">
          <h1 class="tr-h1">{{ t('reader.missing') }}</h1>
          <Go class="tr-btn" :to="{ name: 'articles' }">{{ t('reader.back') }}</Go>
        </div>
      </section>
    </main>
    <Forms v-if="stage > 5" />

    <Veil ref="veil" />
    <p class="tr-toast" :class="{ 'is-on': toast.show }" role="status" :aria-label="t('toast')">{{ toast.text }}</p>
  </div>
</template>

<style>
.tr-skip {
  position: fixed;
  z-index: 100;
  top: 8px;
  left: 8px;
  transform: translateY(-200%);
}
.tr-skip:focus {
  transform: none;
}
/* D'un bord à l'autre de l'écran, entre deux bains */
.tr-village canvas {
  height: clamp(300px, 40vw, 680px);
}
.theme-trame .tr-village figcaption {
  position: absolute;
  top: 24px;
  left: max(var(--tr-side), calc((100% - var(--tr-max)) / 2 + var(--tr-side)));
  margin: 0;
  padding: 6px 11px;
  background: var(--tr-cotton);
  color: var(--tr-dark);
}
.tr-lost {
  display: grid;
  align-items: center;
  min-height: 80svh;
  padding-block: calc(var(--tr-bar) + 40px) 60px;
}
.tr-lost .tr-btn {
  margin-top: 40px;
}
.tr-toast {
  position: fixed;
  z-index: 85;
  bottom: 24px;
  left: 50%;
  padding: 13px 18px;
  background: var(--tr-gold);
  color: var(--tr-dark);
  font-weight: 500;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 160%);
  transition:
    transform 0.4s var(--tr-ease),
    opacity 0.2s;
}
.tr-toast.is-on {
  opacity: 1;
  transform: translate(-50%, 0);
}
</style>
