<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
// Le socle d'abord : le style de chaque composant vient ensuite le préciser.
import './theme.css'
import controlTall from './img/control-tall.webp'
import controlWide from './img/control-wide.webp'
import village from './img/village.webp'
import { inkVars } from './inks.js'
import { still } from './motion.js'
import { content, lang, t } from './text.js'
import Career from './components/Career.vue'
import Flock from './components/Flock.vue'
import Go from './components/Go.vue'
import Hero from './components/Hero.vue'
import Lab from './components/Lab.vue'
import Nav from './components/Nav.vue'
import Notebook from './components/Notebook.vue'
import Picture from './components/Picture.vue'
import Projects from './components/Projects.vue'
import Reader from './components/Reader.vue'
import Research from './components/Research.vue'
import Television from './components/Television.vue'
import Veil from './components/Veil.vue'

/*
 * Forme 8, « Trame ».
 * Le texte des articles devient une bande de fils, les fils deviennent des pastilles,
 * les pastilles deviennent des chiffres, des images, des machines ou un écran.
 *
 * L'accueil est une seule longue page : #/recherche, #/labo, #/projets et #/parcours
 * mènent à leur section, derrière un voile. #/recherche/<article> ouvre la lecture.
 */
const route = useRoute()
const router = useRouter()
const root = document.documentElement

/* ---------- Ce que partagent les composants ---------- */
const toast = reactive({ text: '', show: false })
let toastTimer = 0
function say(text) {
  Object.assign(toast, { text, show: true })
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.show = false), 2600)
}
/** Relais entre la bande, l'envol et les chiffres ; rien de réactif, tout se lit image par image */
const stage = { band: null, digits: null, away: () => false, landed: () => true }
/** Domaine choisi dans la section Recherche */
const filter = ref('')

/* ---------- Adresse affichée : elle ne change qu'une fois le voile fermé ---------- */
const snapshot = () => ({ name: String(route.name ?? 'home'), slug: String(route.params.slug ?? ''), module: String(route.params.module ?? ''), hash: route.hash })
const shown = shallowRef(snapshot())
const reading = computed(() => shown.value.name === 'article')
const article = computed(() => (reading.value ? (content.value.articles.find((a) => a.slug === shown.value.slug) ?? null) : null))

const ANCHORS = { articles: 'recherche', lab: 'labo', arena: 'labo', projects: 'projets', about: 'parcours' }
const anchorOf = (s) => (s.name === 'home' ? s.hash.slice(1) : ANCHORS[s.name])
const LABELS = { articles: 'nav.research', lab: 'nav.lab', arena: 'nav.lab', projects: 'nav.projects', about: 'nav.career' }
const labelOf = (s) => (s.name === 'article' ? '' : s.hash === '#formes' ? t('nav.forms') : t(LABELS[s.name] ?? 'nav.home'))

const veil = ref(null)
const nav = ref(null)
const reader = ref(null)
let wanted = null
let turn = 0

function place(target, { at = null, y = null } = {}) {
  if (y !== null) return window.scrollTo(0, y)
  if (target.name === 'article') return at ? reader.value?.seek(at) : window.scrollTo(0, 0)
  const el = document.getElementById(anchorOf(target))
  window.scrollTo(0, el ? el.getBoundingClientRect().top + window.scrollY : 0)
}

async function travel(options = {}) {
  const ticket = ++turn
  const next = snapshot()
  await veil.value?.cover(labelOf(next))
  if (ticket !== turn) return
  shown.value = next
  await nextTick()
  place(next, options)
  nav.value?.refresh()
  await veil.value?.reveal()
}

/** Va quelque part ; recliquer sur l'adresse courante y ramène */
function go(to, options = {}) {
  nav.value?.close()
  const target = router.resolve(to)
  if (target.fullPath === route.fullPath) return travel(options)
  wanted = options
  return router.push(to)
}
provide('trame', { go, say, stage, filter })

/* ---------- Précédent / Suivant : chaque page garde son défilement ---------- */
const spots = new Map()
const position = () => window.history.state?.position ?? 0
let current = position()
let left = current
const stopBefore = router.beforeEach(() => {
  left = current
  spots.set(left, window.scrollY)
})
const stopAfter = router.afterEach(() => (current = position()))

watch(
  () => route.fullPath,
  () => {
    // Sans passer par go() et à une autre place dans l'historique : c'est Précédent ou Suivant.
    const back = !wanted && position() !== left
    const options = wanted ?? {}
    wanted = null
    const next = snapshot()
    const same = shown.value
    // Un onglet du labo change de module sur place, sans voile ni saut.
    const lab = (s) => s.name === 'lab' || s.name === 'arena'
    if (lab(next) && (options.quiet || (back && lab(same)))) return (shown.value = next)
    if (next.name === same.name && next.slug === same.slug && next.module === same.module && next.hash === same.hash) return
    travel(back && spots.has(position()) ? { y: spots.get(position()) } : options)
  },
)

/* ---------- Ouverture : l'heure de Dakar, une fois par visite, sur l'accueil seulement ---------- */
const INTRO = 'trame:ouverture'
function firstVisit() {
  if (still.value || shown.value.name !== 'home' || shown.value.hash || window.scrollY > 0) return false
  try {
    if (window.sessionStorage.getItem(INTRO)) return false
    window.sessionStorage.setItem(INTRO, '1')
    return true
  } catch {
    return false
  }
}
const intro = ref(firstVisit())

/* ---------- Onglet et langue du document ---------- */
watch(
  [lang, shown],
  () => {
    root.lang = lang.value
    const page = article.value?.title ?? (shown.value.name === 'home' ? t('title') : labelOf(shown.value))
    document.title = `${page} — ${content.value.profile.name}`
  },
  { immediate: true },
)

onMounted(async () => {
  window.history.scrollRestoration = 'manual'
  await nextTick()
  if (shown.value.name === 'home' && !shown.value.hash) return
  place(shown.value)
  // Les polices changent la hauteur des sections : on se recale si le visiteur n'a pas bougé.
  const y = window.scrollY
  await document.fonts?.ready
  if (Math.abs(window.scrollY - y) < 4) place(shown.value)
})
onBeforeUnmount(() => {
  turn++
  clearTimeout(toastTimer)
  stopBefore()
  stopAfter()
  window.history.scrollRestoration = 'auto'
  root.classList.remove('tr-locked')
  root.lang = 'fr'
})
</script>

<template>
  <div class="theme-trame" :style="inkVars">
    <a class="tr-skip tr-btn" href="#tr-main" @click.prevent="$refs.main.focus()">{{ t('skip') }}</a>
    <Nav ref="nav" :reading="reading" />

    <main id="tr-main" ref="main" tabindex="-1">
      <template v-if="!reading">
        <Hero />
        <Notebook />
        <Picture
          :wide="controlWide"
          :tall="controlTall"
          :alt="t('picture.controlAlt')"
          :caption="t('picture.control')"
          :hint="t('picture.hint')"
          :mark="[0.57075, 0.59868, 9]"
          :mark-tall="[0.39, 0.74819, 9]"
          beacon
        />
        <Research />
        <Lab :module="shown.module" />
        <Projects />
        <Picture :wide="village" :alt="t('picture.villageAlt')" :caption="t('picture.village')" :mark="[0.9254, 0.391, 40]" :focus-x="0.86" />
        <Career />
      </template>
      <Reader v-else-if="article" :key="article.slug" ref="reader" :article="article" />
      <section v-else class="tr-lost tr-cross" data-tone="paper" data-nav="research">
        <div class="tr-wrap">
          <h1 class="tr-big">{{ t('reader.missing') }}</h1>
          <Go class="tr-btn" :to="{ name: 'articles' }">{{ t('reader.back') }}</Go>
        </div>
      </section>
    </main>
    <Television />

    <Flock v-if="!reading" :intro="intro" @done="intro = false" />
    <Veil ref="veil" />
    <p class="tr-toast tr-label" :class="{ 'is-on': toast.show }" role="status" :aria-label="t('toast')">{{ toast.text }}</p>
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
.tr-lost {
  display: grid;
  align-items: center;
  min-height: 80svh;
  padding-block: calc(var(--tr-bar) + 40px) 60px;
}
.tr-lost .tr-btn {
  margin-top: 32px;
}
.tr-toast {
  position: fixed;
  z-index: 85;
  bottom: 24px;
  left: 50%;
  padding: 12px 16px;
  background: var(--tr-signal);
  color: var(--tr-night);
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
