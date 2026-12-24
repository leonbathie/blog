import { onBeforeUnmount, onMounted, watch } from 'vue'
import { hasGpu } from './gpu.js'
import { still } from './motion.js'

/** Une fois la page peinte : ouvrir la carte graphique prend du temps, le texte passe d'abord */
const afterPaint = (fn) => requestAnimationFrame(() => setTimeout(fn))
const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 60))
const waiting = new Set()
/** Prépare d'avance, une par une et aux moments creux, les toiles WebGL que le visiteur n'a pas encore atteintes */
export function warmUp() {
  idle(() => {
    const [prepare] = waiting
    if (!prepare) return
    prepare()
    warmUp()
  })
}

function clear(ctx, view) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
  ctx.globalAlpha = 1
  ctx.clearRect(0, 0, view.w, view.h)
}

/**
 * Toile de dessin d'une forme : nette sur tous les écrans, préparée seulement quand on en
 * approche, dessinée quand elle est visible, et au repos dès que `draw` ne demande plus d'image.
 *
 * `draw(pen, view)` renvoie true pour être rappelée à l'image suivante.
 * `open(canvas)` donne ce qui dessine : un contexte 2D, ou tout objet avec dispose() quand `gpu` est vrai.
 * Si cet objet a une promesse `ready`, la toile reste vide jusqu'à ce qu'elle soit tenue et remise à null.
 * `begin(pen, view)` prépare chaque image ; en 2D, elle efface la toile.
 * `resized(view, pen)` prépare ce qui dépend de la taille ; refit() la redemande quand le contenu change.
 * En mouvement réduit, et sans carte graphique, une seule image fixe est dessinée (`view.still`).
 * `every(view)` espace les images d'une animation lente (ms) ; wake() redessine toujours aussitôt.
 * `repaint` : valeurs (teintes, langue…) dont le changement demande un nouveau dessin.
 */
export function useCanvas(
  canvas,
  draw,
  { open = (el) => el.getContext('2d'), begin = clear, gpu = false, maxDpr = 2, margin = '60px 0px', every = () => 0, resized = null, repaint = [] } = {},
) {
  const view = { w: 0, h: 0, dpr: 1, now: 0, dt: 0, still: false }
  let pen = null
  let raf = 0
  let last = 0
  let tick = 0
  let asked = true
  let visible = false
  let stale = true
  let opening = false
  let intersection = null
  let size = null

  /* Une carte graphique à la peine reçoit moins de pixels, jamais moins qu'un écran ordinaire */
  let quality = 1
  let slow = 0
  function struggles(now) {
    const gap = now - tick
    tick = now
    if (!gpu || gap > 400) return false
    slow = gap > 23 ? slow + 1 : Math.max(0, slow - 0.4)
    if (slow < 26 || view.dpr <= 1) return false
    slow = 0
    quality *= 0.78
    return true
  }

  function frame(now) {
    raf = 0
    if (!pen || pen.ready || !view.w || !view.h) return
    if (struggles(now)) return fit()
    if (!asked && now - last < every(view) - 4) {
      raf = requestAnimationFrame(frame)
      return
    }
    asked = false
    view.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    view.now = now
    view.still = still.value || (gpu && !hasGpu())
    last = now
    begin(pen, view)
    const more = draw(pen, view)
    if (more && visible && !view.still) raf = requestAnimationFrame(frame)
    else last = 0
  }
  function wake() {
    asked = true
    if (!raf && visible) raf = requestAnimationFrame(frame)
  }
  /** Met la toile à sa taille, l'ouvre au besoin, et redessine aussitôt : redimensionner vide la toile */
  function fit() {
    const el = canvas.value
    if (!el || !view.w || !view.h) return
    stale = false
    const own = window.devicePixelRatio || 1
    view.dpr = Math.max(Math.min(1, own), Math.min(maxDpr, own) * quality)
    el.width = Math.round(view.w * view.dpr)
    el.height = Math.round(view.h * view.dpr)
    if (!pen) {
      if (opening) return
      opening = true
      const start = () => {
        opening = false
        if (canvas.value !== el) return
        pen = open(el)
        pen?.ready?.then(refit)
        if (pen && !pen.ready) fit()
      }
      return gpu ? afterPaint(start) : start()
    }
    if (pen.ready) return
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
  /** Le navigateur peut reprendre la carte graphique : la toile est rouverte quand il la rend */
  function lost(event) {
    event.preventDefault()
    cancelAnimationFrame(raf)
    raf = 0
    pen = null
  }

  onMounted(() => {
    const el = canvas.value
    if (gpu) {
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
    if (!gpu || !el) return
    el.removeEventListener('webglcontextlost', lost)
    el.removeEventListener('webglcontextrestored', refit)
    pen?.dispose()
  })
  watch([still, ...repaint], wake)

  return { view, wake, refit, pen: () => pen }
}
