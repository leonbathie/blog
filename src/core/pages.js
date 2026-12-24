import { nextTick, onBeforeUnmount, onMounted, shallowRef, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { content, lang } from './typography.js'

/**
 * Les pages d'une forme. Le routeur ne monte aucun composant : la forme affiche `shown`, la
 * dernière adresse dont la page est prête, et joue sa transition entre les deux. Précédent et
 * Suivant rendent à chaque page son défilement.
 *
 *   leave(next, previous)    avant de changer de page (peut être asynchrone)
 *   swap(next, previous)     au moment où `shown` change
 *   place(next, options)     met la page au bon endroit, si l'on n'y revient pas
 *   enter(next, previous)    après
 *   quiet(next, previous, { back, quiet })   vrai pour changer sur place, sans transition ni saut (un onglet)
 */
export function usePages({ leave, swap, place = () => window.scrollTo(0, 0), enter, quiet = () => false } = {}) {
  const route = useRoute()
  const router = useRouter()
  const snapshot = () => ({ name: String(route.name ?? 'home'), slug: String(route.params.slug ?? ''), module: String(route.params.module ?? ''), hash: route.hash })
  const shown = shallowRef(snapshot())
  let wanted = null
  let turn = 0

  async function travel(options = {}) {
    const ticket = ++turn
    const next = snapshot()
    await leave?.(next, shown.value)
    if (ticket !== turn) return
    const previous = shown.value
    shown.value = next
    swap?.(next, previous)
    await nextTick()
    if (options.y == null) place(next, options)
    else window.scrollTo(0, options.y)
    await enter?.(next, previous)
  }

  /** Va quelque part ; recliquer sur l'adresse courante y ramène */
  function go(to, options = {}) {
    const target = router.resolve(to)
    if (target.fullPath === route.fullPath) return travel(options)
    wanted = options
    return router.push(to)
  }

  /* Chaque entrée de l'historique garde son défilement */
  const spots = new Map()
  const position = () => window.history.state?.position ?? 0
  let current = position()
  let left = current
  const stopBefore = router.beforeEach(() => {
    left = current
    spots.set(left, window.scrollY)
  })
  const stopAfter = router.afterEach(() => (current = position()))

  watch(
    () => route.fullPath,
    () => {
      // Sans passer par go() et à une autre place dans l'historique : c'est Précédent ou Suivant.
      const back = !wanted && position() !== left
      const options = wanted ?? {}
      wanted = null
      const next = snapshot()
      const same = shown.value
      if (quiet(next, same, { back, quiet: !!options.quiet })) return (shown.value = next)
      if (next.name === same.name && next.slug === same.slug && next.module === same.module && next.hash === same.hash) return
      travel(back && spots.has(position()) ? { y: spots.get(position()) } : options)
    },
  )

  onMounted(async () => {
    window.history.scrollRestoration = 'manual'
    await nextTick()
    if (shown.value.name === 'home' && !shown.value.hash) return
    place(shown.value, {})
    // Les polices changent la hauteur des sections : on se recale si le visiteur n'a pas bougé.
    const y = window.scrollY
    await document.fonts?.ready
    if (Math.abs(window.scrollY - y) < 4) place(shown.value, {})
  })
  onBeforeUnmount(() => {
    turn++
    stopBefore()
    stopAfter()
    window.history.scrollRestoration = 'auto'
  })

  return { shown, go }
}

/** Titre de l'onglet et langue du document ; `title()` donne le nom de la page affichée */
export function usePageTitle(title) {
  watchEffect(() => {
    document.documentElement.lang = lang.value
    document.title = `${title()} — ${content.value.profile.name}`
  })
  onBeforeUnmount(() => (document.documentElement.lang = 'fr'))
}
