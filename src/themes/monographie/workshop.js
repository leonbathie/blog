import { inkFor } from './objects.js'
import { typeSet } from './relief.js'

/**
 * L'atelier : les pages y commandent leurs reliefs, et reçoivent des promesses. Le calcul se fait
 * dans un fil séparé (sculptor.js), ou à défaut dans la page.
 */
let worker = null
let broken = typeof OffscreenCanvas === 'undefined'
let last = 0
const orders = new Map()

async function byHand(order) {
  const { JOBS } = await import('./sculptor.js')
  return JOBS[order.job](order.order)
}
function hire() {
  worker = new Worker(new URL('./sculptor.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data: { id, relief, error } }) => {
    const order = orders.get(id)
    orders.delete(id)
    if (relief) order?.resolve(relief)
    else order?.reject(new Error(error))
  }
  // Un navigateur qui refuse les fils séparés : tout est fait dans la page
  worker.onerror = () => {
    broken = true
    worker = null
    for (const order of orders.values()) byHand(order).then(order.resolve, order.reject)
    orders.clear()
  }
}
function carve(job, order) {
  if (broken) return byHand({ job, order })
  if (!worker) hire()
  return new Promise((resolve, reject) => {
    orders.set(++last, { job, order, resolve, reject })
    worker.postMessage({ id: last, job, order })
  })
}

const objects = new Map()
/** Relief d'un objet (objects.js), sculpté la première fois qu'on le demande */
export function objectRelief(name) {
  if (!objects.has(name)) objects.set(name, Promise.resolve(inkFor(name)).then((ink) => carve('object', { name, ink })))
  return objects.get(name)
}

/** Relief de quelques lignes de lettres ; `font` est chargée avant, avec les signes utiles. Voir typeSet */
export async function letterRelief(lines, { round = 0.115, ...options }) {
  await document.fonts.load(options.font.replace('$', 100), lines.join(''))
  const { ink, size } = typeSet(lines, options)
  return carve('emboss', { ink, w: options.w, h: options.h, round: size * round })
}

/** Relief d'une image du site : { gamma, bump, focus }, voir picture */
export const pictureRelief = (src, w, h, options) => carve('picture', { src: new URL(src, document.baseURI).href, w: Math.round(w), h: Math.round(h), ...options })
