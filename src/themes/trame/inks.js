import { computed, ref } from 'vue'
import { readPref, writePref } from '../../core/prefs.js'

/**
 * Les encres de la forme « Trame ». Comme sur une presse à tambours, on change
 * l'encre sans toucher à la page : papier écru et obsidienne ne bougent pas.
 * Latérite reprend l'accent de Monographie, Phosphore celui de LeonTechLab.
 *
 *   key     aplats, fils et liens sur papier (texte blanc par-dessus, contraste > 4,5)
 *   night   la même encre sur obsidienne, éclaircie pour rester lisible
 *   signal  ce qui se calcule : labo, formules, résultats (texte obsidienne par-dessus)
 */
export const INKS = [
  { id: 'indigo', fr: 'Indigo', en: 'Indigo', key: '#3a3ce0', night: '#7f86ff', signal: '#ffc62e' },
  { id: 'laterite', fr: 'Latérite', en: 'Laterite', key: '#b0401c', night: '#f27c4e', signal: '#f6c453' },
  { id: 'phosphore', fr: 'Phosphore', en: 'Phosphor', key: '#0a7336', night: '#2fe36c', signal: '#a4ff7d' },
]

export const PAPER = '#f2eee5'
export const NIGHT = '#0b0c0e'
export const ASH = '#a9adb5'

const PREF = 'trame:encre'
const find = (id) => INKS.find((i) => i.id === id)

export const ink = ref(find(readPref(PREF, '')) ?? INKS[0])

export function setInk(id) {
  const next = find(id)
  if (!next) return
  ink.value = next
  writePref(PREF, next.id)
}

/** Variables CSS de l'encre active, posées sur la racine de la forme */
export const inkVars = computed(() => ({
  '--tr-key': ink.value.key,
  '--tr-key-night': ink.value.night,
  '--tr-signal': ink.value.signal,
}))

/** '#rrggbb' → [r, g, b] entre 0 et 1, pour WebGL */
export const rgb01 = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

/** Mélange de deux couleurs '#rrggbb', k de 0 à 1 */
export function blend(a, b, k) {
  const [x, y] = [rgb01(a), rgb01(b)]
  return `rgb(${x.map((v, i) => Math.round((v + (y[i] - v) * k) * 255)).join(' ')})`
}
