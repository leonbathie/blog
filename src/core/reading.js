/**
 * Ce que les formes ont besoin de savoir d'un article : ses mots dans l'ordre, son sommaire,
 * et un texte bien composé (espaces insécables, formules qui restent avec leur ponctuation).
 *
 *   kind   'word' | 'title' | 'math' (source TeX d'une formule) | 'code'
 *   key    le mot sans accents ni crochets, pour la recherche
 */
const HOOKS = { ɓ: 'b', ɗ: 'd', ƴ: 'y', ŋ: 'n' }

/** Texte comparable : minuscules, sans accents ni crochets (« Ɓamtaare » se trouve avec « bamtaare ») */
export const plain = (text) =>
  text
    .toLowerCase()
    .replace(/[ɓɗƴŋ]/g, (c) => HOOKS[c])
    .replace(/\u2019/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const nbsp = (text) => text.replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0')
/** Apostrophe d'imprimerie : l'encre → l’encre */
export const curly = (text) => text.replace(/(\p{L})'(?=\p{L})/gu, '$1\u2019')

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
/** Le texte d'un article, hors code et formules : apostrophes, puis espaces du français */
function typesetBody(body, french) {
  const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    if (node.parentElement.closest('code, pre, .katex')) continue
    node.nodeValue = french ? nbsp(curly(node.nodeValue)) : curly(node.nodeValue)
  }
}

/** Les titres d'un article partent du niveau 2, sous celui de la page, quel que soit leur niveau dans la source */
function level(body) {
  const heads = [...body.querySelectorAll('h2, h3, h4')]
  const shift = Math.min(...heads.map(({ tagName }) => +tagName[1])) - 2
  if (!heads.length || !shift) return
  for (const head of heads) {
    const next = body.ownerDocument.createElement(`h${head.tagName[1] - shift}`)
    next.append(...head.childNodes)
    head.replaceWith(next)
  }
}

/** Sommaire et ancres d'un article : { html, toc: [{ id, html, at }] }, `at` entre 0 et 1 */
const outlines = new WeakMap()
export function outline(article) {
  if (!outlines.has(article)) {
    const body = new DOMParser().parseFromString(article.html, 'text/html').body
    typesetBody(body, article.bodyLang !== 'en')
    glue(body)
    level(body)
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
