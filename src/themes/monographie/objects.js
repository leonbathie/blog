import { smooth } from '../../core/math.js'
import { H, inkOf, sculpt, sketch, W } from './relief.js'

/**
 * Les objets du livre, sculptés point par point sur une plaque de 360 × 270.
 * Un article dit lequel l'illustre par son champ `icon` ; le Laboratoire et les Projets ont les leurs.
 */
const { abs, atan2, cos, exp, hypot, max, min, PI, sin, sqrt } = Math

/** Contours en longitude et latitude */
const AFRICA = [
  [-5.9, 35.8], [-2, 35.1], [1, 36.5], [5, 36.8], [9.8, 37.3], [11, 36.8], [10.2, 34.3], [11.2, 33.2], [15.2, 32.3], [19, 30.3], [20, 31],
  [20.1, 32.5], [23, 32.6], [25, 31.6], [29, 30.9], [31, 31.5], [32.5, 31.2], [32.6, 29.9], [34, 27.5], [35.5, 24], [37.2, 21], [37.4, 18.8],
  [39.5, 15.5], [42.7, 12.5], [43.3, 11.5], [44.5, 10.4], [47, 11.1], [51.2, 11.9], [50.8, 9.5], [48, 4.5], [44, 1], [41.5, -1.8], [39.5, -4.5],
  [38.8, -6.5], [39.5, -9], [40.5, -11], [40.6, -15], [37, -17.7], [34.8, -20], [35.5, -23.8], [32.8, -25.8], [32.5, -28.5], [30.5, -31],
  [27, -33.5], [22, -34.2], [19.8, -34.8], [18.3, -33.8], [17.2, -29.5], [15, -26.5], [14.5, -22.5], [12, -18], [13.3, -13], [13.7, -9],
  [12.3, -6], [11, -3.8], [9, -1], [9.6, 2], [9.7, 4], [8.5, 4.6], [6, 4.3], [4.4, 6.3], [1.2, 6.1], [-2, 4.8], [-4.5, 5.2], [-7.6, 4.4],
  [-9.5, 5.8], [-11.5, 6.9], [-13.3, 8.8], [-15, 11], [-16.7, 12.4], [-17.5, 14.7], [-16.5, 16], [-16.3, 19.2], [-17, 21], [-16, 23.7],
  [-14.5, 26], [-13, 27.8], [-10, 29.5], [-9.7, 31.5], [-8.5, 33.3], [-6.8, 34.1],
]
const MADAGASCAR = [[49.3, -12], [50.3, -15.5], [47.5, -24.5], [45, -25.5], [43.5, -23], [44.3, -20], [44.5, -16.3], [47, -15]]
const DAKAR = [-17.4, 14.7]

/** Roue dentée à rayons */
function gearwheel(k, cx, cy, R, teeth, phase, top) {
  k.each(cx - R - 14, cy - R - 14, cx + R + 15, cy + R + 15, (x, y, z) => {
    const angle = atan2(y - cy, x - cx)
    const far = hypot(x - cx, y - cy)
    const tooth = smooth(-0.35, 0.35, sin(angle * teeth + phase))
    const d = min(R - 9 + tooth * 18 - far, far - R * 0.22)
    if (d <= 0) return z
    const spokes = far > R * 0.4 && far < R * 0.74 ? min(1, max(0, 0.55 + 0.9 * cos(angle * 5 + phase * 0.4))) : 1
    return max(z, top * sin((min(1, d / 9) * PI) / 2) * (0.35 + 0.65 * spokes))
  })
}

/** Les touches du clavier, trois rangs de lettres dont celui des consonnes à crochet : fn(lettre, x, y, à crochet) */
const eachKey = (fn) => ['qwert', 'ɓɗƴŋñ', 'ajumo'].forEach((row, j) => [...row].forEach((letter, i) => fn(letter, 22 + i * 64, 22 + j * 78, j === 1)))

const BUILD = {
  /** Micro à grille, et les ondes de la voix dans le papier */
  mic(k) {
    const [cx, cy] = [142, 100]
    // Le manche et son interrupteur, la bague, puis la grille
    k.lathe([172, 134], [268, 242], (t) => 29 - t * 12, 1)
    k.lathe([204, 170], [220, 188], () => 7, 0.34, { base: 0.98 })
    k.lathe([166, 127], [180, 143], () => 40, 1)
    k.lathe([171, 133], [175, 137], () => 41, 1.2)
    k.egg(cx, cy, 55, 55, 1.25)
    k.each(80, 40, 205, 165, (x, y, z) => (hypot(x - cx, y - cy) < 53 ? z + 0.1 * sin((x + y) * 0.5) * sin((x - y) * 0.5) : z))
    k.lathe([cx - 40, cy + 41], [cx + 42, cy - 40], () => 5, 0.12, { base: 1.22 })
    k.add((x, y, z) => {
      const d = hypot(x - cx, y - cy) - 55
      return z > 0.05 ? 0 : 0.16 * sin(d * 0.19) * exp(-d / 120)
    })
  },
  /** Puce sous la bobine qui la fait fauter */
  chip(k) {
    k.each(0, 0, k.w, k.h, (x, y, z) => {
      const [u, v] = [abs(x - 170), abs(y - 140)]
      const pin = u < 84 && v > 80 && v < 108 ? abs(((x - 86) % 21) - 10.5) : v < 84 && u > 80 && u < 108 ? abs(((y - 56) % 21) - 10.5) : 99
      return pin < 5.5 ? max(z, 0.5 * sqrt(1 - (pin / 5.5) ** 2) * smooth(110, 100, max(u, v))) : z
    })
    k.slab(88, 58, 252, 222, 8, 12, 0.85)
    k.egg(108, 202, 8, 8, -0.35, { base: 0.85 })
    k.slab(136, 106, 204, 174, 4, 7, 0.22, 0.85)
    k.ring(232, 74, 40, 8, 0.75, 0.9)
    k.ring(232, 74, 23, 6, 0.6, 0.9)
    k.add((x, y) => {
      const d = hypot(x - 232, y - 74)
      return 0.13 * sin(d * 0.2) * exp(-d / 110)
    })
  },
  /** Ligne d'embouteillage */
  factory(k) {
    const bottle = (t) => {
      if (t < 0.05) return 9.5
      if (t < 0.28) return 8 + (t - 0.05) * 6
      if (t < 0.46) return 9.4 + 13.6 * (0.5 - 0.5 * cos(((t - 0.28) / 0.18) * PI))
      return 23 - (t > 0.56 && t < 0.86 ? 0.6 * sin((t - 0.46) * 40) : 0)
    }
    for (let i = 0; i < 6; i++) {
      const x = 34 + i * 58.5
      k.lathe([x, 26], [x, 222], bottle, 1.1)
      k.slab(x - 24, 138, x + 24, 184, 2, 5, 0.12, 0.95)
    }
    k.lathe([-20, 240], [380, 240], () => 15, 0.55)
    for (let i = 0; i < 13; i++) k.egg(12 + i * 28, 240, 9, 9, 0.55, { base: 0.3 })
  },
  /** Touches d'un clavier, le rang des lettres à crochet en avant */
  phone(k, ink) {
    eachKey((_, x, y, hooked) => k.slab(x, y, x + 56, y + 68, 11, 13, hooked ? 1.05 : 0.62))
    k.press(ink, 4, 0.42)
  },
  /** Agents reliés entre eux */
  network(k) {
    const nodes = [[180, 130, 30], [70, 60, 17], [64, 190, 20], [176, 34, 13], [300, 64, 21], [306, 186, 17], [190, 236, 15], [118, 128, 9], [250, 122, 10]]
    const links = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 2], [4, 5], [1, 3], [3, 4], [2, 6], [5, 6]]
    for (const [a, b] of links) k.lathe(nodes[a], nodes[b], () => 4.6, 0.42)
    for (const [x, y, r] of nodes) k.egg(x, y, r, r, 0.45 + r / 40)
    k.add((x, y, z) => (z > 0.04 ? 0 : 0.05 * sin(hypot(x - 180, y - 130) * 0.22)))
  },
  /** La Terre vue au-dessus de l'Afrique, une épingle sur Dakar */
  globe(k) {
    const [cx, cy, R] = [180, 135, 118]
    const [lon0, lat0] = [(12 * PI) / 180, (6 * PI) / 180]
    const project = ([lon, lat]) => {
      const l = (lon * PI) / 180 - lon0
      const p = (lat * PI) / 180
      return [cx + R * cos(p) * sin(l), cy - R * (cos(lat0) * sin(p) - sin(lat0) * cos(p) * cos(l))]
    }
    k.egg(cx, cy, R, R, 1.5)
    k.press(
      (ctx) => {
        for (const shore of [AFRICA, MADAGASCAR]) {
          ctx.beginPath()
          for (const point of shore) ctx.lineTo(...project(point))
          ctx.fill()
        }
      },
      6,
      0.3,
    )
    k.egg(...project(DAKAR), 5, 5, 0.3, { base: 1.6 })
  },
  /** Engrenage */
  gear(k) {
    gearwheel(k, 138, 144, 92, 16, 0, 1)
    gearwheel(k, 281, 88, 56, 10, 2.2, 0.8)
  },
  /** Leuk-le-Lièvre assis devant la lune */
  hare(k) {
    k.egg(226, 112, 96, 96, 0.34)
    k.each(130, 16, 324, 210, (x, y, z) => (hypot(x - 226, y - 112) < 92 ? max(z, 0.3 + 0.02 * sin(x * 0.3) * sin(y * 0.3)) : z))
    // Corps, cuisse, pattes, queue
    k.egg(142, 186, 46, 58, 1, { turn: -0.35, melt: 0.5 })
    k.egg(176, 214, 40, 28, 0.95, { turn: 0.15, melt: 0.5 })
    k.egg(120, 236, 40, 14, 0.7, { melt: 0.4 })
    k.egg(196, 240, 26, 9, 0.6, { melt: 0.4 })
    k.egg(100, 214, 12, 12, 0.7, { melt: 0.2 })
    // Tête, cou, oreilles, museau, œil
    k.egg(180, 124, 30, 23, 1.1, { turn: 0.32, melt: 0.45 })
    k.egg(158, 156, 24, 30, 0.95, { turn: 0.5, melt: 0.5 })
    k.egg(160, 66, 10, 46, 0.9, { turn: -0.28, melt: 0.2 })
    k.egg(184, 62, 9, 45, 1, { turn: 0.02, melt: 0.2 })
    k.egg(202, 132, 11, 9, 1, { turn: 0.3, melt: 0.3 })
    k.egg(186, 118, 3.6, 3.6, -0.5, { base: 1.1 })
    k.add((x, y) => (y > 244 ? 0.1 + 0.08 * sin(x * 0.5) * sin(y * 0.8) : 0))
  },
  /** Ordinateur à tube */
  computer(k) {
    k.slab(84, 26, 276, 184, 18, 22, 1)
    k.each(104, 44, 257, 160, (x, y, z) => {
      const [u, v] = [(x - 180) / 76, (y - 102) / 58]
      const d = max(abs(u), abs(v))
      return d < 1 ? z - 0.5 * smooth(1, 0.88, d) + 0.3 * (1 - (u * u + v * v) / 2) : z
    })
    k.slab(150, 184, 210, 206, 3, 8, 0.6)
    k.slab(66, 204, 294, 246, 9, 10, 0.75)
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) k.slab(76 + i * 17.6, 212 + j * 14, 90 + i * 17.6, 223 + j * 14, 2, 4, 0.2, 0.75)
  },
  /** Satellite et ses panneaux */
  satellite(k) {
    k.slab(146, 96, 214, 178, 6, 14, 1.05)
    for (const x of [18, 226]) {
      k.slab(x, 108, x + 116, 166, 3, 5, 0.55)
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) k.slab(x + 5 + i * 22, 113 + j * 26, x + 23 + i * 22, 135 + j * 26, 1, 5, 0.16, 0.55)
      const near = x > 180 ? 214 : 134
      k.lathe([near, 137], [near + 12, 137], () => 4, 0.5)
    }
    k.egg(180, 62, 42, 26, 0.9)
    k.lathe([180, 60], [180, 24], () => 3, 0.5, { base: 0.8 })
    k.egg(180, 22, 6, 6, 0.5, { base: 0.6 })
  },
  /** Phonographe : la voix sort de la machine */
  horn(k) {
    const [mx, my] = [246, 96]
    k.slab(38, 192, 168, 250, 8, 11, 0.85)
    k.egg(100, 192, 56, 12, 0.36, { base: 0.82 })
    k.lathe([112, 186], [mx, my], (t) => 6 + 66 * t ** 2.3, 1)
    // L'ouverture, de trois quarts : un bord roulé, puis le creux jusqu'à la gorge
    const axis = atan2(my - 186, mx - 112)
    k.each(mx - 90, my - 90, mx + 91, my + 91, (x, y, z) => {
      const u = ((x - mx) * cos(axis) + (y - my) * sin(axis)) / 38
      const v = ((y - my) * cos(axis) - (x - mx) * sin(axis)) / 84
      const d = hypot(u, v)
      if (d >= 1) return z
      const petals = 0.05 * cos(atan2(v, u) * 10) * smooth(0.25, 0.9, d)
      return d > 0.86 ? 0.95 + 0.3 * sqrt(1 - ((d - 0.93) / 0.07) ** 2) : 0.18 + 0.8 * d ** 1.4 + petals
    })
    k.add((x, y, z) => {
      const d = hypot(x - mx, y - my) - 60
      return z > 0.05 || d < 0 || x < 200 ? 0 : 0.12 * sin(d * 0.24) * exp(-d / 90) * smooth(200, 260, x)
    })
  },
  /** Manomètre */
  gauge(k) {
    const [cx, cy] = [180, 122]
    k.lathe([cx, 208], [cx, 262], (t) => (t < 0.45 ? 24 : 15), 0.75)
    k.egg(cx, cy, 104, 104, 0.72)
    k.each(cx - 94, cy - 94, cx + 95, cy + 95, (x, y, z) => {
      const d = hypot(x - cx, y - cy)
      return d < 92 ? 0.36 : z
    })
    k.ring(cx, cy, 98, 11, 0.95)
    for (let i = 0; i <= 20; i++) {
      const a = PI * (0.75 + (i / 20) * 1.5)
      const from = i % 5 ? 76 : 66
      k.lathe([cx + cos(a) * from, cy + sin(a) * from], [cx + cos(a) * 84, cy + sin(a) * 84], () => (i % 5 ? 1.9 : 3.4), 0.3, { base: 0.36 })
    }
    const a = PI * 1.94
    k.lathe([cx - cos(a) * 26, cy - sin(a) * 26], [cx + cos(a) * 66, cy + sin(a) * 66], (t) => 6.5 * (1 - t) + 1.2, 0.5, { base: 0.4 })
    k.egg(cx, cy, 13, 13, 0.6, { base: 0.45 })
  },
  /** Le parcours : un engrenage, des rayons en réseau de neurones, une serrure pour moyeu */
  union(k) {
    const [cx, cy] = [180, 135]
    k.each(40, 0, 320, 270, (x, y, z) => {
      const angle = atan2(y - cy, x - cx)
      const far = hypot(x - cx, y - cy)
      const d = min(110 + 17 * smooth(-0.4, 0.4, sin(angle * 18)) - far, far - 88)
      return d > 0 ? max(z, sin((min(1, d / 9) * PI) / 2)) : z
    })
    const node = (i) => [cx + 62 * cos((i / 9) * 2 * PI - PI / 2), cy + 62 * sin((i / 9) * 2 * PI - PI / 2)]
    for (let i = 0; i < 9; i++) {
      const [x, y] = node(i)
      k.lathe([cx, cy], [cx + (x - cx) * 1.5, cy + (y - cy) * 1.5], () => 3.6, 0.42)
      k.lathe([x, y], node(i + 1), () => 2.8, 0.34)
      k.lathe([x, y], node(i + 2), () => 2.2, 0.28)
    }
    for (let i = 0; i < 9; i++) k.egg(...node(i), i % 3 ? 9 : 13, i % 3 ? 9 : 13, i % 3 ? 0.75 : 0.95)
    k.egg(cx, cy, 36, 36, 1.25)
    k.each(cx - 32, cy - 32, cx + 33, cy + 33, (x, y, z) => (hypot(x - cx, y - cy) < 29 ? 1.0 : z))
    k.press(
      (ctx) => {
        ctx.beginPath()
        ctx.arc(cx, cy - 6, 9.5, 0, 7)
        ctx.fill()
        ctx.fillRect(cx - 4.5, cy - 6, 9, 24)
      },
      3.5,
      -0.7,
    )
  },
  /** Cadenas */
  lock(k) {
    const cx = 180
    k.each(cx - 66, 12, cx + 67, 134, (x, y, z) => {
      const d = abs((y < 78 ? hypot(x - cx, y - 78) : abs(x - cx)) - 48)
      return d < 14 ? max(z, 0.95 * sqrt(1 - (d / 14) ** 2)) : z
    })
    k.slab(cx - 86, 112, cx + 86, 250, 20, 24, 1.15)
    k.press(
      (ctx) => {
        ctx.beginPath()
        ctx.arc(cx, 166, 16, 0, 7)
        ctx.fill()
        ctx.fillRect(cx - 7, 166, 14, 48)
      },
      5,
      -0.55,
    )
    for (const [x, y] of [[cx - 66, 132], [cx + 66, 132], [cx - 66, 230], [cx + 66, 230]]) k.egg(x, y, 7, 7, 0.22, { base: 1.08 })
  },
  /** Clé : ce que cache le bruit de la cryptographie post-quantique */
  key(k) {
    const cy = 128
    k.each(28, cy - 66, 160, cy + 67, (x, y, z) => {
      const d = hypot(x - 92, y - cy)
      const lobes = 50 + 9 * cos(atan2(y - cy, x - 92) * 3)
      const rim = abs(d - lobes + 8)
      return rim < 15 ? max(z, 1.05 * sqrt(1 - (rim / 15) ** 2)) : z
    })
    k.lathe([140, cy], [334, cy], (t) => (t < 0.05 || (t > 0.1 && t < 0.15) ? 17 : 10.5), 1)
    for (const [x, drop] of [[276, 44], [296, 30], [316, 50]]) k.slab(x - 8, cy, x + 8, cy + drop, 2, 6, 0.85)
  },
}

/** Les lettres des touches : elles demandent la police de la page, qu'un fil séparé n'a pas */
async function keyInk() {
  await document.fonts.load('700 40px "Libertinus Serif"', 'ɓɗƴŋ')
  const ctx = sketch(W, H)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  eachKey((letter, x, y, hooked) => {
    ctx.font = `700 ${hooked ? 46 : 32}px "Libertinus Serif", Georgia, serif`
    ctx.fillText(letter, x + 28, y + 33)
  })
  return inkOf(ctx, W, H)
}
/** Ce qu'il faut préparer dans la page avant de sculpter un objet */
export const inkFor = (name) => (name === 'phone' ? keyInk() : undefined)

/** Sculpte un objet */
export const object = ({ name, ink }) => sculpt((kit) => (BUILD[name] ?? BUILD.network)(kit, ink))

/** Objet d'un article ; les contes de Bouki et Leuk ont mieux qu'un globe */
const OWN = { 'cult-3d-veo-2026': 'hare' }
export const objectOf = (article) => OWN[article.slug] ?? article.icon ?? 'network'
