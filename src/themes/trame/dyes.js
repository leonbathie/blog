import { computed, ref } from 'vue'
import { readPref, writePref } from '../../core/prefs.js'

/**
 * Les bains de teinture de la forme « Trame ». Plus on descend dans la page, plus le tissu
 * est passé de fois dans la cuve : coton, pâle, clair, franc, profond, nuit.
 *
 *   cotton … dark   les six profondeurs, du coton nu à la nuit
 *   gold, red       les deux fils d'accent ; `goldText` et `redText` les éclaircissent assez pour du texte
 *   lit             les lettres trouvées par la recherche
 */
export const DYES = [
  {
    id: 'indigo',
    fr: 'Indigo',
    en: 'Indigo',
    cotton: '#eef0f3',
    pale: '#ccd7f4',
    light: '#8fa6e6',
    mid: '#2c3fb0',
    deep: '#10154a',
    dark: '#0a0d30',
    gold: '#f5a300',
    goldText: '#ffb938',
    red: '#e8412b',
    lit: '#ffe14d',
  },
  {
    id: 'bissap',
    fr: 'Bissap',
    en: 'Hibiscus',
    cotton: '#f3eff0',
    pale: '#f3cfd9',
    light: '#ec95b2',
    mid: '#a8164e',
    deep: '#4a0a28',
    dark: '#280517',
    gold: '#ffb000',
    goldText: '#ffbf3a',
    red: '#12a594',
    lit: '#fff04d',
  },
  {
    id: 'cola',
    fr: 'Cola',
    en: 'Kola',
    cotton: '#f1efec',
    pale: '#f2d9b8',
    light: '#e6ab62',
    mid: '#8e420d',
    deep: '#3f1c0a',
    dark: '#210e05',
    gold: '#3fa9c9',
    goldText: '#66c4e0',
    red: '#e8412b',
    lit: '#fff04d',
  },
]

const PREF = 'trame:bain'
const find = (id) => DYES.find((d) => d.id === id)

export const dye = ref(find(readPref(PREF, '')) ?? DYES[0])

export function setDye(id) {
  const next = find(id)
  if (!next) return
  dye.value = next
  writePref(PREF, next.id)
}

/** Palette du métier, dans l'ordre attendu par cloth.js et draft.js */
const threadsOf = (d) => [d.deep, d.cotton, d.mid, d.light, d.gold, d.red, d.dark, d.lit, d.pale]
export const threads = computed(() => threadsOf(dye.value))

/** Variables CSS du bain choisi, posées sur la racine de la forme */
export const dyeVars = computed(() =>
  Object.fromEntries(Object.entries(dye.value).flatMap(([key, value]) => (value[0] === '#' ? [[`--tr-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value]] : []))),
)
