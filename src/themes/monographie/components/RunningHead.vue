<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PageLink from '../../../components/PageLink.vue'
import { onPlate, turnOver } from '../print.js'
import { content, lang, setLang, t } from '../text.js'

/** Titre courant : il suit la lecture, comme en haut des pages d'un livre */
const props = defineProps({ page: { type: Object, required: true } })
defineEmits(['search'])

const LINKS = [
  { name: 'articles', also: ['article'] },
  { name: 'projects', also: [] },
  { name: 'lab', also: [] },
  { name: 'about', also: [] },
]
const links = computed(() => LINKS.map((link) => ({ ...link, on: link.name === props.page.name || link.also.includes(props.page.name) })))

const open = ref(false)
const menu = ref(null)
const opener = ref(null)
function close(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) opener.value?.focus()
}
watch(open, async (value) => {
  document.documentElement.classList.toggle('mono-locked', value)
  if (!value) return
  await nextTick()
  menu.value?.querySelector('a')?.focus()
})
const onKey = (event) => event.key === 'Escape' && close(true)
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.classList.remove('mono-locked')
})
defineExpose({ close })
</script>

<template>
  <header class="mono-head">
    <div class="mono-wrap mono-head__row">
      <PageLink class="mono-head__name" :to="{ name: 'home' }" :aria-current="page.name === 'home' ? 'page' : undefined">{{ content.profile.name }}</PageLink>

      <nav class="mono-head__nav" :aria-label="t('nav.label')">
        <PageLink v-for="link in links" :key="link.name" :to="{ name: link.name }" :aria-current="link.on ? 'page' : undefined">{{ t(`nav.${link.name}`) }}</PageLink>
      </nav>

      <div class="mono-head__tools">
        <button type="button" class="mono-head__find" :aria-label="t('tools.search')" @click="$emit('search')">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.4" cy="8.4" r="5.6" /><path d="m12.6 12.6 5 5" /></svg>
          <span>{{ t('tools.search') }}</span>
        </button>
        <button type="button" class="mono-head__lang" :lang="lang === 'fr' ? 'en' : 'fr'" :aria-label="t('tools.lang')" @click="setLang(lang === 'fr' ? 'en' : 'fr')">{{ lang === 'fr' ? 'EN' : 'FR' }}</button>
        <button type="button" class="mono-head__side" :aria-label="t(onPlate ? 'tools.paper' : 'tools.metal')" :title="t(onPlate ? 'tools.paper' : 'tools.metal')" @click="turnOver">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9.2" />
            <path v-for="i in 7" :key="i" :d="`M${12 - Math.sqrt(84.6 - (i * 2.3 - 9.2) ** 2)} ${i * 2.3 + 2.8}H12`" />
          </svg>
        </button>
        <button ref="opener" type="button" class="mono-head__menu" :aria-expanded="open" aria-controls="mono-menu" @click="open = !open">{{ t(open ? 'nav.close' : 'nav.menu') }}</button>
      </div>
    </div>

    <div v-if="open" id="mono-menu" ref="menu" class="mono-menu">
      <nav class="mono-wrap" :aria-label="t('nav.label')" @click="close()">
        <PageLink :to="{ name: 'home' }">{{ t('nav.home') }}</PageLink>
        <PageLink v-for="link in links" :key="link.name" :to="{ name: link.name }" :aria-current="link.on ? 'page' : undefined">{{ t(`nav.${link.name}`) }}</PageLink>
      </nav>
    </div>
  </header>
</template>

<style>
.mono-head {
  position: sticky;
  z-index: 20;
  top: 0;
  background: var(--mono-paper);
  border-bottom: 3px double var(--mono-hair);
  transition: background-color 0.6s;
}
.mono-head__row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 24px;
  height: var(--mono-bar);
}
.mono-head__name {
  justify-self: start;
  padding-block: 10px;
  font: 800 1.3125rem/1 var(--mono-title);
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.mono-head__nav {
  display: flex;
  gap: clamp(18px, 2.6vw, 40px);
}
.mono-head__nav a {
  position: relative;
  padding: 10px 0;
  font-style: italic;
  font-size: 1.1875rem;
  line-height: 1.3;
}
.mono-head__nav a::after {
  content: '';
  position: absolute;
  right: -12px;
  bottom: 5px;
  left: -12px;
  height: 6px;
  background: var(--mono-red);
  mask: var(--mono-swell) 0 0 / 100% 100% no-repeat;
  opacity: 0;
  transform: scaleX(0.3);
  transition:
    transform 0.35s var(--mono-ease),
    opacity 0.2s;
}
.mono-head__nav a:hover::after,
.mono-head__nav a[aria-current]::after {
  opacity: 1;
  transform: none;
}
.mono-head__tools {
  display: flex;
  justify-self: end;
  align-items: center;
  gap: 4px;
}
.mono-head__tools button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 40px;
  height: 40px;
  padding: 0 8px;
  font-size: 1.0625rem;
  line-height: 1;
  transition: color 0.2s;
}
.mono-head__tools button:hover {
  color: var(--mono-red);
}
.mono-head__tools svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
}
.mono-head__side svg {
  width: 24px;
  height: 24px;
  stroke-width: 1.2;
}
.mono-head__menu {
  display: none !important;
}
.mono-locked {
  overflow: hidden;
}
.mono-menu {
  position: fixed;
  inset: calc(var(--mono-bar) + 3px) 0 0;
  overflow-y: auto;
  background: var(--mono-paper);
}
.mono-menu nav {
  display: grid;
  padding-block: 20px 48px;
}
.mono-menu a {
  padding: 16px 0 18px;
  border-bottom: 1px solid var(--mono-hair);
  font: 500 clamp(2.1rem, 10vw, 3rem)/1.1 var(--mono-title);
}
.mono-menu a[aria-current] {
  color: var(--mono-red);
}

@media (max-width: 1020px) {
  .mono-head__find span {
    display: none;
  }
}
@media (max-width: 860px) {
  .mono-head__row {
    grid-template-columns: 1fr auto;
    gap: 8px;
  }
  .mono-head__nav {
    display: none;
  }
  .mono-head__menu {
    display: inline-flex !important;
    font-style: italic;
  }
}
@media (max-width: 380px) {
  .mono-head__name {
    font-size: 1.125rem;
  }
  .mono-head__tools {
    gap: 0;
  }
}
</style>
