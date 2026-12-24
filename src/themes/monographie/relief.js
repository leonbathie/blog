import { noise } from '../../core/math.js'

/**
 * Les bas-reliefs du livre. Un relief donne, pour chaque point d'une plaque, sa hauteur (canal 0,
 * d'environ 0 à 1,5) et sa teinte (canal 1, de 0 clair à 1 foncé). burin.js en tire une gravure :
 * aucune planche n'est une image, toutes sont calculées dans la page.
 *
 *   relief = { w, h, data: Float32Array(w × h × 2) }
 *
 * Ce fichier tourne dans un fil séparé (sculptor.js) ; les pages passent par workshop.js.
 */
export const W = 360
export const H = 270

/** Arrondi d'une tranche : 0 au bord, 1 à `round` points du bord et au-delà */
const bevel = (distance, round) => Math.sin((Math.min(1, distance / round) * Math.PI) / 2)

/**
 * Distance exacte de chaque point d'une forme à son bord, en points.
 * (Felzenszwalb et Huttenlocher : une parabole par point, d'abord en colonnes, puis en rangs.)
 */
function depth(ink, w, h) {
  const FAR = 1e12
  const n = Math.max(w, h)
  const out = new Float64Array(w * h)
  const line = new Float64Array(n)
  const done = new Float64Array(n)
  const seat = new Int32Array(n)
  const edge = new Float64Array(n + 1)
  const meet = (q, k) => (line[q] + q * q - line[seat[k]] - seat[k] ** 2) / (2 * (q - seat[k]))
  const pass = (count) => {
    let k = 0
    seat[0] = 0
    edge[0] = -FAR
    edge[1] = FAR
    for (let q = 1; q < count; q++) {
      let s = meet(q, k)
      while (s <= edge[k]) s = meet(q, --k)
      seat[++k] = q
      edge[k] = s
      edge[k + 1] = FAR
    }
    k = 0
    for (let q = 0; q < count; q++) {
      while (edge[k + 1] < q) k++
      done[q] = (q - seat[k]) ** 2 + line[seat[k]]
    }
  }
  for (let i = 0; i < w * h; i++) out[i] = ink[i] > 127 ? FAR : 0
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) line[y] = out[y * w + x]
    pass(h)
    for (let y = 0; y < h; y++) out[y * w + x] = done[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) line[x] = out[y * w + x]
    pass(w)
    for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(done[x])
  }
  return out
}

/** Une toile de travail, jamais affichée */
export function sketch(w, h) {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  return ctx
}
/** Couverture de chaque point d'une toile de travail, de 0 à 255 */
export function inkOf(ctx, w, h) {
  const px = ctx.getImageData(0, 0, w, h).data
  const ink = new Uint8Array(w * h)
  for (let i = 0; i < ink.length; i++) ink[i] = px[i * 4 + 3]
  return ink
}

/** Adoucit les arêtes : une pente cassée net casserait aussi les lignes */
function soften(z, w, h, passes = 2) {
  let from = z
  for (let pass = 0; pass < passes; pass++) {
    const to = new Float32Array(from)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        to[i] =
          (from[i] * 4 +
            (from[i - 1] + from[i + 1] + from[i - w] + from[i + w]) * 2 +
            from[i - w - 1] +
            from[i - w + 1] +
            from[i + w - 1] +
            from[i + w + 1]) /
          16
      }
    }
    from = to
  }
  return from
}

function pack(z, w, h, tint = null) {
  const data = new Float32Array(w * h * 2)
  for (let i = 0; i < w * h; i++) {
    data[i * 2] = z[i]
    if (tint) data[i * 2 + 1] = tint(i)
  }
  return { w, h, data }
}

/**
 * Sculpte un objet : `build(kit)` pose des volumes sur la plaque, du fond vers l'avant.
 * Coordonnées en points, l'origine en haut à gauche ; `top` et `base` sont des hauteurs.
 */
export function sculpt(build, w = W, h = H) {
  const z = new Float32Array(w * h)
  /** Repasse chaque point du rectangle : fn(x, y, hauteur) → hauteur */
  function each(x0, y0, x1, y1, fn) {
    for (let y = Math.max(0, y0 | 0); y < Math.min(h, y1); y++) {
      for (let x = Math.max(0, x0 | 0); x < Math.min(w, x1); x++) {
        const i = y * w + x
        z[i] = fn(x, y, z[i])
      }
    }
  }
  /** Réunit deux volumes ; `k` > 0 fond l'un dans l'autre, sans arête */
  function join(a, b, k) {
    if (!k) return Math.max(a, b)
    const e = Math.max(0, k - Math.abs(a - b)) / k
    return Math.max(a, b) + e * e * k * 0.25
  }
  build({
    w,
    h,
    each,
    /** Ellipsoïde de demi-axes a et b, tourné de `turn` */
    egg(cx, cy, a, b, top, { turn = 0, melt = 0, base = 0 } = {}) {
      const [c, s, r] = [Math.cos(turn), Math.sin(turn), Math.max(a, b)]
      each(cx - r, cy - r, cx + r + 1, cy + r + 1, (x, y, z) => {
        const u = ((x - cx) * c + (y - cy) * s) / a
        const v = ((y - cy) * c - (x - cx) * s) / b
        const d = u * u + v * v
        return d < 1 ? join(z, base + top * Math.sqrt(1 - d), melt) : z
      })
    },
    /** Pièce tournée autour de l'axe [x0, y0] → [x1, y1] ; radius(t) est son rayon, t de 0 à 1 */
    lathe([x0, y0], [x1, y1], radius, top, { melt = 0, base = 0 } = {}) {
      const length = Math.hypot(x1 - x0, y1 - y0)
      const [ux, uy] = [(x1 - x0) / length, (y1 - y0) / length]
      let R = 0
      for (let t = 0; t <= 1; t += 0.02) R = Math.max(R, radius(t))
      each(Math.min(x0, x1) - R, Math.min(y0, y1) - R, Math.max(x0, x1) + R + 1, Math.max(y0, y1) + R + 1, (x, y, z) => {
        const t = ((x - x0) * ux + (y - y0) * uy) / length
        if (t < 0 || t > 1) return z
        const r = radius(t)
        const d = Math.abs((x - x0) * uy - (y - y0) * ux)
        return d < r ? join(z, base + top * Math.sqrt(1 - (d / r) ** 2) * (r / R), melt) : z
      })
    },
    /** Dalle aux coins et aux bords arrondis */
    slab(x0, y0, x1, y1, corner, round, top, base = 0) {
      const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
      const [a, b] = [(x1 - x0) / 2 - corner, (y1 - y0) / 2 - corner]
      each(x0, y0, x1 + 1, y1 + 1, (x, y, z) => {
        const u = Math.abs(x - cx) - a
        const v = Math.abs(y - cy) - b
        const d = corner - Math.hypot(Math.max(u, 0), Math.max(v, 0)) - Math.min(Math.max(u, v), 0)
        return d > 0 ? Math.max(z, base + top * bevel(d, round)) : z
      })
    },
    /** Anneau de rayon R et d'épaisseur r */
    ring(cx, cy, R, r, top, base = 0) {
      each(cx - R - r, cy - R - r, cx + R + r + 1, cy + R + r + 1, (x, y, z) => {
        const d = Math.abs(Math.hypot(x - cx, y - cy) - R)
        return d < r ? Math.max(z, base + top * Math.sqrt(1 - (d / r) ** 2)) : z
      })
    },
    /** Ajoute une hauteur à toute la plaque */
    add(fn) {
      each(0, 0, w, h, (x, y, z) => z + fn(x, y, z))
    },
    /** Forme bombée sur `round` points, ajoutée au relief : draw(ctx) la dessine, ou bien c'est déjà de l'encre (inkOf) */
    press(draw, round, top) {
      let ink = draw
      if (typeof draw === 'function') {
        const ctx = sketch(w, h)
        draw(ctx)
        ink = inkOf(ctx, w, h)
      }
      const d = depth(ink, w, h)
      for (let i = 0; i < w * h; i++) if (ink[i] > 127) z[i] += top * bevel(d[i], round)
    },
  })
  return pack(soften(z, w, h), w, h)
}

/**
 * Dessine des lettres centrées dans un cadre de w × h points, aussi grandes que possible : { ink, size }.
 * `font` est une police CSS où $ tient la place de la taille ; `fit` limite leur hauteur.
 */
export function typeSet(lines, { w, h, font, fit = 0.72, leading = 0.92 }) {
  const ctx = sketch(w, h)
  ctx.font = font.replace('$', 200)
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width)) / 200
  const size = Math.min((w * 0.94) / widest, (h * fit) / (lines.length * leading))
  ctx.font = font.replace('$', size)
  ctx.textAlign = 'center'
  lines.forEach((line, i) => {
    const y = h / 2 + size * (0.33 + (i - (lines.length - 1) / 2) * leading)
    ctx.fillText(line, w / 2, y)
    if (!line.startsWith('\u2212')) return
    // Le signe moins d'une didone n'est qu'un cheveu : on lui donne le poids des chiffres
    const wide = ctx.measureText('\u2212').width
    ctx.fillRect(w / 2 - ctx.measureText(line).width / 2 + wide * 0.08, y - size * 0.37, wide * 0.78, size * 0.11)
  })
  return { ink: inkOf(ctx, w, h), size }
}

/** Met des lettres en relief, bombées sur `round` points */
export function emboss({ ink, w, h, round }) {
  const d = depth(ink, w, h)
  const z = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) if (ink[i] > 127) z[i] = bevel(d[i], round)
  return pack(soften(z, w, h), w, h, (i) => ink[i] / 255)
}

/** Une image devient un relief : ses parties claires montent, ses parties sombres se chargent d'encre */
export async function picture({ src, w, h, gamma = 0.8, bump = 0.5, focus = [0.5, 0.5] }) {
  const image = await createImageBitmap(await (await fetch(src)).blob())
  const ctx = sketch(w, h)
  const scale = Math.max(w / image.width, h / image.height)
  const [iw, ih] = [image.width * scale, image.height * scale]
  ctx.drawImage(image, (w - iw) * focus[0], (h - ih) * focus[1], iw, ih)
  image.close()
  const px = ctx.getImageData(0, 0, w, h).data
  const light = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) light[i] = (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255
  const tints = Float32Array.from({ length: 256 }, (_, i) => 1 - (i / 255) ** gamma)
  const z = soften(light, w, h, 1)
  for (let i = 0; i < w * h; i++) z[i] *= bump
  return pack(z, w, h, (i) => tints[Math.round(light[i] * 255)])
}

/** Grain régulier, le même à chaque visite : le bruit qui cache une clé (Laboratoire, fig. 4) */
export function grain(side = 128) {
  const z = new Float32Array(side * side)
  for (let i = 0; i < z.length; i++) z[i] = noise(i * 7 + 3) + noise(i * 13 + 5) - 1
  return { ...pack(z, side, side), repeat: true }
}
