import { LIT, OVER, SHEET, linear } from './cloth.js'
import { clamp, noise } from './motion.js'

/**
 * Le métier de secours, pour les machines sans carte graphique : mêmes appels que cloth.js,
 * mais l'étoffe est posée à plat, sans plis ni ondes. Les croisements sont des cases d'une
 * planche peinte d'avance : une colonne par couleur, un rang par façon de passer.
 */
const WAYS = 8 // bits : 1 trame dessus, 2 le fil arrivait déjà dessus, 4 il y reste

const blank = (width, height) => Object.assign(document.createElement('canvas'), { width, height })

function paint(colors, side) {
  const canvas = blank(colors.length * side, WAYS * side)
  const ctx = canvas.getContext('2d')
  /** Ombre (< 0) ou lumière (> 0) en dégradé, en travers du fil ou dans sa longueur ; un fil très fin en a moins */
  const shade = (across, stops) => {
    ctx.fillStyle = ctx.createLinearGradient(0, 0, across ? 0 : side, across ? side : 0)
    const force = clamp(side / 9, 0.42, 1)
    for (const [at, k] of stops) ctx.fillStyle.addColorStop(at, k > 0 ? `rgb(255 255 255 / ${k})` : `rgb(0 0 0 / ${-k * force})`)
    ctx.fillRect(0, 0, side, side)
  }
  colors.forEach((color, c) => {
    for (let way = 0; way < WAYS; way++) {
      ctx.setTransform(1, 0, 0, 1, c * side, way * side)
      if (!(way & 1)) ctx.transform(0, 1, 1, 0, 0, 0) // un fil de chaîne : le même, debout
      ctx.fillStyle = color
      ctx.fillRect(0, 0, side, side)
      shade(true, [[0, -0.78], [0.14, -0.28], [0.36, 0.12], [0.6, -0.04], [0.88, -0.44], [1, -0.84]])
      // Le bout du fil plonge sous son voisin
      if (!(way & 2)) shade(false, [[0, -0.62], [0.34, 0]])
      if (!(way & 4)) shade(false, [[0.66, 0], [1, -0.62]])
    }
  })
  return canvas
}

export function createChart(canvas) {
  const ctx = canvas.getContext('2d')
  let card = null
  let colors = null
  let pale = []
  let sheets = new Map() // planche par taille de case
  let pressed = new WeakMap() // étoffe déjà peinte, par carte
  let letters = null // [blanc sur noir, noir sur blanc]

  function sheet(side) {
    if (!sheets.has(side)) sheets.set(side, paint(colors, side))
    return sheets.get(side)
  }
  /** Case de la planche pour un croisement : [couleur, façon de passer] */
  function spot(x, y) {
    const { cols, rows, data } = card
    const at = (y * cols + x) * 4
    const over = data[at + 2] & OVER
    const goes = (by) => {
      const [i, j] = over ? [clamp(x + by, 0, cols - 1), y] : [x, clamp(y + by, 0, rows - 1)]
      return (data[(j * cols + i) * 4 + 2] & OVER) === over
    }
    return [data[at + 2] & LIT ? 7 : data[at + over], over | (goes(-1) && 2) | (goes(1) && 4)]
  }
  function press(side) {
    const done = pressed.get(card)
    if (done?.side === side) return done.cloth
    const cloth = blank(card.cols * side, card.rows * side)
    const pen = cloth.getContext('2d')
    const tiles = sheet(side)
    for (let y = 0; y < card.rows; y++) {
      for (let x = 0; x < card.cols; x++) {
        const [c, way] = spot(x, y)
        pen.drawImage(tiles, c * side, way * side, side, side, x * side, y * side, side, side)
      }
    }
    pressed.set(card, { side, cloth })
    return cloth
  }

  return {
    canvas,
    setCells: (next) => (card = next),
    setLetters(source) {
      const negative = blank(source.width, source.height)
      const pen = negative.getContext('2d')
      pen.drawImage(source, 0, 0)
      pen.globalCompositeOperation = 'difference'
      pen.fillStyle = '#fff'
      pen.fillRect(0, 0, negative.width, negative.height)
      letters = [source, negative]
    },
    setWaves() {},
    setPalette(next) {
      if (next === colors) return
      colors = next
      pale = colors.map((hex) => linear(hex).reduce((sum, v, i) => sum + v * [0.3, 0.55, 0.15][i], 0) > 0.2)
      sheets = new Map()
      pressed = new WeakMap()
    },
    clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    },
    /** Mêmes options que cloth.draw() ; celles qui font bouger l'étoffe sont ignorées */
    draw({ box = [0, 0, canvas.width, canvas.height], thread, focus, origin, woven = 1e6, fringe = 0, strip = 0, calm = [0, 0], ink = 0 }) {
      const { cols, rows, data } = card
      const [left, top] = [focus[0] - origin[0] * thread, focus[1] - origin[1] * thread]
      const done = clamp(Math.floor(woven), 0, rows)
      const side = Math.max(2, Math.round(thread))
      ctx.save()
      ctx.beginPath()
      ctx.rect(...box)
      ctx.clip()

      // La chaîne nue : rangs pas encore tissés, et franges
      for (let x = 0; x < cols && done < rows + fringe; x++) {
        const end = rows + fringe * (0.62 + 0.38 * noise(x))
        ctx.fillStyle = colors[data[(rows * cols + x) * 4]]
        ctx.fillRect(left + (x + 0.2) * thread, top + done * thread, 0.6 * thread, (end - done) * thread)
        ctx.fillStyle = 'rgb(0 0 0 / 0.34)'
        ctx.fillRect(left + (x + 0.5) * thread, top + done * thread, 0.3 * thread, (end - done) * thread)
      }

      if (ink && thread > ink) {
        // De près : croisement par croisement, avec les lettres
        const at = (v, from) => Math.max(0, Math.floor((v - from) / thread))
        const right = Math.min(cols, at(box[0] + box[2], left) + 1)
        const low = Math.min(done, at(box[1] + box[3], top) + 1)
        for (let y = at(box[1], top); y < low; y++) {
          for (let x = at(box[0], left); x < right; x++) {
            const [px, py] = [Math.round(left + x * thread), Math.round(top + y * thread)]
            const to = [px, py, Math.round(left + (x + 1) * thread) - px, Math.round(top + (y + 1) * thread) - py]
            const [c, way] = spot(x, y)
            ctx.drawImage(sheet(side), c * side, way * side, side, side, ...to)
            const letter = data[(y * cols + x) * 4 + 3]
            if (!letter || !letters) continue
            ctx.globalCompositeOperation = pale[c] ? 'multiply' : 'screen'
            ctx.drawImage(letters[+pale[c]], (letter % 16) * SHEET, (letter >> 4) * SHEET, SHEET, SHEET, ...to)
            ctx.globalCompositeOperation = 'source-over'
          }
        }
      } else if (done) {
        ctx.drawImage(press(side), 0, 0, cols * side, done * side, left, top, cols * thread, done * thread)
      }

      // Coutures entre les bandes : un creux, et un point de surjet tous les trois rangs
      ctx.strokeStyle = colors[1]
      ctx.lineWidth = 0.44 * thread
      ctx.lineCap = 'round'
      for (let edge = strip; strip && edge < cols - strip / 2; edge += strip) {
        ctx.beginPath()
        for (let y = 0; y + 2 < done; y += 3) {
          const quiet = y + 2 > calm[0] && y + 1 < calm[1]
          ctx.fillStyle = quiet ? 'rgb(0 0 0 / 0.1)' : 'rgb(0 0 0 / 0.5)'
          ctx.fillRect(left + (edge - 0.4) * thread, top + y * thread, 0.8 * thread, 3 * thread)
          if (quiet) continue
          ctx.moveTo(left + (edge - 0.86) * thread, top + (y + 0.95) * thread)
          ctx.lineTo(left + (edge + 0.86) * thread, top + (y + 2.05) * thread)
        }
        ctx.stroke()
      }
      ctx.restore()
    },
    dispose() {},
  }
}
