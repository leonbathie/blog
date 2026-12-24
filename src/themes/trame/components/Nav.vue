<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { useUtcClock } from '../../../core/useClock.js'
import { INKS, ink, setInk } from '../inks.js'
import { onScroll } from '../motion.js'
import { sound, tick, toggleSound } from '../sound.js'
import { content, lang, setLang, t } from '../text.js'
import Go from './Go.vue'

/** Barre du haut : elle prend le ton de la section qui passe dessous */
const props = defineProps({ reading: Boolean })
const { archive } = useThemes()
const time = useUtcClock('')

const LINKS = [
  { key: 'research', to: { name: 'articles' } },
  { key: 'lab', to: { name: 'lab' } },
  { key: 'projects', to: { name: 'projects' } },
  { key: 'career', to: { name: 'about' } },
]
const links = computed(() => (archive ? [...LINKS, { key: 'forms', to: { name: 'home', hash: '#formes' } }] : LINKS))

const tone = ref('paper')
const here = ref('')
const refresh = onScroll(() => {
  let current = 'paper'
  let section = ''
  for (const el of document.querySelectorAll('.theme-trame [data-nav]')) {
    const { top } = el.getBoundingClientRect()
    if (top <= 40) current = el.dataset.tone
    if (top <= window.innerHeight * 0.45) section = el.dataset.nav
  }
  tone.value = current
  here.value = props.reading ? 'research' : section
})
watch(() => props.reading, () => nextTick(refresh))

/* ---------- Menu plein écran ---------- */
const open = ref(false)
const button = ref(null)
const panel = ref(null)
watch(open, async (value) => {
  document.documentElement.classList.toggle('tr-locked', value)
  await nextTick()
  if (value) panel.value?.querySelector('a')?.focus()
})
function close(back = false) {
  open.value = false
  if (back) button.value?.focus()
}
function trap(event) {
  if (event.key === 'Escape') return close(true)
  if (event.key !== 'Tab') return
  const items = [button.value, ...panel.value.querySelectorAll('a, button')]
  const at = items.indexOf(document.activeElement)
  const next = event.shiftKey ? at - 1 : at + 1
  if (next < 0 || next >= items.length) {
    event.preventDefault()
    items[next < 0 ? items.length - 1 : 0].focus()
  }
}
function pickLang(id) {
  setLang(id)
  tick()
}
defineExpose({ close, refresh })
</script>

<template>
  <header class="tr-nav" :data-tone="open ? 'night' : tone" @keydown="open && trap($event)">
    <div class="tr-nav__in">
      <Go :to="{ name: 'home' }" class="tr-brand">{{ content.profile.name }}<i aria-hidden="true" /></Go>
      <span class="tr-nav__clock tr-label tr-num">Dakar {{ time }}</span>

      <nav class="tr-nav__links" :aria-label="t('nav.label')">
        <Go v-for="l in links" :key="l.key" :to="l.to" :aria-current="here === l.key || undefined" @mouseenter="tick()">
          {{ t(`nav.${l.key}`) }}
        </Go>
      </nav>

      <div class="tr-nav__tools">
        <div class="tr-inks" role="group" :aria-label="t('nav.ink')">
          <button
            v-for="i in INKS"
            :key="i.id"
            type="button"
            :aria-label="t('nav.inkOf', { x: i[lang] })"
            :title="t('nav.inkOf', { x: i[lang] })"
            :aria-pressed="ink.id === i.id"
            :style="{ '--ink': i.key, '--sig': i.signal }"
            @click="setInk(i.id)"
          />
        </div>
        <button type="button" class="tr-sound" :aria-pressed="sound" :title="t('nav.sound')" @click="toggleSound">
          <span class="tr-hide">{{ t('nav.sound') }}</span>
          <i v-for="n in 4" :key="n" aria-hidden="true" />
        </button>
        <div class="tr-langs tr-label" role="group" :aria-label="t('nav.lang')">
          <button v-for="id in ['fr', 'en']" :key="id" type="button" :lang="id" :aria-pressed="lang === id" @click="pickLang(id)">
            {{ id.toUpperCase() }}
          </button>
        </div>
        <button ref="button" type="button" class="tr-burger tr-label" :aria-expanded="open" aria-controls="tr-menu" @click="open = !open">
          {{ t(open ? 'nav.close' : 'nav.menu') }}
        </button>
      </div>
    </div>

    <div v-if="open" id="tr-menu" ref="panel" class="tr-menu" data-tone="night">
      <nav :aria-label="t('nav.label')">
        <Go v-for="(l, n) in links" :key="l.key" :to="l.to" :style="{ '--n': n }">{{ t(`nav.${l.key}`) }}</Go>
      </nav>
      <div class="tr-menu__foot tr-label">
        <button v-for="i in INKS" :key="i.id" type="button" :aria-pressed="ink.id === i.id" @click="setInk(i.id)">
          <i :style="{ background: i.key }" aria-hidden="true" />{{ i[lang] }}
        </button>
      </div>
    </div>
  </header>
</template>

<style>
.tr-nav {
  position: fixed;
  z-index: 60;
  inset: 0 0 auto;
  transition:
    background-color 0.3s,
    color 0.3s;
}
.tr-nav__in {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: var(--tr-max);
  height: var(--tr-bar);
  margin-inline: auto;
  padding-inline: var(--tr-side);
}
.tr-brand {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  padding-block: 10px;
  font: 900 19px/1 var(--tr-display);
  font-stretch: 86%;
  text-transform: uppercase;
  white-space: nowrap;
}
.tr-brand i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--tr-accent);
  transition: transform 0.35s var(--tr-ease);
}
.tr-brand:hover i {
  transform: translateY(-9px) scale(1.5);
}
.tr-nav__clock {
  color: var(--tr-soft);
}
.tr-nav__links {
  display: flex;
  gap: 4px;
  margin-left: auto;
}
.tr-nav__links a {
  position: relative;
  padding: 12px;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
}
.tr-nav__links a::after {
  content: '';
  position: absolute;
  inset: auto 12px 8px;
  height: 2px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: 0 50%;
  transition: transform 0.3s var(--tr-ease);
}
.tr-nav__links a:hover::after,
.tr-nav__links a[aria-current]::after {
  transform: none;
}
.tr-nav__tools {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tr-inks {
  display: flex;
}
.tr-inks button {
  display: grid;
  place-items: center;
  width: 30px;
  height: 44px;
}
.tr-inks button::before {
  content: '';
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(90deg, var(--ink) 50%, var(--sig) 50%);
  box-shadow:
    0 0 0 2px var(--tr-bg),
    0 0 0 3px transparent;
  transition:
    transform 0.3s var(--tr-ease),
    box-shadow 0.2s;
}
.tr-inks button:hover::before {
  transform: rotate(180deg);
}
.tr-inks button[aria-pressed='true']::before {
  box-shadow:
    0 0 0 2px var(--tr-bg),
    0 0 0 4px var(--tr-fg);
}
/* Égaliseur : quatre barres au repos, qui dansent quand le son est allumé */
.tr-sound {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 44px;
  height: 44px;
}
.tr-sound i {
  width: 3px;
  height: 18px;
  background: currentColor;
  transform: scaleY(0.18);
  transition: transform 0.2s;
}
.tr-sound:hover i {
  transform: scaleY(0.45);
}
.tr-sound[aria-pressed='true'] i {
  animation: tr-eq 0.9s ease-in-out infinite alternate;
}
.tr-sound i:nth-of-type(2) {
  animation-duration: 0.62s !important;
}
.tr-sound i:nth-of-type(3) {
  animation-duration: 0.74s !important;
}
.tr-sound i:nth-of-type(4) {
  animation-duration: 1.1s !important;
}
@keyframes tr-eq {
  from {
    transform: scaleY(0.25);
  }
  to {
    transform: scaleY(1);
  }
}
.tr-langs {
  display: flex;
  border: 1px solid var(--tr-line);
}
.tr-langs button {
  min-width: 38px;
  height: 36px;
}
.tr-langs button[aria-pressed='true'] {
  background: var(--tr-fg);
  color: var(--tr-bg);
}
.tr-burger {
  display: none;
  min-width: 72px;
  height: 44px;
  background: var(--tr-fg);
  color: var(--tr-bg);
}

.tr-menu {
  position: fixed;
  inset: var(--tr-bar) 0 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 32px;
  overflow-y: auto;
  padding: 24px var(--tr-side) 28px;
}
.tr-menu nav {
  display: grid;
}
.tr-menu nav a {
  padding-block: 0.06em;
  font: 900 min(17vw, 13.5svh) / 0.94 var(--tr-display);
  font-stretch: 60%;
  text-transform: uppercase;
  white-space: nowrap;
  animation: tr-rise 0.5s var(--tr-ease) both;
  animation-delay: calc(var(--n) * 45ms);
  transition:
    font-stretch 0.35s var(--tr-ease),
    color 0.2s;
}
.tr-menu nav a:hover,
.tr-menu nav a:focus-visible {
  color: var(--tr-key-night);
  font-stretch: 84%;
}
@keyframes tr-rise {
  from {
    opacity: 0;
    transform: translateY(40%);
  }
}
.tr-menu__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tr-menu__foot button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--tr-line);
}
.tr-menu__foot button[aria-pressed='true'] {
  border-color: var(--tr-fg);
}
.tr-menu__foot i {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

@media (max-width: 1180px) {
  .tr-nav__links,
  .tr-inks {
    display: none;
  }
  .tr-nav__tools {
    margin-left: auto;
  }
  .tr-burger {
    display: block;
  }
}
@media (max-width: 620px) {
  .tr-nav__clock {
    display: none;
  }
  .tr-nav__in {
    gap: 12px;
  }
  .tr-nav__tools {
    gap: 6px;
  }
}
</style>
