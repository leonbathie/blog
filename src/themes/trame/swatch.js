import { createChart } from './chart.js'
import { bench, createCloth, hasGpu } from './cloth.js'
import { threads } from './dyes.js'

/**
 * Un seul métier pour tous les petits tissus de la page : il tisse hors écran, puis le
 * résultat est posé sur la toile 2D de chacun. (Un navigateur n'ouvre qu'une quinzaine
 * de contextes WebGL à la fois ; il y a ici plus de cinquante tissus.)
 */
let loom = null

function open(width, height) {
  if (!loom || loom.cloth.gl?.isContextLost()) {
    const canvas = loom ? document.createElement('canvas') : bench
    loom = { cloth: hasGpu() ? createCloth(canvas) : createChart(document.createElement('canvas')), card: null }
  }
  const { canvas } = loom.cloth
  if (canvas.width < width) canvas.width = width
  if (canvas.height < height) canvas.height = height
  return loom
}

/** Monte le métier et dessine une fois d'avance : le premier petit tissu rencontré ne fera pas sauter d'image */
export function warm() {
  const now = open(640, 640)
  const { cloth } = now
  cloth.setPalette(threads.value)
  cloth.setCells((now.card = { cols: 1, rows: 1, data: new Uint8Array(8) }))
  cloth.draw({ thread: 640, focus: [0, 0], origin: [0, 0] })
}

/**
 * Tisse `card` sur le contexte 2D `ctx`, dans le rectangle [x, y, w, h] en pixels de la toile.
 * Les autres options sont celles de cloth.draw() ; par défaut l'étoffe remplit le rectangle.
 */
export function weaveOnto(ctx, card, [x, y, w, h], options) {
  const [width, height] = [Math.ceil(w), Math.ceil(h)]
  if (width < 1 || height < 1) return
  const now = open(width, height)
  const { cloth } = now
  if (now.card !== card) cloth.setCells((now.card = card))
  cloth.setPalette(threads.value)
  cloth.clear()
  cloth.draw({ box: [0, 0, width, height], thread: w / card.cols, focus: [0, 0], origin: [0, 0], ...options })
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(cloth.canvas, 0, 0, width, height, x, y, width, height)
  ctx.restore()
}
