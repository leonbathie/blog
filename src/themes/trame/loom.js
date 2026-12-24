/**
 * Le métier à tisser : le texte des articles devient une bande de fils verticaux.
 * Un fil réunit quelques mots qui se suivent, et sa largeur est la longueur du premier.
 *
 *   kind   'word' | 'title' (fil sur toute la hauteur) | 'math' (couleur de signal) | 'code' (trait fin)
 */
const HOOKS = { ɓ: 'b', ɗ: 'd', ƴ: 'y', ŋ: 'n' }

/** Texte comparable : minuscules, sans accents ni crochets (« Ɓamtaare » se trouve avec « bamtaare ») */
export const plain = (text) =>
  text
    .toLowerCase()
    .replace(/[ɓɗƴŋ]/g, (c) => HOOKS[c])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const nbsp = (text) => text.replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

function push(list, text, kind) {
  for (const word of text.split(/\s+/)) if (word) list.push({ text: word, kind, key: plain(word) })
}

function read(node, kind, list) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) push(list, child.textContent, kind)
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    if (child.matches('.math-block, .math-display, .katex')) {
      // KaTeX écrit chaque formule deux fois : on lit sa source TeX, une seule fois.
      push(list, child.querySelector('annotation')?.textContent ?? '', 'math')
    } else if (/^H[1-6]$/.test(child.tagName)) read(child, 'title', list)
    else read(child, child.tagName === 'PRE' ? 'code' : kind, list)
  }
}

const cache = new WeakMap()

/** Tous les mots d'un article : titre, résumé, puis texte */
export function wordsOf(article) {
  if (!cache.has(article)) {
    const words = []
    push(words, article.title, 'title')
    push(words, article.abstract, 'word')
    read(new DOMParser().parseFromString(article.html, 'text/html').body, 'word', words)
    cache.set(article, words)
  }
  return cache.get(article)
}

/** Nature dominante d'un groupe de mots ; un titre l'emporte toujours */
function kindOf(words) {
  if (words.some((w) => w.kind === 'title')) return 'title'
  const half = words.length / 2
  if (words.filter((w) => w.kind === 'math').length >= half) return 'math'
  return words.filter((w) => w.kind === 'code').length > half ? 'code' : 'word'
}

/**
 * Tisse des articles sur `width` pixels.
 * → { bars, segments, per, total } : `per` est le nombre de mots par fil.
 */
export function weave(articles, width, { pitch = 6.4, gap = 2.4, join = 11 } = {}) {
  const cloth = articles.map((article) => ({ article, words: wordsOf(article) }))
  const total = cloth.reduce((n, c) => n + c.words.length, 0)
  const room = Math.max(60, width - join * (cloth.length - 1))
  const per = Math.max(1, Math.round((total * pitch) / room))
  const bars = []
  for (const [segment, { article, words }] of cloth.entries()) {
    const count = Math.max(3, Math.round(words.length / per))
    for (let j = 0; j < count; j++) {
      const from = Math.floor((j * words.length) / count)
      const to = Math.max(from + 1, Math.floor(((j + 1) * words.length) / count))
      const group = words.slice(from, to)
      const kind = kindOf(group)
      const thick = kind === 'code' ? 0.8 : 0.9 + Math.min(12, group[0]?.text.length ?? 1) ** 1.35 * 0.26
      // La parole passe au-dessus, la sécurité au-dessous, l'industrie alterne comme une toile.
      const over = article.category === 'security' ? false : article.category === 'industrial' ? j % 2 === 0 : true
      bars.push({ article, segment, words: group, from, to, kind, thick, over, x: 0, w: 0 })
    }
  }
  const gaps = (bars.length - cloth.length) * gap
  const scale = Math.max(0.2, (room - gaps) / bars.reduce((n, b) => n + b.thick, 0))
  const segments = cloth.map(({ article, words }) => ({ article, words: words.length, x: 0, w: 0 }))
  let x = 0
  bars.forEach((bar, i) => {
    const segment = segments[bar.segment]
    if (i && bars[i - 1].segment !== bar.segment) x += join - gap
    if (!segment.w) segment.x = x
    bar.x = x
    bar.w = bar.thick * scale
    x += bar.w + gap
    segment.w = x - gap - segment.x
  })
  return { bars, segments, per, total }
}

/** Le fil contient-il le mot cherché ? */
export const holds = (bar, query) => bar.words.some((w) => w.key.includes(query))

/** Garde une formule en ligne avec la parenthèse ou la ponctuation qui la touche */
function glue(body) {
  for (const formula of body.querySelectorAll('.katex')) {
    if (formula.closest('.math-block, .math-display')) continue
    const [, before] = formula.previousSibling?.nodeValue?.match(/([(«]\u00a0?)$/) ?? []
    const [, after] = formula.nextSibling?.nodeValue?.match(/^([),.;:!?»\u00a0]+)/) ?? []
    if (!before && !after) continue
    const wrap = body.ownerDocument.createElement('span')
    wrap.style.whiteSpace = 'nowrap'
    formula.replaceWith(wrap)
    if (before) wrap.previousSibling.nodeValue = wrap.previousSibling.nodeValue.slice(0, -before.length)
    if (after) wrap.nextSibling.nodeValue = wrap.nextSibling.nodeValue.slice(after.length)
    wrap.append(before ?? '', formula, after ?? '')
  }
}
function typesetFrench(body) {
  const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('code, pre, .katex')) walker.currentNode.nodeValue = nbsp(walker.currentNode.nodeValue)
}

/** Sommaire et ancres d'un article : { html, toc: [{ id, html, at }] }, `at` entre 0 et 1 */
const outlines = new WeakMap()
export function outline(article) {
  if (!outlines.has(article)) {
    const body = new DOMParser().parseFromString(article.html, 'text/html').body
    if (article.bodyLang !== 'en') typesetFrench(body)
    glue(body)
    const total = Math.max(1, wordsOf(article).length)
    const toc = []
    ;[...body.children].forEach((node) => {
      if (!/^H[2-4]$/.test(node.tagName)) return
      const before = []
      for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) before.push(prev)
      const count = []
      before.forEach((prev) => read(prev, 'word', count))
      const intro = article.title.split(/\s+/).length + article.abstract.split(/\s+/).length
      const id = `s${toc.length + 1}`
      node.id = id
      node.tabIndex = -1
      toc.push({ id, html: node.innerHTML, at: (count.length + intro) / total })
    })
    outlines.set(article, { html: body.innerHTML, toc })
  }
  return outlines.get(article)
}
