<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
// Le socle d'abord : le style de chaque composant vient ensuite le préciser.
import './theme.css'
import PageLink from '../../components/PageLink.vue'
import { still } from '../../core/motion.js'
import { usePages, usePageTitle } from '../../core/pages.js'
import { labOf } from './labs.js'
import { objectOf } from './objects.js'
import { plateHeight } from './plate.js'
import { onPlate } from './print.js'
import { content, t } from './text.js'
import AboutView from './components/AboutView.vue'
import ArticlesView from './components/ArticlesView.vue'
import Colophon from './components/Colophon.vue'
import CommandPalette from './components/CommandPalette.vue'
import HomeView from './components/HomeView.vue'
import Plate from './components/Plate.vue'
import PlaygroundView from './components/PlaygroundView.vue'
import Reader from './components/Reader.vue'
import RunningHead from './components/RunningHead.vue'
import SystemsView from './components/SystemsView.vue'

/*
 * Forme 1, « Monographie » : un livre gravé.
 * Chaque page s'ouvre sur une planche faite de lignes parallèles qu'un relief écarte (burin.js).
 * D'une page à l'autre, le burin repasse de gauche à droite : il grave le nouveau sujet, et la
 * page s'imprime derrière lui.
 */
const root = document.documentElement
watch(onPlate, (metal) => root.classList.toggle('mono-metal', metal), { immediate: true })

/* ---------- Notifications ---------- */
const toast = reactive({ text: '', show: false })
let toastTimer = 0
function say(text) {
  Object.assign(toast, { text, show: true })
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.show = false), 2600)
}
provide('mono', { say })

/* ---------- Pages ---------- */
const head = ref(null)
const sheet = ref(null)
let sliding = null

/** La feuille cache la page que l'on quitte, puis se retire derrière le burin */
function cover() {
  if (still.value) return
  sliding?.cancel()
  sliding = sheet.value?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, fill: 'forwards' })
  return sliding?.finished.catch(() => {})
}
function uncover() {
  if (still.value) return
  sliding?.cancel()
  sliding = sheet.value?.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 1, transform: 'translateX(calc(100% + 160px))' },
    ],
    { duration: 950, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
  )
}
const lab = (page) => page.name === 'lab'
const atHome = (page) => page.name === 'home' || page.name === 'arena'
const { shown, go } = usePages({
  leave() {
    head.value?.close()
    return cover()
  },
  place(page) {
    if (page.name === 'arena') document.getElementById('frontispice')?.scrollIntoView({ block: 'center' })
    else window.scrollTo(0, 0)
  },
  enter: uncover,
  // Une figure du laboratoire en remplace une autre sur place,
  // et le jeu s'ouvre dans la page d'accueil
  quiet: (next, previous, { back, quiet }) => quiet || (back && ((lab(next) && lab(previous)) || (atHome(next) && atHome(previous)))),
})
provide('pages', { go })
/** Ouvre ou referme le jeu sans quitter la page de titre */
const playing = (on) => (shown.value.name === 'arena') !== on && go({ name: on ? 'arena' : 'home' }, { quiet: true })

const article = computed(() => content.value.articles.find(({ slug }) => slug === shown.value.slug))
const page = computed(() => {
  const { name, module } = shown.value
  if (name === 'article') return article.value ? { is: Reader, props: { article: article.value }, key: article.value.slug } : { key: 'missing' }
  if (name === 'articles') return { is: ArticlesView, key: name }
  if (name === 'projects') return { is: SystemsView, key: name }
  if (name === 'lab') return { is: PlaygroundView, props: { module }, key: name }
  if (name === 'about') return { is: AboutView, key: name }
  return { is: HomeView, props: { lines: lines.value, playing: name === 'arena' }, key: 'home' }
})

/* ---------- La planche ---------- */
const lines = ref(0)
const narrow = window.matchMedia('(max-width: 699px)')
const small = ref(narrow.matches)
const resize = (event) => (small.value = event.matches)
const subject = computed(() => {
  const { name, module } = shown.value
  const words = (kind, ...text) => ({ key: `${kind} ${text.join(' ')}`, kind, lines: text })
  const object = (id) => ({ key: `object ${id}`, kind: 'object', name: id })
  if (name === 'article') return article.value ? object(objectOf(article.value)) : words('words', '404')
  if (name === 'articles') return words('words', t('articles.title'))
  if (name === 'projects') return words('words', t('projects.title'))
  if (name === 'lab') return object(labOf(module).object)
  if (name === 'about') return object('union')
  const title = content.value.profile.name
  return small.value ? words('name', ...title.split(' ')) : words('name', title)
})

const label = computed(() => (shown.value.name === 'article' ? (article.value?.title ?? t('reader.missing')) : { home: t('title'), arena: t('front.title') }[shown.value.name] ?? t(`nav.${shown.value.name}`)))
usePageTitle(() => label.value)

/* ---------- Recherche ---------- */
const finding = ref(false)
let before = null
function find(open = true) {
  if (open && !finding.value) before = document.activeElement
  finding.value = open
  if (!open) nextTick(() => before?.focus?.({ preventScroll: true }))
}
function onKey(event) {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
  event.preventDefault()
  find(!finding.value)
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  narrow.addEventListener('change', resize)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  narrow.removeEventListener('change', resize)
  clearTimeout(toastTimer)
  root.classList.remove('mono-metal')
})
</script>

<template>
  <div class="theme-monographie">
    <a class="mono-skip mono-btn" href="#mono-main" @click.prevent="$refs.main.focus()">{{ t('skip') }}</a>
    <RunningHead ref="head" :page="shown" @search="find()" />

    <div class="mono-press">
      <Plate :subject="subject" @lines="lines = $event" />
      <main id="mono-main" ref="main" class="mono-page" tabindex="-1" :style="{ paddingTop: plateHeight(subject) }">
        <component :is="page.is" v-if="page.is" :key="page.key" v-bind="page.props" @play="playing(true)" @close="playing(false)" />
        <section v-else class="mono-wrap mono-lost">
          <h1 class="mono-h1">{{ t('reader.missing') }}</h1>
          <p class="mono-lead">{{ t('reader.missingText') }}</p>
          <PageLink class="mono-btn" :to="{ name: 'articles' }">{{ t('reader.back') }}</PageLink>
        </section>
      </main>
    </div>
    <Colophon />

    <div ref="sheet" class="mono-sheet" aria-hidden="true" />
    <CommandPalette v-if="finding" :go="go" @close="find(false)" />
    <p class="mono-toast" :class="{ 'is-on': toast.show }" role="status">{{ toast.text }}</p>
  </div>
</template>

<style>
.mono-skip {
  position: fixed;
  z-index: 40;
  top: 8px;
  left: 8px;
  background-color: var(--mono-paper);
  transform: translateY(-200%);
}
.mono-skip:focus {
  transform: none;
}
.mono-press {
  position: relative;
}
.mono-lost {
  display: grid;
  justify-items: start;
  gap: 22px;
  padding-top: 24px;
}
.mono-sheet {
  position: fixed;
  z-index: 2;
  inset: 0 0 0 -160px;
  background: linear-gradient(90deg, transparent, var(--mono-paper) 160px);
  opacity: 0;
  pointer-events: none;
}
.mono-toast {
  position: fixed;
  z-index: 30;
  bottom: 24px;
  left: 50%;
  padding: 12px 20px;
  background: var(--mono-ink);
  color: var(--mono-paper);
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, 160%);
  transition:
    transform 0.4s var(--mono-ease),
    opacity 0.2s;
}
.mono-toast.is-on {
  opacity: 1;
  transform: translate(-50%, 0);
}
</style>
