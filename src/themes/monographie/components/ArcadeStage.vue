<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { createGame } from '../game/engine.js'
import { LEVELS, TILE } from '../game/levels.js'
import { createEffects, draw, VIEW_H, VIEW_W } from '../game/render.js'
import { t } from '../game/text.js'
import { readPref, writePref } from '../../../core/prefs.js'
import { createSfx } from '../sfx.js'
import { num } from '../text.js'
import ParticleOverlay from './ParticleOverlay.vue'

/**
 * « Arcade 221 » — le mini-jeu du labo de Dakar.
 *
 * Un vrai jeu de plateforme, jouable jusqu'au bout : plusieurs salles, trois vies,
 * un terminal à atteindre dans chacune. Univers propre au blog (ingénieur,
 * puces de données, surtensions), pas le décalque d'un jeu existant.
 *
 * Au doigt, tout se joue sur l'écran : la moitié gauche fait courir (vers le
 * côté où l'on appuie, et l'on change de sens en glissant), la moitié droite
 * fait sauter. Les touches ◀ ▶ SAUT restent disponibles sous l'image, un
 * bouton de pause et un plein écran complètent le tableau de bord.
 *
 * La logique est dans game/engine.js, sans DOM : elle est jouée automatiquement
 * par un test pour vérifier que la partie reste finissable.
 */
defineEmits(['close'])

const sound = ref(readPref('mono:sfx', '1') === '1')
const sfx = createSfx(sound)
function toggleSound() {
  sound.value = !sound.value
  writePref('mono:sfx', sound.value ? '1' : '0')
  sfx.blip()
}
const coins = ref(null)

// Ces images passent par des variables CSS : une adresse relative y serait lue depuis
// assets/ et non depuis la page. On donne donc l'adresse complète.
const arcadeImage = (name) => new URL(`${import.meta.env.BASE_URL}arcade/${name}.webp`, document.baseURI).href
const villageImage = arcadeImage('village')
const explorerImage = arcadeImage('explorer')
const canvas = ref(null)
const stage = ref(null)
const game = createGame()
const fx = createEffects()
const view = reactive({ ...game.state, progress: 0 })
const best = ref(Number(readPref('mono:arcade-best', '0')) || 0)
const paused = ref(false)
const fullscreen = ref(false)
const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled)

const CANVAS_SCALE = 3
const STEP_MS = 1000 / 60
const input = { left: false, right: false, jump: false }
/* Un appui de saut, même plus bref qu'une image, doit donner un vrai saut : la
   demande reste levée au moins JUMP_MIN pas (un petit bond), puis suit le doigt
   — maintenir saute plus haut, comme au clavier. */
const JUMP_MIN = 7
let jumpHeld = false
let jumpMin = 0
let queuedJump = false
let jumpGap = false
function jumpPress() {
  if (jumpHeld) return // les répétitions clavier ne sont pas de nouveaux sauts
  jumpHeld = true
  // Deux tapotements très rapides doivent tout de même produire deux fronts.
  if (input.jump || jumpGap) {
    queuedJump = true
    return
  }
  jumpMin = JUMP_MIN
  input.jump = true
}
function jumpRelease() {
  jumpHeld = false
}
let raf = 0
let last = 0
let acc = 0
let frames = 0
let adventureStart = 0

/* ---------- Synchronisation de l'état lisible par le gabarit ---------- */
function sync() {
  const s = game.state
  view.phase = s.phase
  view.levelIndex = s.levelIndex
  view.lives = s.lives
  view.score = s.score
  view.chipsLeft = s.chipsLeft
  view.chipsTotal = s.chipsTotal
  view.frames = s.frames
  view.levelFrames = s.levelFrames
  view.combo = s.combo || 0
  if (s.adventure === 'sky') {
    const startY = s.worldHeight - 3 * TILE - s.player.h
    view.progress = Math.max(0, Math.min(1, (startY - s.player.y) / Math.max(1, startY - s.exit.y)))
  } else {
    view.progress = s.exit.x > 0 ? Math.max(0, Math.min(1, s.player.x / s.exit.x)) : 0
  }
}

/* Les consignes doivent parler des commandes dont le visiteur dispose :
   « Espace » sur un téléphone n'aide personne. */
const touchMode = ref(false)
const level = computed(() => t('levels')[view.levelIndex] ?? t('levels')[0])
const hintText = computed(() => (touchMode.value && level.value.touch) || level.value.hint)
const controlsText = computed(() => t(touchMode.value ? 'touch' : 'keys'))

const running = computed(() => view.phase === 'playing' || view.phase === 'dying')
const overlay = computed(() => (running.value ? (paused.value ? 'paused' : null) : view.phase))
const chipsTaken = computed(() => view.chipsTotal - view.chipsLeft)
const seconds = computed(() => Math.floor(view.frames / 60))
const showZoneHint = computed(() => touchMode.value && view.phase === 'playing' && view.frames < 300)

/* ---------- Vibrations : courtes, et seulement au doigt ---------- */
function buzz(pattern) {
  if (!touchMode.value || !navigator.vibrate) return
  try {
    navigator.vibrate(pattern)
  } catch {
    /* appareil sans vibreur */
  }
}

/* ---------- Sons, effets et retours dans la page ---------- */
function handleEvents() {
  const events = game.drainEvents()
  fx.push(events)
  for (const e of events) {
    if (e.type === 'jump') {
      sfx.jump()
      buzz(8)
    } else if (e.type === 'airJump') {
      sfx.jump()
      buzz(12)
    } else if (e.type === 'combo') {
      sfx.blip()
      buzz(8)
    } else if (e.type === 'land') {
      if ((e.speed ?? 0) > 6) buzz(10)
    } else if (e.type === 'chip') {
      sfx.blip()
      buzz(12)
    } else if (e.type === 'stomp') {
      sfx.blip()
      buzz([20, 30, 20])
    } else if (e.type === 'die') {
      sfx.whoosh()
      buzz([60, 40, 60])
    } else if (e.type === 'cleared') {
      sfx.fanfare()
      buzz([30, 40, 30, 40, 60])
      const rect = canvas.value?.getBoundingClientRect()
      if (rect) coins.value?.burst(rect.left + rect.width / 2, rect.top + 40, 4, t('burst')[e.perfect ? 1 : 0])
    } else if (e.type === 'won') {
      sfx.fanfare()
      buzz([40, 40, 40, 40, 120])
    }
  }
}

/* ---------- Boucle ---------- */
function render() {
  const el = canvas.value
  if (!el) return
  const ctx = el.getContext('2d')
  if (!ctx) return
  ctx.setTransform(CANVAS_SCALE, 0, 0, CANVAS_SCALE, 0, 0)
  draw(ctx, game.state, game.cameraFor(VIEW_W, VIEW_H), frames, fx)
}

function frame(now) {
  raf = requestAnimationFrame(frame)
  if (!last) last = now
  let dt = now - last
  last = now
  if (dt > 250) dt = STEP_MS // onglet revenu au premier plan : on ne rattrape pas

  if (running.value && !paused.value) {
    acc += dt
    let steps = 0
    while (acc >= STEP_MS && steps < 5) {
      game.step(input)
      if (jumpGap) {
        jumpGap = false
        if (queuedJump) {
          queuedJump = false
          jumpMin = JUMP_MIN
          input.jump = true
        }
      } else {
        if (jumpMin > 0) jumpMin -= 1
        if (jumpMin <= 0 && (!jumpHeld || queuedJump)) {
          input.jump = false
          if (queuedJump) jumpGap = true
        }
      }
      handleEvents()
      fx.update()
      acc -= STEP_MS
      steps += 1
      frames += 1
    }
  } else {
    acc = 0
    frames += 1
    fx.update()
    handleEvents()
  }
  sync()
  render()
}

function startLoop() {
  if (raf) return
  last = 0
  raf = requestAnimationFrame(frame)
}
function stopLoop() {
  cancelAnimationFrame(raf)
  raf = 0
}

/* ---------- Actions ---------- */
function rememberBest() {
  if (game.state.score > best.value) {
    best.value = game.state.score
    writePref('mono:arcade-best', String(best.value))
  }
}

/** Le bouton principal de l'écran affiché */
function primary() {
  const phase = game.state.phase
  if (paused.value) {
    paused.value = false
    return
  }
  if (phase === 'cleared') game.nextLevel()
  else if (phase === 'title' || phase === 'over' || phase === 'won') {
    rememberBest()
    if (phase === 'title') adventureStart = 0
    game.start(adventureStart)
  }
  sync()
  focusCanvas()
}

const primaryLabel = computed(() => t(paused.value ? 'resume' : ({ title: 'start', cleared: 'next', over: 'again', won: 'again' }[view.phase] ?? 'resume')))
const story = computed(() => {
  if (overlay.value === 'title') return t('intro', { n: LEVELS.length })
  if (overlay.value === 'cleared') return t(view.chipsLeft ? 'cleared' : 'perfect', { name: level.value.name })
  if (overlay.value === 'won') return t('won', { n: LEVELS.length, s: seconds.value, p: num(view.score) })
  if (overlay.value === 'over') return t('over', { p: num(view.score), best: num(best.value) })
  return t(touchMode.value ? 'pausedTouch' : 'pausedKeys')
})

function restart() {
  rememberBest()
  game.start(adventureStart)
  sync()
  focusCanvas()
}

function startMonkeyAdventure() {
  rememberBest()
  adventureStart = 6
  game.start(adventureStart)
  sync()
  focusCanvas()
}

/** Un appui n'importe où sur un écran (titre, pause, fin) vaut le bouton principal,
 *  texte compris ; le bouton lui-même a déjà son gestionnaire. */
function onOverlayTap(event) {
  if (!event.target.closest('button')) primary()
}

function togglePause() {
  if (!running.value) return
  paused.value = !paused.value
  if (paused.value) releaseAll()
}

/* ---------- Plein écran (téléphone en paysage) ---------- */
async function toggleFullscreen() {
  const el = stage.value
  if (!el || !canFullscreen) return
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else {
      await el.requestFullscreen({ navigationUI: 'hide' })
      // Un jeu de plateforme se joue en paysage ; sans ce droit, on reste en portrait
      await screen.orientation?.lock?.('landscape').catch(() => {})
    }
  } catch {
    /* plein écran refusé : le jeu reste jouable dans la page */
  }
}
function onFullscreenChange() {
  fullscreen.value = document.fullscreenElement === stage.value
  if (!fullscreen.value) screen.orientation?.unlock?.()
}

/* ---------- Clavier ---------- */
const KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyA: 'left',
  KeyQ: 'left', // clavier AZERTY
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyZ: 'jump',
  Space: 'jump',
}

function onKeyDown(event) {
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (running.value) {
      togglePause()
      event.preventDefault()
    }
    return
  }
  if (event.code === 'KeyR') {
    restart()
    event.preventDefault()
    return
  }
  if (event.code === 'KeyF' && canFullscreen) {
    toggleFullscreen()
    event.preventDefault()
    return
  }
  if (event.code === 'Enter' || (event.code === 'Space' && overlay.value)) {
    primary()
    event.preventDefault()
    return
  }
  const action = KEYS[event.code]
  if (!action) return
  if (action === 'jump') jumpPress()
  else input[action] = true
  event.preventDefault() // sinon Espace et les flèches font défiler la page
}

function onKeyUp(event) {
  const action = KEYS[event.code]
  if (!action) return
  if (action === 'jump') jumpRelease()
  else input[action] = false
  event.preventDefault()
}

/* ---------- Commandes tactiles ----------
   `padPointers` compte les doigts posés sur les commandes. Sans ce compteur,
   toucher une touche faisait perdre le focus au canevas, ce qui relâchait les
   entrées et mettait le jeu en pause : le tactile était inutilisable. */
let padPointers = 0

function capture(event) {
  // Capture du pointeur : si le doigt glisse hors de la zone, c'est quand même
  // elle qui recevra le relâchement, sinon la touche resterait enfoncée.
  // Elle échoue sur certains pointeurs (événements synthétiques, pointeur déjà
  // relâché) et lève alors : la partie ne doit pas s'arrêter pour si peu.
  try {
    event.currentTarget.setPointerCapture?.(event.pointerId)
  } catch {
    /* capture indisponible : pointerleave et pointercancel prennent le relais */
  }
}

function press(action, event) {
  // L'entrée d'abord : elle ne doit dépendre d'aucune étape faillible.
  padPointers += 1
  if (action === 'jump') jumpPress()
  else input[action] = true
  capture(event)
}

function release(action, event) {
  const held = action === 'jump' ? jumpHeld : input[action]
  if (held) padPointers = Math.max(0, padPointers - 1)
  if (action === 'jump') jumpRelease()
  else input[action] = false
  try {
    event?.currentTarget?.releasePointerCapture?.(event.pointerId)
  } catch {
    /* rien à libérer */
  }
}

/* Zone de course, sur la moitié gauche de l'image : on part du côté où le doigt
   se pose, puis glisser de l'autre côté du point d'appui fait demi-tour. */
const run = { id: null, anchor: 0, dir: 0 }
const DEAD = 12 // pixels de glissement avant un demi-tour

function setRun(dir) {
  run.dir = dir
  input.left = dir < 0
  input.right = dir > 0
}
function runDown(event) {
  if (run.id !== null) return
  run.id = event.pointerId
  padPointers += 1
  const box = event.currentTarget.getBoundingClientRect()
  run.anchor = event.clientX
  setRun(event.clientX < box.left + box.width / 2 ? -1 : 1)
  capture(event)
}
function runMove(event) {
  if (event.pointerId !== run.id) return
  const dx = event.clientX - run.anchor
  if (dx < -DEAD && run.dir !== -1) {
    setRun(-1)
    run.anchor = event.clientX + DEAD
  } else if (dx > DEAD && run.dir !== 1) {
    setRun(1)
    run.anchor = event.clientX - DEAD
  }
}
function runUp(event) {
  if (event.pointerId !== run.id) return
  run.id = null
  padPointers = Math.max(0, padPointers - 1)
  setRun(0)
  try {
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  } catch {
    /* rien à libérer */
  }
}

/* Zone de saut, sur la moitié droite : appuyer saute, maintenir saute plus haut */
const jumpZone = { id: null }
function jumpDown(event) {
  if (jumpZone.id !== null) return
  jumpZone.id = event.pointerId
  press('jump', event)
}
function jumpUp(event) {
  if (event.pointerId !== jumpZone.id) return
  jumpZone.id = null
  release('jump', event)
}

function releaseAll() {
  input.left = false
  input.right = false
  input.jump = false
  jumpHeld = false
  jumpMin = 0
  queuedJump = false
  jumpGap = false
  run.id = null
  run.dir = 0
  jumpZone.id = null
  padPointers = 0
}

/* ---------- Cycle de vie ---------- */
function onBlur(event) {
  // Un doigt posé sur les commandes, ou un focus qui reste dans le jeu, n'est
  // pas une sortie : ni relâchement des touches, ni pause.
  if (padPointers > 0) return
  if (event?.relatedTarget && stage.value?.contains(event.relatedTarget)) return
  releaseAll()
  if (running.value) paused.value = true
}
/** Le focus clavier n'a de sens qu'au pointeur fin : au doigt, il ferait
 *  remonter la page vers le canevas et ouvrirait parfois le clavier virtuel. */
const coarse = () => window.matchMedia?.('(pointer: coarse)').matches
function focusCanvas() {
  if (!coarse()) canvas.value?.focus()
}
function onCanvasPointer(event) {
  if (event.pointerType === 'mouse' || event.pointerType === 'pen') canvas.value?.focus()
}
function onVisibility() {
  if (document.hidden) {
    releaseAll()
    if (running.value) paused.value = true
  }
}

watch(
  () => view.phase,
  (phase) => {
    if (phase === 'over' || phase === 'won') rememberBest()
  },
)

let pointerQuery = null
function onPointerChange(event) {
  touchMode.value = event.matches
}

onMounted(() => {
  sync()
  startLoop()
  focusCanvas()
  document.addEventListener('visibilitychange', onVisibility)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  pointerQuery = window.matchMedia?.('(pointer: coarse)')
  if (pointerQuery) {
    touchMode.value = pointerQuery.matches
    pointerQuery.addEventListener?.('change', onPointerChange)
  }

  // Crochet de test : permet à un robot de lire la position du joueur pour
  // décider quand sauter, tout en envoyant de vraies touches. `import.meta.env.DEV`
  // est remplacé par false au build : la ligne disparaît du site publié.
  if (import.meta.env.DEV && canvas.value) Object.assign(canvas.value, { __arcade: game, __input: input })
})

onBeforeUnmount(() => {
  stopLoop()
  rememberBest()
  document.removeEventListener('visibilitychange', onVisibility)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  pointerQuery?.removeEventListener?.('change', onPointerChange)
  if (document.fullscreenElement === stage.value) document.exitFullscreen?.().catch?.(() => {})
})
</script>

<template>
  <div ref="stage" class="mono-arcade" :class="{ 'is-full': fullscreen }">
    <ParticleOverlay ref="coins" />

    <!-- Tableau de bord -->
    <div class="mono-arcade-hud">
      <span class="mono-arcade-stat"><small>{{ t('world') }}</small><b>{{ String(view.levelIndex + 1).padStart(2, '0') }}<i>/{{ LEVELS.length }}</i></b></span>
      <span class="mono-arcade-stat"><small>{{ t('lives') }}</small><b class="mono-arcade-hearts" role="img" :aria-label="t('livesLeft', { n: view.lives })">{{ '♥'.repeat(Math.max(0, view.lives)) || '—' }}</b></span>
      <span class="mono-arcade-stat"><small>{{ t('chips') }}</small><b>{{ chipsTaken }}<i>/{{ view.chipsTotal }}</i></b></span>
      <span class="mono-arcade-stat"><small>{{ t('score') }}</small><b>{{ String(view.score).padStart(5, '0') }}</b></span>
      <span class="mono-arcade-stat mono-arcade-record"><small>{{ t('best') }}</small><b>{{ String(best).padStart(5, '0') }}</b></span>
      <span v-if="view.combo > 1" class="mono-arcade-combo">{{ t('combo', { n: view.combo }) }}</span>
      <span class="mono-arcade-tools">
        <button v-if="running" type="button" :aria-label="t(paused ? 'resume' : 'pause')" @click="togglePause">{{ paused ? '▶' : '❚❚' }}</button>
        <button type="button" :aria-label="t(sound ? 'soundOff' : 'soundOn')" @click="toggleSound">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" /><path v-if="sound" d="M13 7a4 4 0 0 1 0 6M15.4 4.6a7.5 7.5 0 0 1 0 10.8" class="is-line" /><path v-else d="m13 7.5 5 5m0-5-5 5" class="is-line" /></svg>
        </button>
        <button v-if="canFullscreen" type="button" :aria-label="t(fullscreen ? 'unfull' : 'full')" @click="toggleFullscreen">{{ fullscreen ? '⤡' : '⛶' }}</button>
        <button type="button" :aria-label="t('close')" @click="$emit('close')">✕</button>
      </span>
      <!-- Progression vers le terminal -->
      <span class="mono-arcade-progress" aria-hidden="true"><span :style="{ transform: `scaleX(${view.progress})` }" /></span>
    </div>

    <!-- Aire de jeu -->
    <div class="mono-arcade-view">
      <canvas
        ref="canvas"
        :width="VIEW_W * CANVAS_SCALE"
        :height="VIEW_H * CANVAS_SCALE"
        class="mono-arcade-canvas"
        tabindex="0"
        role="application"
        :aria-label="`${t('alt', { n: view.levelIndex + 1, of: LEVELS.length })} ${controlsText}`"
        @keydown="onKeyDown"
        @keyup="onKeyUp"
        @blur="onBlur"
        @pointerdown="onCanvasPointer"
      />

      <!-- Zones tactiles : courir à gauche, sauter à droite -->
      <div v-if="touchMode && running && !paused" class="mono-arcade-zones" aria-hidden="true">
        <div class="mono-arcade-zone" :class="{ 'is-on': run.dir }" @pointerdown.prevent="runDown" @pointermove="runMove" @pointerup="runUp" @pointercancel="runUp" @lostpointercapture="runUp">
          <span v-if="showZoneHint">{{ t('zoneRun') }}</span>
        </div>
        <div class="mono-arcade-zone" @pointerdown.prevent="jumpDown" @pointerup="jumpUp" @pointercancel="jumpUp" @lostpointercapture="jumpUp">
          <span v-if="showZoneHint">{{ t('zoneJump') }}</span>
        </div>
      </div>

      <!-- Écrans : un appui n'importe où vaut le bouton principal -->
      <div v-if="overlay" class="mono-arcade-overlay" :class="`is-${overlay}`" :style="{ '--arcade-village': `url('${villageImage}')`, '--arcade-explorer': `url('${explorerImage}')` }" @click="onOverlayTap">
        <div class="mono-arcade-card">
          <p class="mono-arcade-eyebrow"><span aria-hidden="true">✦</span> {{ t('eyebrow') }} <span aria-hidden="true">✦</span></p>
          <h3 class="mono-arcade-heading">{{ t('headings')[overlay][0] }} <em>{{ t('headings')[overlay][1] }}</em></h3>
          <p class="mono-arcade-story" role="status">{{ story }}</p>
          <div class="mono-arcade-actions">
            <button type="button" class="mono-arcade-btn" @click="primary"><span aria-hidden="true">▶</span> {{ primaryLabel }}</button>
            <button v-if="overlay === 'title' && LEVELS.length > 6" type="button" class="mono-arcade-btn is-monkey" @click="startMonkeyAdventure"><span aria-hidden="true">🐒</span> {{ t('monkeys') }}</button>
          </div>
          <p v-if="overlay === 'title'" class="mono-arcade-controls">{{ controlsText }}</p>
        </div>
      </div>

      <!-- Conseil de la salle, en jeu -->
      <p v-else-if="view.phase === 'playing' && view.levelFrames < 240" class="mono-arcade-hint">{{ hintText }}</p>
    </div>

    <!-- Commandes tactiles : seulement sur écran tactile -->
    <div class="mono-arcade-pad">
      <button type="button" :aria-label="t('left')" @pointerdown.prevent="press('left', $event)" @pointerup="release('left', $event)" @pointerleave="release('left', $event)" @pointercancel="release('left', $event)">◀</button>
      <button type="button" :aria-label="t('right')" @pointerdown.prevent="press('right', $event)" @pointerup="release('right', $event)" @pointerleave="release('right', $event)" @pointercancel="release('right', $event)">▶</button>
      <button type="button" class="is-jump" :aria-label="t('jump')" @pointerdown.prevent="press('jump', $event)" @pointerup="release('jump', $event)" @pointerleave="release('jump', $event)" @pointercancel="release('jump', $event)">{{ t('jumpKey') }}</button>
    </div>
  </div>
</template>

<style>
/* Arcade 221 : une aventure chaleureuse, aux couleurs du village */
.mono-arcade {
  position: relative;
  overflow: hidden;
  border: 2px solid #a6531b;
  border-radius: 18px;
  background: #28150f;
  color: #fff5da;
  box-shadow:
    0 18px 45px rgb(17 8 3 / 0.3),
    inset 0 1px #f9b647;
  font-variant-numeric: lining-nums;
}
.mono-arcade button {
  cursor: pointer;
}
.theme-monographie .mono-arcade :focus-visible {
  outline: 3px solid #8debd9;
  outline-offset: 2px;
}
.theme-monographie .mono-arcade canvas:focus-visible {
  outline-width: 2px;
  outline-offset: -2px;
}

/* ---------- Tableau de bord ---------- */
.mono-arcade-hud {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem clamp(0.8rem, 2vw, 2rem);
  min-height: 3.5rem;
  padding: 0.85rem 1.2rem 0.7rem;
  border-bottom: 3px solid #bf681a;
  background: linear-gradient(100deg, #29170f, #392014 55%, #211b1a);
  box-shadow: inset 0 -1px #ffc954;
}
.mono-arcade-hud::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 5px;
  background: repeating-linear-gradient(135deg, #fbbd38 0 5px, #a83c17 5px 10px, #13a6a3 10px 15px, #51200e 15px 20px);
}
.mono-arcade-stat {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  white-space: nowrap;
}
.mono-arcade-stat small {
  color: #ffc85c;
  font: 700 0.625rem/1.2 'JetBrains Mono', monospace;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}
.mono-arcade-stat b {
  font: 0.65rem/1.3 'Press Start 2P', monospace;
  text-shadow: 0 2px #5f2b12;
}
.mono-arcade-stat i {
  color: #d3b794;
  font-style: normal;
}
.mono-arcade-stat .mono-arcade-hearts {
  color: #ff6b65;
  letter-spacing: 0.1em;
}
.mono-arcade-combo {
  padding: 0.35rem 0.5rem;
  border: 1px solid #fff1aa;
  border-radius: 999px;
  background: #ffce49;
  color: #38200b;
  font: 0.56rem 'Press Start 2P', monospace;
  text-transform: uppercase;
}
.mono-arcade-tools {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
.mono-arcade-tools button {
  display: grid;
  place-items: center;
  min-width: 2.6rem;
  min-height: 2.5rem;
  border: 2px solid #d68b27;
  border-radius: 9px;
  background: #533016;
  color: #ffdc79;
  font: 0.65rem 'Press Start 2P', monospace;
}
.mono-arcade-tools button:hover {
  background: #8a4717;
}
.mono-arcade-tools svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
.mono-arcade-tools .is-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}
.mono-arcade-progress {
  position: absolute;
  inset: auto 0 -1px;
  height: 4px;
  background: #61351b;
}
.mono-arcade-progress span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #ff9d21, #ffe06c, #26d9ba);
  box-shadow: 0 0 8px #ffd864;
  transform-origin: 0 0;
}

/* ---------- Aire de jeu : 320 × 180 points, dessinés trois fois plus fins ---------- */
.mono-arcade-view {
  position: relative;
  overflow: hidden;
  container-type: inline-size;
}
.mono-arcade-canvas {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #f5a944;
  cursor: pointer;
  touch-action: manipulation; /* pas de zoom au double-tap pendant la partie */
}
.mono-arcade-hint {
  position: absolute;
  inset: 8px 8px auto;
  color: #ffeec4;
  font: 0.75rem/1.4 'JetBrains Mono', monospace;
  text-align: center;
  text-shadow: 0 1px 3px #28150f;
  pointer-events: none;
}

/* Moitié gauche : courir ; moitié droite : sauter. Un léger voile confirme l'appui. */
.mono-arcade-zones {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.mono-arcade-zone {
  position: relative;
  touch-action: none; /* le doigt maintenu ne doit pas faire défiler la page */
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.mono-arcade-zone + .mono-arcade-zone {
  border-left: 1px dashed rgb(253 230 138 / 0.12);
}
.mono-arcade-zone:active,
.mono-arcade-zone.is-on {
  background: rgb(251 191 36 / 0.07);
}
.mono-arcade-zone span {
  position: absolute;
  bottom: 8%;
  left: 50%;
  padding: 0.3rem 0.6rem;
  border-radius: 4px;
  background: rgb(24 24 27 / 0.6);
  color: #fde68a;
  font: 0.55rem 'Press Start 2P', monospace;
  white-space: nowrap;
  transform: translateX(-50%);
  animation: mono-zone-hint 0.9s ease-in-out infinite alternate;
}
@keyframes mono-zone-hint {
  to {
    opacity: 0.45;
  }
}

/* ---------- Écrans : titre, pause, fin ---------- */
.mono-arcade-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: auto;
  padding: 1rem;
  background: radial-gradient(ellipse at center, rgb(62 29 17 / 0.78), rgb(25 16 18 / 0.94));
  text-align: center;
  cursor: pointer;
}
.mono-arcade-overlay.is-title {
  background: linear-gradient(90deg, rgb(48 19 8 / 0.22), rgb(37 20 22 / 0.4)), var(--arcade-village) center / cover;
}
.mono-arcade-overlay::before {
  content: '';
  position: absolute;
  inset: 2%;
  border: 2px solid rgb(255 203 87 / 0.65);
  border-radius: 10px;
  box-shadow: inset 0 0 0 3px rgb(86 39 15 / 0.45);
  pointer-events: none;
}
.mono-arcade-overlay.is-title::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 2%;
  width: 27%;
  height: 83%;
  background: var(--arcade-explorer) center bottom / contain no-repeat;
  filter: drop-shadow(0 8px 6px rgb(49 23 9 / 0.45));
  pointer-events: none;
}
.mono-arcade-card {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: clamp(0.4rem, 1.2cqw, 0.9rem);
  max-width: min(75%, 42rem);
  padding: clamp(0.8rem, 2.4cqw, 1.6rem) clamp(1rem, 3cqw, 2rem);
  border: 2px solid #e99a31;
  border-radius: 16px;
  background: linear-gradient(155deg, rgb(68 31 17 / 0.94), rgb(38 24 23 / 0.94));
  box-shadow:
    0 6px 0 rgb(98 45 15 / 0.7),
    0 14px 28px rgb(40 16 4 / 0.35),
    inset 0 1px rgb(255 222 140 / 0.35);
  color: #fff7e0;
}
.mono-arcade-eyebrow {
  color: #73ead2;
  font: 700 0.7rem/1.3 'JetBrains Mono', monospace;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}
.mono-arcade-heading {
  color: #fff1ce;
  font: clamp(1.25rem, 4.5cqw, 3.5rem)/1.25 'Press Start 2P', monospace;
  text-shadow:
    3px 4px 0 #994116,
    0 0 20px rgb(255 168 46 / 0.3);
}
.mono-arcade-heading em {
  color: #ffcc49;
  font-style: normal;
}
.mono-arcade-story {
  max-width: 34rem;
  color: #ffecd0;
  font: clamp(0.72rem, 1.45cqw, 1rem)/1.5 'JetBrains Mono', monospace;
}
.mono-arcade-controls {
  max-width: 36rem;
  color: #f5d5ad;
  font: clamp(0.6rem, 1.15cqw, 0.8rem)/1.5 'JetBrains Mono', monospace;
}
.mono-arcade-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.45rem;
}
.mono-arcade-btn {
  padding: 0.85rem 1.3rem;
  border: 2px solid #ffeb9c;
  border-radius: 999px;
  background: linear-gradient(#ffe176, #ffb925);
  box-shadow:
    0 4px 0 #ac5510,
    0 8px 22px rgb(255 165 34 / 0.3);
  color: #4b260b;
  font: 0.68rem/1.6 'Press Start 2P', monospace;
  text-transform: uppercase;
  transition: transform 0.08s ease;
}
.mono-arcade-btn.is-monkey {
  border-color: #c2f7df;
  background: linear-gradient(#9de5ca, #55c29a);
  box-shadow: 0 4px 0 #348b69;
}
.mono-arcade-btn:hover {
  filter: brightness(1.12);
}
.mono-arcade-btn:active {
  transform: translateY(2px);
}

/* ---------- Touches du bas : seulement au doigt ---------- */
.mono-arcade-pad {
  display: none;
}
@media (pointer: coarse) {
  .mono-arcade-pad {
    display: grid;
    grid-template-columns: 1fr 1fr 1.6fr;
    gap: 0.5rem;
    padding: 0.6rem;
    border-top: 1px solid rgb(245 158 11 / 0.3);
    background: linear-gradient(#492314, #29170f);
  }
}
.mono-arcade-pad button {
  min-height: 3.25rem;
  border: 2px solid #d7892b;
  border-radius: 12px;
  background: #713719;
  box-shadow: 0 3px 0 #31170d;
  color: #ffe5a0;
  font: 0.6rem 'Press Start 2P', monospace;
  touch-action: none; /* le doigt maintenu ne doit pas faire défiler la page */
  -webkit-user-select: none;
  user-select: none;
}
.mono-arcade-pad .is-jump {
  border-color: #ffe58b;
  background: #ffc44c;
  color: #54200c;
}
.mono-arcade-pad button:active {
  background: #ffdf76;
  color: #4e250d;
  transform: translateY(2px);
}

/* ---------- Plein écran : le jeu seul, en 16/9 sur fond noir ---------- */
.mono-arcade.is-full {
  display: flex;
  flex-direction: column;
  justify-content: center;
  border: 0;
  border-radius: 0;
  background: #000;
}
.mono-arcade.is-full .mono-arcade-hud,
.mono-arcade.is-full .mono-arcade-view {
  width: min(100vw, calc((100vh - 4rem) * 16 / 9));
  margin-inline: auto;
}
.mono-arcade.is-full .mono-arcade-pad {
  display: none;
}

@container (max-width: 520px) {
  .mono-arcade-overlay {
    padding: 0.25rem;
  }
  .mono-arcade-overlay.is-title::after {
    left: 0;
    width: 23%;
    height: 65%;
  }
  .mono-arcade-card {
    gap: 0.2rem;
    max-width: 80%;
    padding: 0.4rem 0.7rem;
    border-radius: 9px;
  }
  .mono-arcade-eyebrow {
    font-size: 0.5rem;
  }
  .mono-arcade-heading {
    font-size: clamp(0.7rem, 4cqw, 1.25rem);
  }
  .mono-arcade-story,
  .mono-arcade-controls {
    font-size: clamp(0.55rem, 1.9cqw, 0.65rem);
    line-height: 1.2;
  }
  .mono-arcade-btn {
    padding: 0.35rem 0.7rem;
    font-size: 0.5rem;
  }
}
@media (max-width: 639px) {
  .mono-arcade {
    border-radius: 12px;
  }
  .mono-arcade-hud {
    gap: 0.55rem 0.75rem;
    padding: 0.7rem 0.6rem 0.55rem;
  }
  .mono-arcade-stat b {
    font-size: 0.56rem;
  }
  .mono-arcade-record {
    display: none;
  }
}
</style>
