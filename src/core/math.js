/** Petits calculs communs aux formes ; sans navigateur, donc utilisables aussi dans un Worker */
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const mix = (a, b, k) => a + (b - a) * k
/** 0 avant `a`, 1 après `b`, en douceur entre les deux */
export function smooth(a, b, v) {
  const k = clamp((v - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)

/** Bruit déterministe entre 0 et 1 : même indice, même valeur */
export function noise(n) {
  let h = Math.imul((n | 0) + 1, 374761393)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
