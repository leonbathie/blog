/**
 * La même gravure au trait, sur une toile 2D : pour les machines sans carte graphique, et pour
 * les courbes du Laboratoire, qui sont elles aussi faites de lignes.
 */
const { exp, hypot, log, max, min } = Math

/**
 * Un trait dont l'épaisseur change le long du chemin. `points` est une suite x, y, demi-épaisseur,
 * dans l'ordre du tracé ; `ctx.fillStyle` donne l'encre.
 */
export function rule(ctx, points) {
  if (points.length < 6) return
  ctx.beginPath()
  ctx.moveTo(points[0], points[1] - points[2])
  for (let i = 3; i < points.length; i += 3) ctx.lineTo(points[i], points[i + 1] - points[i + 2])
  for (let i = points.length - 3; i >= 0; i -= 3) ctx.lineTo(points[i], points[i + 1] + points[i + 2])
  ctx.closePath()
  ctx.fill()
}

/** Lit un relief au point x, y de la page ; hors de son cadre, le papier est plat */
function reader({ relief, box: [bx, by, bw, bh], feather = 0 }) {
  if (!relief) return () => [0, 0]
  const { w, h, data } = relief
  const ease = (k) => (feather ? min(1, max(0, k / feather)) : 1)
  return (x, y) => {
    const u = (x - bx) / bw
    const v = (y - by) / bh
    if (u <= 0 || v <= 0 || u >= 1 || v >= 1) return [0, 0]
    const i = (min(h - 1, (v * h) | 0) * w + min(w - 1, (u * w) | 0)) * 2
    const edge = ease(u) * ease(1 - u) * ease(v) * ease(1 - v)
    return [data[i] * edge, data[i + 1] * edge]
  }
}

/** Grave une planche en 2D. Mêmes réglages que burin.js, sans lumière mobile ni changement de planche. */
export function etch(ctx, { zone: [zx, zy, zw, zh], pitch = 7, amp = 17, bump = 2.2, base = 0.17, swell = 0.62, tone = 0.24, spread = [0, 0], ink, ...plate }) {
  const read = reader(plate)
  const step = max(2, pitch * 0.5)
  const [lx, ly, lz] = [-0.43, -0.6, 0.68]
  ctx.save()
  ctx.beginPath()
  ctx.rect(zx, zy, zw, zh)
  ctx.clip()
  ctx.fillStyle = ink
  const [from, length] = spread[1] ? spread : [zy + zh, 0]
  const first = Math.floor((zy - Math.abs(amp) * 1.6) / pitch)
  for (let n = first; ; n++) {
    let y = (n + 0.5) * pitch
    let thin = 1
    if (length && y > from) {
      // Les dernières lignes s'espacent, puis s'arrêtent : voir uSpread dans burin.js
      const k = 1 - ((y - from) * 4.2) / length
      if (k <= exp(-4.2)) break
      const far = -log(k) / 4.2
      y = from + far * length
      thin = max(0.45, 1 - 0.88 * far)
      ctx.globalAlpha = min(1, (1 - far) / 0.18)
    }
    if (y - Math.abs(amp) * 1.6 > zy + zh) break
    const points = []
    for (let x = zx; x <= zx + zw + step; x += step) {
      const [guess] = read(x, y)
      const at = y + amp * guess
      const [z, t] = read(x, at)
      const dx = ((read(x + 2, at)[0] - read(x - 2, at)[0]) / 4) * amp * bump
      const dy = ((read(x, at + 2)[0] - read(x, at - 2)[0]) / 4) * amp * bump
      const lit = (lz - dx * lx - dy * ly) / hypot(dx, dy, 1)
      const load = base + swell * min(1, max(-1, (lz - lit) * 1.15)) + tone * t
      points.push(x, y + amp * z, (min(0.94, max(0.05, load)) * pitch * thin) / 2)
    }
    rule(ctx, points)
  }
  ctx.restore()
}

/** Le même outil que burin.js, pour une machine sans carte graphique : une image fixe à la fois */
export function createFlat(canvas) {
  const ctx = canvas.getContext('2d')
  return {
    canvas,
    clear: () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
    draw({ dpr = 1, zone, ...options }) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      etch(ctx, { zone: zone ?? [0, 0, canvas.width / dpr, canvas.height / dpr], ...options })
    },
    dispose() {},
  }
}
