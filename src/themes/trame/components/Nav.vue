<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { DYES, dye, setDye } from '../dyes.js'
import { clamp, onScroll } from '../motion.js'
import { sound, tick, toggleSound } from '../sound.js'
import { content, lang, setLang, t } from '../text.js'
import Go from './Go.vue'

/**
 * Barre du haut, d'où pend le tissu. Elle prend la teinte du bain qui passe dessous,
 * et une piqûre avance sur son bord à mesure qu'on descend dans la page.
 */
const props = defineProps({ reading: Boolean })
const { archive } = useThemes()

const LINKS = [
  { key: 'research', to: { name: 'articles' } },
  { key: 'lab', to: { name: 'lab' } },
  { key: 'projects', to: { name: 'projects' } },
  { key: 'career', to: { name: 'about' } },
]
const links = computed(() => (archive ? [...LINKS, { key: 'forms', to: { name: 'home', hash: '#formes' } }] : LINKS))

const bath = ref('0')
const here = ref('')
const way = ref(0)
const refresh = onScroll((y) => {
  let current = '0'
  let section = ''
  for (const el of document.querySelectorAll('.theme-trame [data-nav]')) {
    const { top } = el.getBoundingClientRect()
    if (top <= 40) current = el.dataset.bath
    if (top <= window.innerHeight * 0.45) section = el.dataset.nav
  }
  bath.value = current
  here.value = props.reading ? 'research' : section
  way.value = clamp(y / Math.max(1, document.documentElement.scrollHeight - window.innerHeight))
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
const checks = (d) => ({ '--a': d.mid, '--b': d.light, '--c': d.gold })
defineExpose({ close, refresh })
</script>

<template>
  <header class="tr-nav" :data-bath="open ? '5' : bath" :style="{ '--way': way }" @keydown="open && trap($event)">
    <div class="tr-nav__in">
      <Go :to="{ name: 'home' }" class="tr-brand">{{ content.profile.name }}</Go>

      <nav class="tr-nav__links" :aria-label="t('nav.label')">
        <Go v-for="l in links" :key="l.key" :to="l.to" :aria-current="here === l.key || undefined" @mouseenter="tick()">
          {{ t(`nav.${l.key}`) }}
        </Go>
      </nav>

      <div class="tr-nav__tools">
        <div class="tr-dyes" role="group" :aria-label="t('nav.dye')">
          <button
            v-for="d in DYES"
            :key="d.id"
            type="button"
            :aria-label="t('nav.dyeOf', { x: d[lang] })"
            :title="t('nav.dyeOf', { x: d[lang] })"
            :aria-pressed="dye.id === d.id"
            :style="checks(d)"
            @click="setDye(d.id)"
          />
        </div>
        <button type="button" class="tr-sound" :aria-pressed="sound" :title="t('nav.sound')" @click="toggleSound">
          <span class="tr-hide">{{ t('nav.sound') }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path v-for="n in 4" :key="n" d="M0 2q4.4 10 0 20" :style="{ '--n': n }" />
          </svg>
        </button>
        <div class="tr-langs" role="group" :aria-label="t('nav.lang')">
          <button v-for="id in ['fr', 'en']" :key="id" type="button" :lang="id" :aria-pressed="lang === id" @click="pickLang(id)">
            {{ id.toUpperCase() }}
          </button>
        </div>
        <button ref="button" type="button" class="tr-burger" :aria-expanded="open" aria-controls="tr-menu" @click="open = !open">
          {{ t(open ? 'nav.close' : 'nav.menu') }}
        </button>
      </div>
    </div>

    <div v-if="open" id="tr-menu" ref="panel" class="tr-menu" data-bath="5">
      <nav :aria-label="t('nav.label')">
        <Go v-for="(l, n) in links" :key="l.key" :to="l.to" :style="{ '--n': n }">{{ t(`nav.${l.key}`) }}</Go>
      </nav>
      <div class="tr-menu__foot">
        <button v-for="d in DYES" :key="d.id" type="button" :aria-pressed="dye.id === d.id" @click="setDye(d.id)">
          <i :style="checks(d)" aria-hidden="true" />{{ d[lang] }}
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
    background-color 0.35s,
    color 0.35s;
}
.tr-nav::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 3px;
  background: repeating-linear-gradient(90deg, var(--tr-thread) 0 16px, transparent 16px 23px);
  clip-path: inset(0 calc(100% - var(--way) * 100%) 0 0);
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
  padding-block: 10px;
  font: 800 23px/1 var(--tr-display);
  white-space: nowrap;
}
.tr-nav__links {
  display: flex;
  gap: 2px;
  margin-left: auto;
}
.tr-nav__links a {
  padding: 12px 13px;
  background: repeating-linear-gradient(90deg, var(--tr-thread) 0 7px, transparent 7px 11px) 13px 38px / 0 3px no-repeat;
  font-size: 17px;
  font-weight: 500;
  line-height: 24px;
  transition: background-size 0.35s var(--tr-ease);
}
.tr-nav__links a:hover,
.tr-nav__links a[aria-current] {
  background-size: calc(100% - 26px) 3px;
}
.tr-nav__tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Trois échantillons de tissu, deux fils sur deux */
.tr-dyes {
  display: flex;
}
.tr-dyes button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 44px;
}
.tr-dyes button::before,
.tr-menu__foot i {
  content: '';
  width: 20px;
  height: 20px;
  background:
    linear-gradient(var(--c) 0 0) 50% 50% / 6px 6px no-repeat,
    conic-gradient(var(--a) 25%, var(--b) 0 50%, var(--a) 0 75%, var(--b) 0);
  transition: transform 0.4s var(--tr-ease);
}
.tr-dyes button:hover::before {
  transform: rotate(90deg);
}
.tr-dyes button[aria-pressed='true']::before {
  outline: 2px solid var(--tr-fg);
  outline-offset: 3px;
}

/* Quatre cordes, qui vibrent quand le son est allumé */
.tr-sound {
  width: 44px;
  height: 44px;
  padding: 10px;
}
.tr-sound path {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
  transform: translateX(calc(var(--n) * 5.5px - 2px)) scaleX(0.05);
}
.tr-sound:hover path {
  transform: translateX(calc(var(--n) * 5.5px - 2px)) scaleX(0.6);
}
.tr-sound[aria-pressed='true'] path {
  animation: tr-string calc(0.24s + var(--n) * 0.07s) ease-in-out infinite alternate;
}
@keyframes tr-string {
  from {
    transform: translateX(calc(var(--n) * 5.5px - 2px)) scaleX(-0.9);
  }
  to {
    transform: translateX(calc(var(--n) * 5.5px - 2px)) scaleX(0.9);
  }
}
.tr-langs {
  display: flex;
}
.tr-langs button {
  min-width: 38px;
  height: 44px;
  font-size: 16px;
  opacity: 0.72;
}
.tr-langs button[aria-pressed='true'] {
  background: linear-gradient(var(--tr-thread) 0 0) 50% 34px / 22px 3px no-repeat;
  font-weight: 700;
  opacity: 1;
}
.tr-burger {
  display: none;
  min-width: 78px;
  height: 44px;
  background: var(--tr-fg);
  color: var(--tr-bg);
  font-size: 16px;
  font-weight: 500;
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
  padding-block: 0.12em;
  font: 800 min(15vw, 12svh) / 1 var(--tr-display);
  white-space: nowrap;
  animation: tr-pass 0.6s var(--tr-ease) both;
  animation-delay: calc(var(--n) * 50ms);
}
.tr-menu nav a:nth-child(even) {
  --from: 40%;
}
.tr-menu nav a:hover,
.tr-menu nav a:focus-visible {
  color: var(--tr-gold-text);
}
@keyframes tr-pass {
  from {
    opacity: 0;
    transform: translateX(var(--from, -40%));
  }
}
.tr-menu__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
}
.tr-menu__foot button {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
}
.tr-menu__foot button[aria-pressed='true'] {
  font-weight: 700;
}
.tr-menu__foot button[aria-pressed='true'] i {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}

@media (max-width: 1080px) {
  .tr-nav__links,
  .tr-dyes {
    display: none;
  }
  .tr-nav__tools {
    margin-left: auto;
  }
  .tr-burger {
    display: block;
  }
}
@media (max-width: 420px) {
  .tr-nav__in {
    gap: 8px;
  }
  .tr-nav__tools {
    gap: 2px;
  }
  .tr-brand {
    font-size: min(21px, 5.4vw);
  }
  .tr-sound {
    width: 38px;
    padding-inline: 7px;
  }
  .tr-langs button {
    min-width: 34px;
  }
  .tr-burger {
    min-width: 68px;
  }
}
</style>
