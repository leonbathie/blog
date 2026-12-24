/**
 * Registre des « formes » du blog, de la plus ancienne à la plus récente.
 *
 * Avec theme: 'latest' (src/site.config.js), la DERNIÈRE forme de cette liste est celle du site :
 * à chaque mise à jour, on ajoute une nouvelle forme à la fin et le blog change d'apparence,
 * tout en gardant le même contenu (src/content/) et les mêmes adresses (#/recherche/..., #/labo/...).
 *
 * Champs :
 *   id                 identifiant (dossier src/themes/<id>/, lien ?forme=<id>)
 *   name / date / summary   présentation dans le sélecteur « Formes »
 *   fonts              feuille Google Fonts propre à la forme (chargée seulement pour elle)
 *   integratedSwitcher true si la forme affiche elle-même le sélecteur de formes
 *   load               chargement différé du composant racine de la forme
 */
export const themes = [
  {
    id: 'monographie',
    name: 'Monographie',
    date: '2026-11',
    summary: 'Un livre gravé : chaque page s’ouvre sur une planche faite de lignes parallèles, sculptée dans le navigateur.',
    fonts:
      'https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=JetBrains+Mono:wght@400;700&family=Libertinus+Serif:ital,wght@0,400;0,600;0,700;1,400&family=Playfair:ital,opsz,wght@0,5..1200,300..900;1,5..1200,300..900&family=Press+Start+2P&display=swap',
    integratedSwitcher: true,
    load: () => import('./monographie/Theme.vue'),
  },
  {
    id: 'cyberdeck',
    name: 'Cyber-deck 3D',
    date: '2026-11',
    summary: 'Poste de pilotage spatial : noyau WebGL Three.js, labo cyber et arène de drones.',
    fonts:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,300;0,500;0,700;1,400&family=Plus+Jakarta+Sans:wght@300;400;600;700&family=Syne:wght@600;700;800&display=swap',
    integratedSwitcher: true,
    load: () => import('./cyberdeck/Theme.vue'),
  },
  {
    id: 'planche',
    name: 'Planche technique',
    date: '2026-11',
    summary: "Planche de bureau d'études : papier millimétré, cartouche et cotes, tirage papier ou cyanotype.",
    fonts:
      'https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap',
    integratedSwitcher: true,
    load: () => import('./planche/Theme.vue'),
  },
  {
    id: 'mission',
    name: 'Mission Control',
    date: '2026-11',
    summary: 'Poste de contrôle de vol : radar orbital, télémétrie, essaim MCP et terminal de mission.',
    fonts:
      'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700;900&family=Share+Tech+Mono&family=Space+Grotesk:wght@400;500;700&display=swap',
    integratedSwitcher: true,
    load: () => import('./mission/Theme.vue'),
  },
  {
    id: 'crt',
    name: 'CRT',
    date: '2026-11',
    summary: 'Tube cathodique : phosphore cyan, lignes de balayage, pluie de caractères et terminal de mission.',
    fonts:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Orbitron:wght@400;600;800&family=Share+Tech+Mono&display=swap',
    integratedSwitcher: true,
    load: () => import('./crt/Theme.vue'),
  },
  {
    id: 'leontechlab',
    name: 'LeonTechLab',
    date: '2026-11',
    summary: 'Console rétro : écran à phosphore vert, menus « >> », bandeau lunaire en pixel art et titres cyan.',
    fonts: 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap',
    integratedSwitcher: true,
    load: () => import('./leontechlab/Theme.vue'),
  },
  {
    id: 'evolution',
    name: 'Évolution',
    date: '2026-11',
    summary: 'Machine à remonter le Web : la même page de 1991 à 2050, dans le navigateur de chaque époque.',
    fonts:
      'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;600;700&family=Orbitron:wght@500;700&family=Press+Start+2P&family=Share+Tech+Mono&display=swap',
    integratedSwitcher: true,
    load: () => import('./evolution/Theme.vue'),
  },
  {
    id: 'trame',
    name: 'Trame',
    date: '2026-12',
    summary: 'Le blog tissé : une lettre à chaque croisement de fils, une bande par article, et un tissu qui fonce à mesure qu’on descend.',
    fonts:
      'https://fonts.googleapis.com/css2?family=Fira+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Iosevka+Charon+Mono&family=Ojuju:wght@700;800&display=swap',
    integratedSwitcher: true,
    load: () => import('./trame/Theme.vue'),
  },
]
