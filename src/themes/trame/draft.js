import { LIT, OVER, RAISED, SHEET } from './cloth.js'
import { plain, wordsOf } from './words.js'

/**
 * La mise en carte : le dessin d'un tissu sur papier quadrillé, avant de le tisser.
 * Ici elle est calculée. Les croisements portent les lettres des articles, dans l'ordre,
 * et chaque bloc de motif vient d'une lettre d'un titre.
 *
 * Une carte est { cols, rows, data } : quatre octets par croisement, voir cloth.js.
 */
export const STRIP = 29 // colonnes d'une bande
const BLOCK = 15 // rangs d'un motif
const FACE = 'Ojuju, sans-serif'

/* ---------- Motifs ---------- */

/** Lettres d'un titre, de a à z seulement : elles choisissent les motifs */
const spell = (text) => plain(text).replace(/[^a-z]/g, '') || 'a'

/** Rang d'une de ces lettres dans l'alphabet, 1 à 26 */
const rank = (letter) => letter.charCodeAt(0) - 96

const RINGS = [
  (u, v) => u + v,
  (u, v) => Math.abs(u - v),
  (u, v) => Math.max(u, v),
  (u, v) => u ^ v,
  (u, v) => u + (v >> 1),
]

/**
 * Motif d'une lettre. Son rang s'écrit sur cinq bits : chaque bit dit si un anneau du
 * motif passe dessus (1) ou dessous (0). `u` et `v` sont les distances au centre.
 */
const motif = (letter, u, v) => (rank(letter) >> (RINGS[rank(letter) % 5](u, v) % 5)) & 1

/** Coloris : fond, chaîne (motif de quatre fils), motif, filet ; rangs dans la palette des bains */
export const WAYS = [
  { ground: 0, warp: [0, 0, 2, 0], pick: 1, trim: 4 },
  { ground: 2, warp: [2, 3, 2, 2], pick: 1, trim: 0 },
  { ground: 6, warp: [6, 6, 0, 6], pick: 4, trim: 1 },
  { ground: 0, warp: [0, 3, 0, 1], pick: 3, trim: 5 },
  { ground: 1, warp: [1, 1, 3, 1], pick: 2, trim: 5 },
  { ground: 0, warp: [0, 2, 0, 0], pick: 1, trim: 4 },
  { ground: 2, warp: [2, 2, 0, 2], pick: 3, trim: 1 },
]
export const wayOf = (n) => WAYS[((n % WAYS.length) + WAYS.length) % WAYS.length]

/** Croisement d'une bande en (x, y) : [chaîne, trame, bits]. `n` décale les blocs d'une bande à l'autre. */
function cross(x, y, { way, title, n }) {
  const block = Math.floor(y / BLOCK)
  const row = y - block * BLOCK
  // Bloc rayé : la chaîne domine, la trame ne la retient qu'un fil sur quatre
  if ((n + block) % 2) return [way.warp[(x >> 1) % 4], way.ground, (x + 2 * y) % 4 ? 0 : OVER]
  if (row === 0 || row === BLOCK - 1) return [way.ground, way.trim, OVER]
  const u = Math.abs(x - (STRIP - 1) / 2) >> 1
  const v = Math.abs(row - (BLOCK - 1) / 2) >> 1
  if (motif(title[(block + n * 3) % title.length], u, v)) return [way.ground, way.pick, OVER]
  return [way.ground, way.ground, (x + y) & 1 ? OVER : 0]
}

/* ---------- Lettres ---------- */

let waiting = null
/** Attend la police des lettres dans ses deux graisses (et la feuille de style qui l'annonce), 2,5 s au plus */
export function inked() {
  waiting ??= (async () => {
    const limit = performance.now() + 2500
    while (performance.now() < limit) {
      const faces = await Promise.all([700, 800].map((weight) => document.fonts.load(`${weight} 40px ${FACE}`, 'AÉƁŋ'))).catch(() => [])
      if (faces.length && faces.every((found) => found.length)) return
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
  })()
  return waiting
}

let sheet = null
/** Planche de lettres commune à tous les métiers : une case par caractère rencontré dans les articles */
export function letters() {
  if (sheet) return sheet
  const canvas = document.createElement('canvas')
  canvas.width = 16 * SHEET
  canvas.height = 8 * SHEET
  const ctx = canvas.getContext('2d')
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = `700 ${SHEET * 0.77}px ${FACE}`
  const index = new Map([[' ', 0]])
  sheet = {
    canvas,
    /** Nombre de lettres dessinées : s'il change, la planche est à renvoyer à la carte graphique */
    size: () => index.size,
    id(char) {
      if (index.has(char)) return index.get(char)
      if (index.size > 127) return 0
      const n = index.size
      index.set(char, n)
      const wide = ctx.measureText(char).width
      ctx.setTransform(Math.min(1, (SHEET * 0.81) / wide), 0, 0, 1, ((n % 16) + 0.5) * SHEET, (Math.floor(n / 16) + 0.77) * SHEET)
      ctx.fillText(char, 0, 0)
      return n
    },
  }
  return sheet
}

const streams = new WeakMap()
/** Texte d'un article, un caractère par croisement : { chars, word (rang du mot de chaque caractère), words } */
function streamOf(article) {
  if (!streams.has(article)) {
    const words = wordsOf(article)
    const chars = []
    const word = []
    words.forEach(({ text, kind }, i) => {
      if (kind !== 'word' && kind !== 'title') return
      for (const char of `${text.toUpperCase()} `) {
        chars.push(char)
        word.push(i)
      }
    })
    streams.set(article, { chars, word, words })
  }
  return streams.get(article)
}

/** Caractères d'un article qui appartiennent à un mot contenant `needle` (déjà passé par plain()) */
export function lettersWith(article, needle) {
  const { word, words, chars } = streamOf(article)
  const found = new Set()
  word.forEach((w, i) => chars[i] !== ' ' && words[w].key.includes(needle) && found.add(i))
  return found
}

/* ---------- Broché : un texte réduit à la grille des fils ---------- */

/** → { mask, from, to } : 1 là où le fil broché passe dessus, et les rangs occupés */
function emboss(lines, cols, rows, { width = 0.9, height = 0.6, middle = 0.5 } = {}) {
  const k = 4
  const canvas = document.createElement('canvas')
  canvas.width = cols * k
  canvas.height = rows * k
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.font = `800 100px ${FACE}`
  const spans = lines.map((line) => {
    const box = ctx.measureText(line)
    return { left: box.actualBoundingBoxLeft, wide: box.actualBoundingBoxLeft + box.actualBoundingBoxRight }
  })
  const [CAP, LEAD] = [0.72, 0.88]
  const size = Math.min((cols * width * 100) / Math.max(...spans.map((s) => s.wide)), (rows * height) / (CAP + LEAD * (lines.length - 1)))
  ctx.font = `800 ${size * k}px ${FACE}`
  const top = rows * middle - (size * (CAP + LEAD * (lines.length - 1))) / 2
  lines.forEach((line, i) => {
    const { left, wide } = spans[i]
    ctx.fillText(line, ((cols - (wide * size) / 100) / 2 + (left * size) / 100) * k, (top + size * (CAP + i * LEAD)) * k)
  })
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const mask = new Uint8Array(cols * rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let sum = 0
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) sum += data[((y * k + j) * cols * k + x * k + i) * 4 + 3]
      mask[y * cols + x] = sum > 127 * k * k ? 1 : 0
    }
  }
  return { mask, from: Math.floor(top), to: Math.ceil(top + size * (CAP + LEAD * (lines.length - 1))) }
}

/* ---------- Cartes ---------- */

function blank(cols, rows) {
  const data = new Uint8Array(cols * (rows + 1) * 4)
  return {
    cols,
    rows,
    data,
    put: (x, y, warp, weft, flags, letter = 0) => data.set([warp, weft, flags, letter], (y * cols + x) * 4),
  }
}

/**
 * L'étoffe de l'accueil : une bande par article, cousues côte à côte, et le nom broché au milieu.
 * `lit` : un ensemble de caractères trouvés par bande. → carte + { strips, calm, target }
 */
export function compose({ articles, cols, rows, lines, middle = 0.5, lit = null }) {
  const card = blank(cols, rows)
  const name = emboss(lines, cols, rows, { width: 0.88, middle })
  const calm = [name.from - 5, name.to + 4]
  const strips = Array.from({ length: Math.ceil(cols / STRIP) }, (_, n) => {
    const article = articles[n % articles.length]
    const stream = streamOf(article)
    const found = lit?.[n % articles.length]
    // La bande commence au début de l'article, ou un peu avant le premier mot trouvé
    let start = n < articles.length ? 0 : STRIP * rows
    if (found?.size) {
      const first = Math.min(...found)
      if (first > STRIP * rows * 0.8) start = (Math.floor(first / STRIP) - Math.floor(rows * 0.12)) * STRIP
    }
    return { article, stream, start, found, title: spell(article.title), way: wayOf(n), n }
  })
  const sheet = letters()
  for (let x = 0; x < cols; x++) {
    const strip = strips[Math.floor(x / STRIP)]
    const sx = x % STRIP
    const { chars } = strip.stream
    for (let y = 0; y < rows; y++) {
      const at = (strip.start + y * STRIP + sx) % chars.length
      let [warp, weft, flags] = cross(sx, y, strip)
      if (y === calm[0] || y === calm[1]) [warp, weft, flags] = [strip.way.ground, strip.way.trim, OVER]
      else if (y > calm[0] && y < calm[1]) [warp, weft, flags] = name.mask[y * cols + x] ? [0, 1, OVER | RAISED] : [0, strip.n % 2 ? 0 : 6, (x + y) & 1 ? OVER : 0]
      if (strip.found?.has(at)) flags |= LIT
      card.put(x, y, warp, weft, flags, sheet.id(chars[at]))
    }
    card.put(x, rows, strip.way.warp[(sx >> 1) % 4], 0, 0)
  }
  return { ...card, strips, calm, target: aim(card, name, strips) }
}

/** Où plonger : un croisement broché, sans lettre, entouré de broché, le plus près du centre */
function aim({ cols, rows, data }, { mask }, strips) {
  let best = [Math.floor(cols / 2), Math.floor(rows / 2)]
  let gap = Infinity
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 3; x < cols - 3; x++) {
      const i = y * cols + x
      if (!mask[i] || !mask[i - 2] || !mask[i + 2] || !mask[i - cols] || !mask[i + cols] || data[i * 4 + 3]) continue
      if (x % STRIP < 3 || x % STRIP > STRIP - 4) continue
      const d = Math.hypot(x - cols / 2, y - rows / 2)
      if (d < gap) [gap, best] = [d, [x, y]]
    }
  }
  return { x: best[0], y: best[1], strip: strips[Math.floor(best[0] / STRIP)] }
}

/** La bande d'un article, seule : `n` est son rang, le même que dans l'étoffe de l'accueil */
export function strand(article, n, rows) {
  const card = blank(STRIP, rows)
  const { chars } = streamOf(article)
  const strip = { way: wayOf(n), title: spell(article.title), n }
  const sheet = letters()
  for (let x = 0; x < STRIP; x++) {
    for (let y = 0; y < rows; y++) card.put(x, y, ...cross(x, y, strip), sheet.id(chars[(y * STRIP + x) % chars.length]))
    card.put(x, rows, strip.way.warp[(x >> 1) % 4], 0, 0)
  }
  return card
}

/** Une bande en plusieurs morceaux cousus bout à bout : [{ text, rows, way }] */
export function banner(parts) {
  const card = blank(
    STRIP,
    parts.reduce((sum, part) => sum + part.rows, 0),
  )
  let top = 0
  for (const { text, rows, way } of parts) {
    const strip = { way, title: spell(text), n: 0 }
    for (let x = 0; x < STRIP; x++) for (let y = 0; y < rows; y++) card.put(x, top + y, ...cross(x, y, strip))
    top += rows
  }
  const last = parts.at(-1).way
  for (let x = 0; x < STRIP; x++) card.put(x, card.rows, last.warp[(x >> 1) % 4], 0, 0)
  return card
}

/** Un carré de tissu pour un nom : ses lettres, écrites en binaire, se lisent du centre vers le bord */
export function patch(name, cols, rows, way) {
  const card = blank(cols, rows)
  const word = spell(name)
  const bits = [...word].flatMap((letter) => [4, 3, 2, 1, 0].map((b) => (rank(letter) >> b) & 1))
  const ring = RINGS[[0, 0, 1, 2, 0, 3][rank(word) % 6]]
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const edge = Math.min(x, y, cols - 1 - x, rows - 1 - y)
      const u = Math.abs(x - (cols - 1) / 2) >> 1
      const v = Math.abs(y - (rows - 1) / 2) >> 1
      if (edge === 1) card.put(x, y, way.trim, way.trim, y === 1 || y === rows - 2 ? OVER : 0)
      else if (edge > 2 && bits[ring(u, v) % bits.length]) card.put(x, y, way.ground, way.pick, OVER)
      else card.put(x, y, way.ground, way.ground, (x + y) & 1 ? OVER : 0)
    }
    card.put(x, rows, way.ground, 0, 0)
  }
  return card
}

/** Un texte court broché sur fond uni, entre deux filets (chiffres clés) */
export function brocade(text, cols, rows, way) {
  const card = blank(cols, rows)
  // « 3 Langues » tient mieux sur deux lignes ; « −34,2 % » reste entier
  const { mask } = emboss(/[a-z]/i.test(text) ? text.split(' ') : [text], cols, rows, { width: 0.84, height: 0.5 })
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const edge = Math.min(y, rows - 1 - y)
      const comb = edge > 2 && edge < 6 && (x >> 1) % 3 === (edge === 4 ? 0 : 1)
      if (edge === 1 || edge === 7) card.put(x, y, way.ground, way.trim, OVER)
      else if (comb) card.put(x, y, way.ground, way.pick, OVER)
      else if (mask[y * cols + x]) card.put(x, y, way.ground, way.pick, OVER | RAISED)
      else card.put(x, y, way.ground, way.ground, (x + y) & 1 ? OVER : 0)
    }
    card.put(x, rows, way.ground, 0, 0)
  }
  return card
}

/** Une clé en hexadécimal, un bit par croisement : dessus pour 1, dessous pour 0 ; le bas est le reflet du haut */
export function bitwise(hex) {
  const card = blank(hex.length + 2, 10)
  for (let x = 0; x < card.cols; x++) {
    const digit = parseInt(hex[x - 1], 16)
    for (let y = 0; y < card.rows; y++) {
      const depth = y < 5 ? y - 1 : 8 - y
      if (depth < 0) card.put(x, y, 0, 4, OVER)
      else if ((digit >> depth) & 1) card.put(x, y, 0, 1, OVER)
      else card.put(x, y, 0, 0, 0)
    }
    card.put(x, card.rows, 0, 0, 0)
  }
  return card
}

/** Les six teintes d'un bain, de la nuit au coton (rangs dans la palette) */
const RAMP = [6, 0, 2, 3, 8, 1]

/**
 * Une image en tapisserie : à chaque croisement, l'une des six teintes du bain. Entre deux
 * teintes, on alterne les deux fils dans l'ordre d'un satin de huit, sans bandes visibles.
 * `mark` : un disque en fil d'accent, [x, y, rayon] en fractions de l'image.
 */
export function tapestry(image, cols, rows, { focus = [0.5, 0.5], mark = null, gamma = 1 } = {}) {
  const card = blank(cols, rows)
  const canvas = document.createElement('canvas')
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const [iw, ih] = [image.naturalWidth || image.width, image.naturalHeight || image.height]
  const scale = Math.max(cols / iw, rows / ih)
  const [w, h] = [cols / scale, rows / scale]
  const [x0, y0] = [(iw - w) * focus[0], (ih - h) * focus[1]]
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, x0, y0, w, h, 0, 0, cols, rows)
  const { data } = ctx.getImageData(0, 0, cols, rows)
  const light = Float32Array.from({ length: cols * rows }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.55 + data[i * 4 + 2] * 0.15) / 255)
  const sorted = Float32Array.from(light).sort()
  const [low, high] = [0.03, 0.97].map((k) => sorted[Math.floor(k * (sorted.length - 1))])
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const v = Math.min(1, Math.max(0, (light[y * cols + x] - low) / (high - low || 1))) ** gamma
      const tone = v * (RAMP.length - 1)
      const step = Math.min(RAMP.length - 2, Math.floor(tone))
      let color = RAMP[step + (tone - step > (((x * 3 + y) % 8) + 0.5) / 8 ? 1 : 0)]
      if (mark && v > 0.42 && Math.hypot((x / scale + x0) / iw - mark[0], ((y / scale + y0) / ih - mark[1]) * (ih / iw)) < mark[2]) color = 4
      card.put(x, y, color, color, (x + y) & 1 ? OVER : 0)
    }
  }
  for (let x = 0; x < cols; x++) card.put(x, rows, [0, 2, 0, 3][(x >> 1) % 4], 0, 0)
  return card
}

const pictures = new Map()
/** Charge une image une seule fois */
export function picture(src) {
  if (!pictures.has(src)) {
    const image = new Image()
    // La photo vient d'un autre site : sans CORS, la toile refuserait qu'on la relise
    image.crossOrigin = 'anonymous'
    image.src = src
    pictures.set(src, image.decode().then(() => image))
  }
  return pictures.get(src)
}
