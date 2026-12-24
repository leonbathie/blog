<script setup>
import { ref, watch } from 'vue'
import { useCanvas } from '../canvas.js'
import { STRIP, brocade, inked, patch, picture, strand, tapestry, wayOf } from '../draft.js'
import { weaveOnto } from '../swatch.js'

/**
 * Un petit tissu : il se tisse la première fois qu'on le voit, et ondule quand on l'approche.
 *
 *   patch     le motif d'un nom (`text`)
 *   brocade   un texte broché (`text`)
 *   strand    un bout de la bande d'un article (`article`, et son rang dans `way`)
 *   image     une image en tapisserie (`src`)
 */
const props = defineProps({
  kind: { type: String, default: 'patch' },
  text: { type: String, default: '' },
  article: { type: Object, default: null },
  src: { type: String, default: '' },
  /** Coloris : un rang de WAYS, ou un coloris complet */
  way: { type: [Number, Object], default: 0 },
  /** Largeur d'un fil, en pixels, pour un motif ou une image */
  thread: { type: Number, default: 5 },
  /** Secondes d'attente avant le premier rang */
  delay: { type: Number, default: 0 },
  stir: Boolean,
})
const canvas = ref(null)
let image = null
const DRAFTS = {
  patch: (cols, rows, way) => patch(props.text, cols, rows, way),
  brocade: (cols, rows, way) => brocade(props.text, cols, rows, way),
  strand: (cols, rows) => strand(props.article, props.way, rows),
  image: (cols, rows) => (image ? tapestry(image, cols, rows) : null),
}
/** Une bande a toujours STRIP fils, et un texte broché assez de fils pour rester lisible au téléphone */
const COLS = { strand: STRIP, brocade: 84 }
const TIME = 0.9 // secondes pour tisser le tout
let card = null
let ready = false
let asked = false
let lift = 0
let woven = -props.delay / TIME

function rule({ w, h }) {
  if (!ready) return
  const cols = COLS[props.kind] ?? Math.max(8, Math.round(w / props.thread))
  const rows = Math.max(8, Math.round((h * cols) / w))
  card = DRAFTS[props.kind](cols, rows, typeof props.way === 'number' ? wayOf(props.way) : props.way)
}
/** Police et image : demandées seulement quand le tissu arrive à l'écran */
async function prepare() {
  asked = true
  try {
    await inked()
    if (props.src) image = await picture(props.src)
  } catch (error) {
    console.warn('[trame]', props.src, error.message)
  }
  ready = true
  toile.refit()
}
function draw(ctx, { dt, now, still }) {
  if (!asked) prepare()
  if (!card) return false
  woven = still ? 1 : Math.min(1, woven + dt / TIME)
  lift += ((props.stir && !still ? 1 : 0) - lift) * Math.min(1, dt * 5)
  const { width, height } = canvas.value
  weaveOnto(ctx, card, [0, 0, width, height], {
    mesh: lift > 0.01 ? 16 : 1,
    fold: 0.7 * lift,
    time: now / 520,
    woven: woven < 1 ? Math.max(0, woven) * card.rows : 1e6,
  })
  return woven < 1 || lift > 0.01
}
const toile = useCanvas(canvas, draw, { resized: rule, margin: '-24px 0px', every: () => (woven < 1 ? 30 : 0) })
watch(() => [props.text, props.way, props.article], toile.refit)
watch(() => props.stir, toile.wake)
</script>

<template>
  <canvas ref="canvas" class="tr-patch" aria-hidden="true" />
</template>

<style>
.tr-patch {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
