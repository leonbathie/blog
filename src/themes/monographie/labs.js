/** Les quatre figures du Laboratoire : `id` est l'adresse #/labo/<id>, `object` la planche en tête de page (objects.js) */
export const LABS = [
  { id: 'weibull', object: 'gear' },
  { id: 'glitch', object: 'chip' },
  { id: 'pulaar', object: 'phone' },
  { id: 'pqc', object: 'lock' },
]
export const labOf = (id) => LABS.find((lab) => lab.id === id) ?? LABS[0]
