import { onBeforeUnmount, onMounted, watch } from 'vue'
import { createChart } from './chart.js'
import { createCloth, hasGpu } from './cloth.js'
import { dye, threads } from './dyes.js'
import { still } from './motion.js'

const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60))
const waiting = new Set()
/** Monte d'avance, un par un et aux moments creux, les métiers que le visiteur n'a pas encore atteints */
export function warmUp() {
  idle(() => {
    const [prepare] = waiting
    if (!prepare) return
    prepare()
    warmUp()
  })
}

/**
 * Toile de dessin d'une forme : nette sur tous les écrans, préparée seulement quand on en
 * approche, dessinée quand elle est visible, et au repos dès que `draw` ne demande plus d'image.
 *
 * `draw(pen, view)` renvoie true pour être rappelée à l'image suivante.
 * `pen` est un contexte 2D, ou un métier à tisser avec l'option `cloth` : cloth.js, ou chart.js sans carte graphique.
 * `resized(view, pen)` prépare ce qui dépend de la taille ; refit() la redemande quand le contenu change.
 * En mouvement réduit, et sans carte graphique, une seule image fixe est dessinée (`view.still`).
 * `every(view)` espace les images d'une animation lente (ms) ; wake() redessine toujours aussitôt.
 */
export function useCanvas(canvas, draw, { cloth = false, maxDpr = 2, margin = '60px 0px', every = () => 0, resized = null } = {}) {
  const view = { w: 0, h: 0, dpr: 1, now: 0, dt: 0, still: false }
  let pen = null
  let raf = 0
  let last = 0
  let tick = 0
  let asked = true
  let visible = false
  let stale = true
  let intersection = null
  let size = null

  /* Une carte graphique à la peine reçoit moins de pixels, jamais moins qu'un écran ordinaire */
  let quality = 1
  let slow = 0
  function struggles(now) {
    const gap = now - tick
    tick = now
    if (!cloth || gap > 400) return false
    slow = gap > 23 ? slow + 1 : Math.max(0, slow - 0.4)
    if (slow < 26 || view.dpr <= 1) return false
    slow = 0
    quality *= 0.78
    return true
  }

  function frame(now) {
    raf = 0
    if (!pen || !view.w || !view.h) return
    if (struggles(now)) return fit()
    if (!asked && now - last < every(view) - 4) {
      raf = requestAnimationFrame(frame)
      return
    }
    asked = false
    view.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    view.now = now
    view.still = still.value || (cloth && !hasGpu())
    last = now
    if (cloth) {
      pen.setPalette(threads.value)
      pen.clear()
    } else {
      pen.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
      pen.globalAlpha = 1
      pen.clearRect(0, 0, view.w, view.h)
    }
    const more = draw(pen, view)
    if (more && visible && !view.still) raf = requestAnimationFrame(frame)
    else last = 0
  }
  function wake() {
    asked = true
    if (!raf && visible) raf = requestAnimationFrame(frame)
  }
  /** Met la toile à sa taille, monte le métier au besoin, et redessine aussitôt : redimensionner vide la toile */
  function fit() {
    const el = canvas.value
    if (!el || !view.w || !view.h) return
    stale = false
    const own = window.devicePixelRatio || 1
    view.dpr = Math.max(Math.min(1, own), Math.min(maxDpr, own) * quality)
    el.width = Math.round(view.w * view.dpr)
    el.height = Math.round(view.h * view.dpr)
    pen ??= !cloth ? el.getContext('2d') : hasGpu() ? createCloth(el) : createChart(el)
    if (!pen) return
    resized?.(view, pen)
    cancelAnimationFrame(raf)
    raf = 0
    asked = true
    if (visible) frame(performance.now())
  }
  /** Un premier dessin hors de vue : c'est lui qui fait compiler le programme, et il ferait sauter une image */
  function prepare() {
    waiting.delete(prepare)
    if (pen) return
    fit()
    frame(performance.now())
  }
  /** Tout refaire : maintenant si la toile est visible, sinon quand elle le sera */
  function refit() {
    stale = true
    if (visible) fit()
  }
  /** Le navigateur peut reprendre la carte graphique : le métier est remonté à neuf quand il la rend */
  function lost(event) {
    event.preventDefault()
    cancelAnimationFrame(raf)
    raf = 0
    pen = null
  }

  onMounted(() => {
    const el = canvas.value
    if (cloth) {
      waiting.add(prepare)
      el.addEventListener('webglcontextlost', lost)
      el.addEventListener('webglcontextrestored', refit)
    }
    // Lire la taille ici obligerait le navigateur à recalculer la page pour chaque toile
    size = new ResizeObserver((entries) => {
      const { width, height } = entries.at(-1).contentRect
      const [w, h] = [Math.round(width), Math.round(height)]
      if (w === view.w && h === view.h) return
      Object.assign(view, { w, h })
      refit()
    })
    size.observe(el)
    intersection = new IntersectionObserver(
      (entries) => {
        visible = entries.at(-1).isIntersecting
        if (visible && stale) fit()
        else if (visible) wake()
      },
      { rootMargin: margin },
    )
    intersection.observe(el)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    waiting.delete(prepare)
    size?.disconnect()
    intersection?.disconnect()
    const el = canvas.value
    if (!cloth || !el) return
    el.removeEventListener('webglcontextlost', lost)
    el.removeEventListener('webglcontextrestored', refit)
    pen?.dispose()
  })
  watch([dye, still], wake)

  return { view, wake, refit, pen: () => pen }
}
