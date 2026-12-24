import { onBeforeUnmount, onMounted, watch } from 'vue'
import { ink } from './inks.js'
import { still } from './motion.js'

/**
 * Toile de dessin d'une forme : nette sur tous les écrans, dessinée seulement
 * quand elle est visible, et au repos dès que `draw` ne demande plus d'image.
 *
 * `draw(ctx, view)` renvoie true pour être rappelée à l'image suivante.
 * En mouvement réduit (`view.still`), une seule image fixe est dessinée.
 * `every` espace les images d'une animation lente (ms) ; wake() redessine toujours aussitôt.
 */
export function useCanvas(canvas, draw, { maxDpr = 2, margin = '60px 0px', every = 0, resized = null } = {}) {
  const view = { w: 0, h: 0, dpr: 1, now: 0, dt: 0, still: false }
  let raf = 0
  let last = 0
  let asked = true
  let visible = false
  let intersection = null
  let size = null

  function frame(now) {
    raf = 0
    const el = canvas.value
    if (!el || !view.w || !view.h) return
    if (!asked && now - last < every) {
      raf = requestAnimationFrame(frame)
      return
    }
    asked = false
    view.dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
    view.now = now
    view.still = still.value
    last = now
    const ctx = el.getContext('2d')
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, view.w, view.h)
    const more = draw(ctx, view)
    if (more && visible && !view.still) raf = requestAnimationFrame(frame)
    else last = 0
  }
  function wake() {
    asked = true
    if (!raf && visible) raf = requestAnimationFrame(frame)
  }
  function fit() {
    const el = canvas.value
    if (!el) return
    const w = el.clientWidth
    const h = el.clientHeight
    const dpr = Math.min(maxDpr, window.devicePixelRatio || 1)
    if (w === view.w && h === view.h && dpr === view.dpr) return
    Object.assign(view, { w, h, dpr })
    el.width = Math.round(w * dpr)
    el.height = Math.round(h * dpr)
    resized?.(view)
    // Redimensionner vide la toile : on redessine sans attendre l'image suivante.
    cancelAnimationFrame(raf)
    raf = 0
    asked = true
    if (visible) frame(performance.now())
  }

  onMounted(() => {
    fit()
    size = new ResizeObserver(fit)
    size.observe(canvas.value)
    intersection = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) wake()
      },
      { rootMargin: margin },
    )
    intersection.observe(canvas.value)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    size?.disconnect()
    intersection?.disconnect()
  })
  watch([ink, still], wake)

  return { view, wake, isVisible: () => visible }
}

/** Ajoute une pastille au tracé en cours : on remplit ensuite toutes les pastilles d'un coup */
export function dot(ctx, x, y, r) {
  if (r < 0.2) return
  ctx.moveTo(x + r, y)
  ctx.arc(x, y, r, 0, Math.PI * 2)
}
