/**
 * Code 39 : le code-barres des étiquettes de dépôts, lisible par un vrai lecteur.
 * Chaque caractère fait neuf éléments, barre et espace en alternance ; `w` est large.
 */
const TABLE = {
  0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn', 6: 'nnwwwnnnn',
  7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw',
  E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww',
  L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
}

/**
 * Texte → { width, chars: [{ char, d, x, w }] } : un tracé SVG par caractère,
 * haut d'une unité, encadré par les astérisques de début et de fin.
 * `wide` est la largeur d'une barre large, de 2 à 3 modules.
 */
export function code39(text, wide = 3) {
  const clean = text.toUpperCase().replace(/[^0-9A-Z\-. ]/g, ' ')
  let x = 0
  const chars = [...`*${clean}*`].map((char) => {
    const start = x
    let d = ''
    ;[...TABLE[char]].forEach((kind, i) => {
      const w = kind === 'w' ? wide : 1
      if (i % 2 === 0) d += `M${x} 0h${w}v1h-${w}z`
      x += w
    })
    const w = x - start
    x += 1 // espace entre deux caractères
    return { char, d, x: start, w }
  })
  return { width: x - 1, chars }
}
