import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Réglage système « réduire les animations », suivi en direct */
const query = window.matchMedia('(prefers-reduced-motion: reduce)')
export const still = ref(query.matches)
query.addEventListener?.('change', (event) => (still.value = event.matches))

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const mix = (a, b, k) => a + (b - a) * k
/** 0 avant `a`, 1 après `b`, en douceur entre les deux */
export function smooth(a, b, v) {
  const k = clamp((v - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export const easeOut = (k) => 1 - (1 - k) ** 3
export const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)

/** Bruit déterministe entre 0 et 1 : même indice, même valeur */
export function noise(n) {
  let h = Math.imul((n | 0) + 1, 374761393)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Mélange une liste, toujours de la même façon */
export function shuffled(list, seed = 1) {
  return list
    .map((value, i) => [noise(i * 31 + seed * 977), value])
    .sort((a, b) => a[0] - b[0])
    .map(([, value]) => value)
}

/** Appelle `fn` à chaque défilement ou redimensionnement, une fois par image au plus */
export function onScroll(fn) {
  let raf = 0
  const run = () => {
    raf = 0
    fn(window.scrollY)
  }
  const ask = () => {
    if (!raf) raf = requestAnimationFrame(run)
  }
  onMounted(() => {
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask, { passive: true })
    ask()
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    window.removeEventListener('scroll', ask)
    window.removeEventListener('resize', ask)
  })
  return ask
}
