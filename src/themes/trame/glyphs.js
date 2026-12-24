/**
 * Caractères en matrice de pastilles. Chiffres sur 5 × 7 ; lettres à crochet
 * du pulaar sur 7 × 11, avec leurs hampes, leurs crochets et leurs jambages.
 */
const DIGITS = {
  0: '.###. #...# #...# #...# #...# #...# .###.',
  1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  2: '.###. #...# ....# ..##. .#... #.... #####',
  3: '.###. #...# ....# ..##. ....# #...# .###.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.',
  7: '##### ....# ...#. ..#.. ..#.. .#... .#...',
  8: '.###. #...# #...# .###. #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ....# .###.',
  ':': '. . # . # . .',
}

export const LETTERS = {
  ɓ: '..##... .#..#.. .#..... .#..... .####.. .#...#. .#...#. .#...#. .####.. ....... .......',
  ɗ: '....##. ...#..# ...#... ...#... .###... #..#... #..#... #..#... .###... ....... .......',
  ƴ: '....... ....##. ...#..# ...#... #..#... #..#... #..#... .##.... ..#.... .#..... #......',
  ŋ: '....... ....... ....... ....... .####.. .#...#. .#...#. .#...#. .#...#. .....#. ...##..',
  ñ: '....... ....... ..##.#. .#.##.. ....... .####.. .#...#. .#...#. .#...#. ....... .......',
}

const rows = (source) => source.split(' ')

/**
 * Texte (chiffres et deux-points) → { cols, rows, cells: [[colonne, ligne, allumée]] }.
 * Une colonne vide sépare deux caractères.
 */
export function matrix(text) {
  const cells = []
  let left = 0
  for (const char of text) {
    const glyph = rows(DIGITS[char] ?? DIGITS[0])
    glyph.forEach((line, y) => [...line].forEach((c, x) => cells.push([left + x, y, c === '#'])))
    left += glyph[0].length + 1
  }
  return { cols: left - 1, rows: 7, cells }
}

/** Lettre à crochet → [[colonne, ligne, allumée]] sur 7 × 11 */
export function letter(char) {
  return rows(LETTERS[char]).flatMap((line, y) => [...line].map((c, x) => [x, y, c === '#']))
}
