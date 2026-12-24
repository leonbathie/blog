import { computed, ref } from 'vue'
import { hasGpu, takeBench } from '../../core/gpu.js'
import { readPref, writePref } from '../../core/prefs.js'
import { createBurin } from './burin.js'
import { etch } from './etching.js'

/**
 * Le blog se lit sur l'épreuve (le papier) ou sur la plaque (le métal encré, plus sombre).
 * L'une est l'envers de l'autre : là où le relief écarte les lignes vers le bas, il les écarte vers le haut.
 */
export const onPlate = ref(readPref('mono:plaque', '0') === '1')
export function turnOver() {
  onPlate.value = !onPlate.value
  writePref('mono:plaque', onPlate.value ? '1' : '0')
}
export const PAPER = { paper: '#eef1ec', ink: '#10231d', hot: '#c92c12' }
export const METAL = { paper: '#0b1512', ink: '#e2ebe4', hot: '#ff7a52' }
export const inks = computed(() => (onPlate.value ? METAL : PAPER))

/** Sens du relief : 1 sur l'épreuve, -1 sur la plaque */
export const side = () => (onPlate.value ? -1 : 1)

/**
 * Une seule presse pour toutes les petites gravures de la page : elle tire hors écran, puis
 * l'épreuve est posée sur la toile 2D de chacune. (Un navigateur n'ouvre qu'une quinzaine de
 * contextes WebGL à la fois.)
 */
let bench = null
function open(width, height) {
  if (!bench || bench.gl.isContextLost()) bench = createBurin(takeBench())
  if (bench.canvas.width < width) bench.canvas.width = width
  if (bench.canvas.height < height) bench.canvas.height = height
  return bench
}

/** Met la presse en route, sans figer la page */
export async function warmPress() {
  if (hasGpu()) await open(1, 1).ready
}

/**
 * Tire `relief` sur le contexte 2D `ctx`, dans un cadre de w × h pixels CSS dont l'origine est x, y.
 * `box` est la place du relief dans ce cadre : tout le cadre, sauf avis contraire.
 * Rend false si la presse n'est pas encore prête : attendre warmPress(), puis recommencer.
 */
export function printOnto(ctx, relief, [x, y, w, h], { dpr = 1, amp = 14, box = [0, 0, w, h], ...options } = {}) {
  const lines = { ink: inks.value.ink, ...options, amp: amp * side() }
  if (!hasGpu()) {
    ctx.save()
    ctx.translate(x, y)
    etch(ctx, { relief, box, zone: [0, 0, w, h], ...lines })
    ctx.restore()
    return true
  }
  const [width, height] = [Math.ceil(w * dpr), Math.ceil(h * dpr)]
  if (width < 1 || height < 1) return true
  const press = open(width, height)
  if (press.ready) return false
  press.clear()
  press.draw({ relief, box, zone: [0, 0, w, h], dpr, ...lines })
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(press.canvas, 0, 0, width, height, Math.round(x * dpr), Math.round(y * dpr), width, height)
  ctx.restore()
  return true
}
