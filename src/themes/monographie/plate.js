import { clamp } from '../../core/motion.js'
import { letterRelief, objectRelief } from './workshop.js'

/**
 * Les sujets de la planche placée en tête de page, et leur mise en place.
 *
 *   { key, kind: 'words', lines: ['Projets'] }          des mots en relief
 *   { key, kind: 'name', lines: ['Ousmane', 'Ba'] }     le nom, plus grand : la page de titre
 *   { key, kind: 'object', name: 'mic' }                un objet sculpté (objects.js)
 */

/** Hauteur de la planche : minimum en px, part de l'écran en %, maximum en px */
const HEIGHTS = { name: [330, 66, 760], words: [230, 40, 440], object: [300, 54, 620] }
export const plateHeight = ({ kind }) => {
  const [low, share, high] = HEIGHTS[kind]
  return `clamp(${low}px, ${share}svh, ${high}px)`
}

const NARROW = 700

/** Place du sujet sur la planche, en pixels, pour une toile de w × h (h : un écran) */
export function layout({ kind }, w, h) {
  const [low, share, high] = HEIGHTS[kind]
  const height = clamp((h * share) / 100, low, high)
  const narrow = w < NARROW
  if (kind === 'object') {
    const tall = Math.min(height * 0.98, (w * (narrow ? 1.12 : 0.9) * 3) / 4)
    const wide = (tall * 4) / 3
    const box = [(w - wide) / 2, narrow ? 4 : 8, wide, tall]
    return { height, box, feather: 0.12, pitch: narrow ? 4.4 : 5.2, lines: { amp: clamp(tall / 26, 12, 20) } }
  }
  const side = clamp(w * 0.03, 10, 60)
  const box = [side, 0, w - side * 2, height * (kind === 'name' ? 0.86 : 0.8)]
  return { height, box, feather: 0, pitch: narrow ? 4.8 : 7, lines: { amp: narrow ? 11 : 17 } }
}

/** Direction de la lampe selon la place du pointeur, de -1 à 1 : loin, pour des ombres parallèles */
export const lampAt = (x, y) => [x * 9000, y * 9000, 6600]

const FACE = '900 $px Playfair, Georgia, serif'
const kept = new Map()
const KEPT = 16

function build(subject, w, h) {
  if (subject.kind === 'object') return objectRelief(subject.name)
  const [, , bw, bh] = layout(subject, w, h).box
  const wide = Math.round(clamp(bw * (window.devicePixelRatio || 1), 480, 1100))
  return letterRelief(subject.lines, { w: wide, h: Math.round((wide * bh) / bw), font: FACE, fit: subject.lines.length > 1 ? 0.94 : 0.8 })
}

/** Relief d'un sujet, gardé d'une page à l'autre */
export function reliefOf(subject, w, h) {
  const key = subject.kind === 'object' ? subject.key : `${subject.key} ${w} ${layout(subject, w, h).height}`
  const relief = kept.get(key) ?? build(subject, w, h)
  // Le dernier servi passe en queue ; au-delà de KEPT, le plus ancien est oublié
  kept.delete(key)
  kept.set(key, relief)
  if (kept.size > KEPT) kept.delete(kept.keys().next().value)
  return relief
}
