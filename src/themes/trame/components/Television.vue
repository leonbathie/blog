<script setup>
import { computed, ref, shallowRef } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { useUtcClock } from '../../../core/useClock.js'
import { themeLabel } from '../../leontechlab/i18n.js'
import { cover, loadImage, useHalftone } from '../halftone.js'
import { tick } from '../sound.js'
import { content, month, pad3, t } from '../text.js'
import Go from './Go.vue'

/**
 * Pied de page : un vieux poste qui reçoit toutes les formes du blog, une par chaîne.
 * Approcher une chaîne la cale ; un second appui y va vraiment.
 */
const { themes, active, archive, setTheme, number } = useThemes()
const rank = (theme) => themes.findIndex((th) => th.id === theme.id) + 1
const time = useUtcClock('')
const canvas = ref(null)

/** Aperçus par identifiant de forme ; une forme sans image reste dans la neige */
const previews = Object.fromEntries(
  Object.entries(import.meta.glob('../img/formes/*.webp', { eager: true, import: 'default' })).map(([path, url]) => [path.match(/([\w-]+)\.webp$/)[1], url]),
)
const images = new Map()
const channel = shallowRef({ ...active.value, ...themeLabel(active.value) })
const here = computed(() => channel.value.id === active.value.id)
const forms = computed(() => (archive ? themes.map((th) => ({ ...th, ...themeLabel(th) })) : []))

let snow = 1
let picture = null
function tune(theme) {
  if (theme.id === channel.value.id) return
  channel.value = theme
  picture = null
  snow = 1
  tick(1100)
  show(theme)
}
async function show(theme) {
  const src = previews[theme.id]
  if (!src) return
  try {
    if (!images.has(src)) images.set(src, await loadImage(src))
    if (channel.value.id !== theme.id) return
    picture = images.get(src)
    tube.setImage(picture)
  } catch (error) {
    console.warn('[trame]', error.message)
  }
}

let beat = -1
function frame({ w, h, now, dt, still }) {
  const goal = picture ? 0.14 : 1
  snow += (goal - snow) * (still ? 1 : Math.min(1, dt * 5))
  // La neige change quatorze fois par seconde : inutile de redessiner entre deux.
  const turn = Math.floor((now / 1000) * 14)
  const settled = Math.abs(goal - snow) < 0.004
  const skip = settled && turn === beat && !still
  beat = turn
  return {
    skip,
    again: true,
    crop: picture ? cover(picture, w, h, 0.5, 0) : [0, 0, 1, 1],
    cell: w < 700 ? 48 : 64,
    focus: 1,
    time: now / 1000,
    snow,
    gain: 0.86,
  }
}
const tube = useHalftone(canvas, frame, { maxDpr: 1.25 })
show(active.value)

function press(theme) {
  if (theme.id !== channel.value.id) return tune(theme)
  if (!here.value) setTheme(theme.id)
}
/** Au clavier, passer sur une chaîne la cale déjà */
const focus = (event, theme) => event.target.matches(':focus-visible') && tune(theme)
function surf() {
  const others = forms.value.filter((th) => th.id !== active.value.id && th.id !== channel.value.id)
  tune(others[Math.floor(Math.random() * others.length)])
}
</script>

<template>
  <footer id="formes" class="tr-tv" data-tone="night" data-nav="forms">
    <canvas ref="canvas" aria-hidden="true" />
    <div class="tr-wrap tr-tv__in">
      <p class="tr-tv__osd tr-label">
        <span>{{ t('tv.channel', { n: pad3(rank(channel)) }) }}</span>
        <span>{{ t(here ? 'tv.live' : 'tv.here') }}{{ here ? '' : ` : ${t('tv.channel', { n: pad3(number(active)) })}` }}</span>
        <span class="tr-num">TC {{ time }}</span>
      </p>

      <div class="tr-tv__body">
        <div class="tr-tv__title" aria-live="polite">
          <h2 v-if="here" class="tr-big"><span>{{ t('tv.title', { n: themes.length }) }}</span></h2>
          <template v-else>
            <h2 class="tr-big"><span>{{ themeLabel(channel).name }}</span></h2>
            <p class="tr-voice"><span>{{ themeLabel(channel).summary }}</span></p>
            <button type="button" class="tr-btn" @click="setTheme(channel.id)">{{ t('tv.watch') }}</button>
          </template>
        </div>

        <ul v-if="forms.length" class="tr-tv__list" :aria-label="t('tv.list')">
          <li v-for="f in forms" :key="f.id">
            <button
              type="button"
              :aria-current="f.id === active.id || undefined"
              :class="{ 'is-tuned': f.id === channel.id }"
              @pointerenter="$event.pointerType !== 'touch' && tune(f)"
              @focus="focus($event, f)"
              @click="press(f)"
            >
              <span class="tr-label tr-num">{{ pad3(forms.indexOf(f) + 1) }}</span>
              <span class="tr-tv__name">{{ f.name }}</span>
              <span class="tr-label">{{ f.id === active.id ? t('tv.here') : month(f.date, 'short') }}</span>
            </button>
          </li>
          <li>
            <button type="button" @click="surf">
              <span class="tr-label">***</span>
              <span class="tr-tv__name">{{ t('tv.random') }}</span>
            </button>
          </li>
        </ul>
      </div>

      <p class="tr-tv__end tr-label">
        <span>© {{ new Date().getFullYear() }} {{ content.profile.name }}, {{ content.profile.city }}</span>
        <Go class="tr-link" :to="{ name: 'home' }">{{ t('tv.top') }}</Go>
      </p>
    </div>
  </footer>
</template>

<style>
.tr-tv {
  position: relative;
  overflow: clip;
}
.tr-tv > canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.tr-tv__in {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 40px;
  min-height: 100svh;
  padding-block: calc(var(--tr-bar) + 28px) 24px;
}
.tr-tv__osd,
.tr-tv__end {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
}
/* Comme sur un écran, chaque texte incrusté porte son propre fond */
.tr-tv__osd span,
.tr-tv__end > *,
.tr-tv__title span {
  background: var(--tr-night);
}
.tr-tv__osd span,
.tr-tv__end > * {
  padding: 6px 9px 5px;
}
.tr-tv__end a {
  position: relative;
}
.tr-tv__end a::after {
  content: '';
  position: absolute;
  inset: -10px 0;
}
.tr-tv__body {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
  gap: 40px calc(var(--tr-gutter) * 2);
  align-items: end;
}
.tr-tv__title {
  display: grid;
  gap: 20px;
  justify-items: start;
}
.tr-tv__title .tr-big {
  font-size: clamp(52px, 9.4vw, 148px);
  line-height: 0.96;
  text-wrap: pretty;
}
.tr-tv__title span {
  padding: 0 0.09em 0.02em;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}
.tr-tv__title .tr-voice {
  max-width: 40ch;
  line-height: 1.34;
}
.tr-tv__title .tr-voice span {
  padding: 2px 9px 4px;
}
.tr-tv__list {
  padding: 10px 16px;
  background: var(--tr-night);
}
.tr-tv__list li + li {
  border-top: 1px solid var(--tr-line);
}
.tr-tv__list button {
  display: grid;
  grid-template-columns: 4ch 1fr auto;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  min-height: 46px;
  padding: 10px 4px;
  text-align: left;
  transition:
    background-color 0.15s,
    color 0.15s,
    padding 0.3s var(--tr-ease);
}
.tr-tv__list button.is-tuned,
.tr-tv__list button:hover {
  padding-inline: 10px 6px;
  background: var(--tr-paper);
  color: var(--tr-night);
}
.tr-tv__name {
  font: 900 20px/1 var(--tr-display);
  font-stretch: 72%;
  text-transform: uppercase;
}

@media (max-width: 980px) {
  .tr-tv__body {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr-tv__title .tr-big {
    font-size: clamp(48px, 13.4vw, 110px);
  }
}
</style>
