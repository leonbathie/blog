import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Réglage système « réduire les animations », suivi en direct */
const query = window.matchMedia('(prefers-reduced-motion: reduce)')
export const still = ref(query.matches)
query.addEventListener?.('change', (event) => (still.value = event.matches))

export * from './math.js'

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
