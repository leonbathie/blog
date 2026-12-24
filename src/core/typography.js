import { computed } from 'vue'
import { contentIn } from '../content/index.js'
import { lang, setLang } from './i18n.js'
import { curly, nbsp } from './reading.js'

/**
 * Écrire juste, en français et en anglais : textes d'interface, nombres, dates et espaces.
 * `content` est tout le contenu du blog dans la langue courante.
 */
const lookup = (table, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), table)

/** Apostrophes d'imprimerie, et espaces insécables du français : un « : » ou un « ? » ne part jamais seul à la ligne */
export const typeset = (text) => (lang.value === 'fr' ? nbsp(curly(text)) : curly(text))

/**
 * Textes d'interface d'une forme : translator({ fr, en }) donne t(clé, valeurs).
 * Le texte suit la langue courante, et {n} est remplacé par vars.n. Ce qui n'est pas du texte
 * (liste, table) est rendu tel quel.
 */
export const translator =
  (dict) =>
  (key, vars = {}) => {
    const value = lookup(dict[lang.value], key) ?? lookup(dict.fr, key) ?? key
    if (typeof value !== 'string') return value
    return typeset(value.replace(/\{(\w+)\}/g, (match, k) => vars[k] ?? match))
  }

const locale = () => (lang.value === 'en' ? 'en-GB' : 'fr-FR')

const formats = new Map()
/** Formateur de nombres ou de dates, gardé d'un appel à l'autre : en créer un est lent */
function format(Kind, options) {
  const key = locale() + Object.values(options)
  if (!formats.has(key)) formats.set(key, new Kind(locale(), options))
  return formats.get(key)
}

/** Nombre à la typographie de la langue : 1 432 ou 1,432 */
export const num = (value, digits = 0) => format(Intl.NumberFormat, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)

/** Pourcentage : « 63 % » ou "63%" */
export const pct = (value, digits = 0) => (lang.value === 'en' ? `${num(value, digits)}%` : `${num(value, digits)}\u00a0%`)

/** Chiffre clé du profil (« -34.2% ») à la typographie de la langue : « −34,2 % » */
export function figure(value) {
  if (!/^-?\d+([.,]\d+)?%$/.test(value)) return value
  const digits = value.split(/[.,]/)[1]?.replace('%', '').length ?? 0
  return pct(parseFloat(value.replace(',', '.')), digits).replace('-', '\u2212')
}

/** "2026-10" → « octobre 2026 », ou « oct. 2026 » en version courte */
export function month(date = '', style = 'long') {
  const [year, m] = String(date).split('-').map(Number)
  if (!m) return String(year || '')
  return format(Intl.DateTimeFormat, { month: style, year: 'numeric' }).format(new Date(year, m - 1, 1))
}

const COUNTS = {
  fr: ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'],
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'],
}
/** Petit nombre en toutes lettres, au féminin en français */
export const count = (n) => COUNTS[lang.value][n] ?? num(n)

export const content = computed(() => contentIn(lang.value))
export { lang, setLang }
