import { computed } from 'vue'
import { lang, setLang } from '../../core/i18n.js'
import { contentIn } from '../../content/index.js'
import { nbsp } from './words.js'

/**
 * Textes d'interface de la forme « Trame », en français et en anglais.
 * Le contenu (articles, profil, projets) vient de contentIn(), dans la même langue.
 */
const DICT = {
  fr: {
    skip: 'Aller au contenu',
    title: 'Recherche & Ingénierie',
    toast: 'Notifications',
    nav: {
      label: 'Navigation principale',
      home: 'Accueil',
      research: 'Recherche',
      lab: 'Labo',
      projects: 'Projets',
      career: 'Parcours',
      forms: 'Formes',
      menu: 'Menu',
      close: 'Fermer',
      lang: 'Langue',
      dye: 'Bain de teinture',
      dyeOf: 'Bain {x}',
      sound: 'Son',
    },
    hero: {
      lead: 'Ce tissu est le blog : à chaque croisement de fils, une lettre d’un article. Passez la loupe pour lire.',
      search: 'Chercher un mot dans le tissu',
      sample: 'pulaar',
      hits: '« {q} » : {n} mots, {a} articles',
      hit: '« {q} » : {n} mots, 1 article',
      none: '« {q} » n’est pas dans le tissu',
      cta: 'Lire le dernier article',
    },
    intro: {
      title: 'Le laboratoire',
      control: 'Rufisque / Dakar, vu de la salle de contrôle',
      controlAlt: 'Tapisserie : un ingénieur à lunettes regarde un globe tourné vers l’Afrique ; Dakar y est marqué d’un fil vif.',
    },
    village: {
      caption: 'Le village d’Arcade 221, tissé au coucher du soleil',
      alt: 'Tapisserie : un village et ses baobabs au coucher du soleil.',
    },
    research: {
      title: 'Recherche',
      lead: '{n}\u00a0articles depuis {d}, {m}\u00a0minutes de lecture en tout. Plus la bande est longue, plus il y a de mots.',
      filter: 'Filtrer les articles',
      all: 'Tout',
      view: 'Présentation',
      bandes: 'Bandes',
      liste: 'Liste',
      min: '{n} min',
      none: 'Aucun article dans ce domaine pour l’instant.',
    },
    lab: {
      title: 'Labo',
      lead: 'Quatre modèles à manipuler. Poussez une navette, les fils se recalculent.',
      modules: 'Modules du laboratoire',
      tabs: { pulaar: 'Tokenisation', weibull: 'Fiabilité', glitch: 'Matériel', pqc: 'Post-quantique' },
      pulaar: {
        title: 'Un texte, combien de morceaux ?',
        text: 'Un tokenizer entraîné sur des corpus latins casse les mots pulaar dès qu’il rencontre une implosive. Le tokenizer morphologique garde le radical entier.',
        field: 'Texte mesuré',
        samples: 'Exemples',
        names: ['Pulaar', 'Proverbe pulaar', 'Wolof'],
        keys: 'Clavier des lettres à crochet',
        key: 'Insérer {c}',
        standard: 'Whisper standard',
        morph: 'Tokenizer Taro / Lingoo',
        tokens: '{n} morceaux',
        gain: 'de morceaux en moins',
        play: 'Écouter les deux découpages',
      },
      weibull: {
        title: 'Cent machines, combien tournent encore ?',
        text: 'Chaque fil est une machine, et le temps descend. Un fil casse à la date de panne, tirée de la loi de Weibull $R(t) = e^{-(t/\\eta)^\\beta}$ réglée ci-dessous.',
        eta: 'Durée de vie $\\eta$',
        beta: 'Facteur d’usure $\\beta$',
        mttr: 'MTTR',
        mission: 'Temps écoulé',
        hours: '{n} h',
        alive: 'machines sur 100 tournent encore après {n} h',
        availability: 'Disponibilité',
        regime: 'Régime',
        regimes: { infant: 'Jeunesse / rodage', random: 'Aléatoire (constant)', wear: 'Usure mécanique' },
        presets: ['Usure mécanique', 'Plan préventif IBS'],
        run: 'Faire tourner la ligne',
        stop: 'Arrêter',
        chart: 'Courbe de survie : {n} machines sur 100 après {h} heures',
      },
      glitch: {
        title: 'Sauter une instruction, en 25 nanosecondes',
        text: 'Une impulsion bien placée pendant le décodage de `BNE` fait sauter la vérification de signature. Trop tôt, rien ne se passe ; trop forte, la puce redémarre.',
        offset: 'Délai $\\Delta t$',
        width: 'Largeur $\\delta$',
        volt: 'Amplitude $\\Delta V$',
        window: 'Fenêtre de décodage',
        clock: 'Horloge',
        calibrate: 'Caler l’impulsion',
        success: ['Déverrouillé', 'L’instruction a été sautée : le bootloader ouvre l’accès UART.'],
        brownout: ['Redémarrage', 'Impulsion trop profonde ou trop large : le détecteur de sous-tension a réinitialisé la puce.'],
        miss: ['Sans effet', 'Impulsion hors de la fenêtre de décodage, ou trop faible : la signature est vérifiée.'],
        chart: 'Chronogramme : impulsion à {t} ns, largeur {w} ns',
      },
      pqc: {
        title: 'Cacher une clé dans le bruit',
        text: 'Kyber cache le secret dans un filet dont chaque nœud est décalé par un bruit $\\sigma$. Trop peu de bruit, le filet se devine ; trop, le message ne se déchiffre plus.',
        n: 'Dimension $n$',
        sigma: 'Bruit $\\sigma$',
        level: 'Niveau NIST {n}, {b} bits',
        time: 'Encapsulation en {t} ms',
        low: 'Marge de bruit faible',
        ok: 'Bruit bien réglé',
        high: 'Échecs de déchiffrement',
        run: 'Tirer une nouvelle clé',
        secret: 'Secret partagé (simulé), tissé bit par bit : dessus pour 1, dessous pour 0',
        chart: 'Réseau de points brouillé par un bruit de {s}',
      },
    },
    projects: {
      title: 'Projets',
      lead: '{m} projets, dont {n} dépôts publics à ouvrir. Le motif de chaque carré est le nom du projet, écrit en binaire du centre vers le bord.',
      systems: 'Systèmes en production et au banc',
      infra: 'Machines',
      filter: 'Filtrer les dépôts',
      all: 'Tous',
      open: 'voir le code',
      private: 'dépôt privé',
      index: 'Tous les dépôts',
      site: 'voir le site',
    },
    career: { title: 'Parcours', contact: 'Écrire à {x}', mail: 'Courriel', portrait: 'Image de profil de {x}, tissée : un enfant s’envole au-dessus des collines' },
    forms: {
      title: 'Un seul texte, {n} étoffes',
      lead: 'Le contenu est écrit une fois ; à chaque mise à jour, le blog prend une nouvelle forme. Les anciennes restent ouvertes.',
      list: 'Choisir une forme du blog',
      here: 'Vous êtes ici',
      random: 'Une forme au hasard',
      top: 'Haut de page',
    },
    reader: {
      back: 'Toute la recherche',
      toc: 'Sommaire',
      by: 'Par {x}',
      progress: 'Avancement de la lecture',
      left: 'Encore {n} min de lecture',
      done: 'Lecture terminée',
      try: 'Essayer le modèle : {x}',
      cite: 'Citer cet article',
      copy: 'Copier le BibTeX',
      copied: 'BibTeX copié',
      failed: 'Copie impossible',
      older: 'Article précédent',
      newer: 'Article suivant',
      missing: 'Article introuvable',
      frOnly: '',
    },
  },
  en: {
    skip: 'Skip to content',
    title: 'Research & Engineering',
    toast: 'Notifications',
    nav: {
      label: 'Main navigation',
      home: 'Home',
      research: 'Research',
      lab: 'Lab',
      projects: 'Projects',
      career: 'Career',
      forms: 'Forms',
      menu: 'Menu',
      close: 'Close',
      lang: 'Language',
      dye: 'Dye bath',
      dyeOf: '{x} bath',
      sound: 'Sound',
    },
    hero: {
      lead: 'This cloth is the blog: at every crossing of threads, one letter of an article. Move the lens to read.',
      search: 'Find a word in the cloth',
      sample: 'pulaar',
      hits: '“{q}”: {n} words, {a} articles',
      hit: '“{q}”: {n} words, 1 article',
      none: '“{q}” is not in the cloth',
      cta: 'Read the latest article',
    },
    intro: {
      title: 'The laboratory',
      control: 'Rufisque / Dakar, seen from the control room',
      controlAlt: 'Tapestry: an engineer with glasses looks at a globe turned towards Africa, with Dakar marked by a bright thread.',
    },
    village: {
      caption: 'The village from Arcade 221, woven at sunset',
      alt: 'Tapestry: a village and its baobabs at sunset.',
    },
    research: {
      title: 'Research',
      lead: '{n}\u00a0articles since {d}, {m}\u00a0minutes of reading in all. The longer the strip, the more words.',
      filter: 'Filter articles',
      all: 'All',
      view: 'Layout',
      bandes: 'Strips',
      liste: 'List',
      min: '{n} min',
      none: 'No article in this field yet.',
    },
    lab: {
      title: 'Lab',
      lead: 'Four models to play with. Push a shuttle and the threads are recomputed.',
      modules: 'Lab modules',
      tabs: { pulaar: 'Tokenization', weibull: 'Reliability', glitch: 'Hardware', pqc: 'Post-quantum' },
      pulaar: {
        title: 'One text, how many pieces?',
        text: 'A tokenizer trained on Latin corpora breaks Pulaar words as soon as it meets an implosive. The morphological tokenizer keeps the stem whole.',
        field: 'Measured text',
        samples: 'Samples',
        names: ['Pulaar', 'Pulaar proverb', 'Wolof'],
        keys: 'Keyboard of hooked letters',
        key: 'Insert {c}',
        standard: 'Standard Whisper',
        morph: 'Taro / Lingoo tokenizer',
        tokens: '{n} pieces',
        gain: 'fewer pieces',
        play: 'Listen to both splits',
      },
      weibull: {
        title: 'A hundred machines, how many still run?',
        text: 'Each thread is a machine, and time runs down. A thread breaks on its failure date, drawn from the Weibull law $R(t) = e^{-(t/\\eta)^\\beta}$ set below.',
        eta: 'Lifetime $\\eta$',
        beta: 'Wear factor $\\beta$',
        mttr: 'MTTR',
        mission: 'Elapsed time',
        hours: '{n} h',
        alive: 'machines out of 100 still run after {n} h',
        availability: 'Availability',
        regime: 'Regime',
        regimes: { infant: 'Infant mortality / burn-in', random: 'Random (constant)', wear: 'Mechanical wear-out' },
        presets: ['Mechanical wear-out', 'IBS preventive plan'],
        run: 'Run the line',
        stop: 'Stop',
        chart: 'Survival curve: {n} machines out of 100 after {h} hours',
      },
      glitch: {
        title: 'Skipping one instruction, in 25 nanoseconds',
        text: 'A well-placed pulse while `BNE` is being decoded skips the signature check. Too early and nothing happens; too strong and the chip restarts.',
        offset: 'Delay $\\Delta t$',
        width: 'Width $\\delta$',
        volt: 'Amplitude $\\Delta V$',
        window: 'Decoding window',
        clock: 'Clock',
        calibrate: 'Align the pulse',
        success: ['Unlocked', 'The instruction was skipped: the bootloader opens UART access.'],
        brownout: ['Restart', 'Pulse too deep or too wide: the brownout detector has reset the chip.'],
        miss: ['No effect', 'Pulse outside the decoding window, or too weak: the signature is checked.'],
        chart: 'Timing diagram: pulse at {t} ns, width {w} ns',
      },
      pqc: {
        title: 'Hiding a key in the noise',
        text: 'Kyber hides the secret in a net whose every knot is shifted by a noise $\\sigma$. Too little noise and the net can be guessed; too much and the message no longer decrypts.',
        n: 'Dimension $n$',
        sigma: 'Noise $\\sigma$',
        level: 'NIST level {n}, {b} bits',
        time: 'Encapsulation in {t} ms',
        low: 'Low noise margin',
        ok: 'Noise well set',
        high: 'Decryption failures',
        run: 'Draw a new key',
        secret: 'Shared secret (simulated), woven bit by bit: over for 1, under for 0',
        chart: 'Lattice of points blurred by a noise of {s}',
      },
    },
    projects: {
      title: 'Projects',
      lead: '{m} projects, {n} of them public repositories to open. The pattern on each square is the name of the project, written in binary from the centre outwards.',
      systems: 'Systems in production and on the bench',
      infra: 'Machines',
      filter: 'Filter repositories',
      all: 'All',
      open: 'see the code',
      private: 'private repository',
      index: 'All repositories',
      site: 'see the site',
    },
    career: { title: 'Career', contact: 'Write to {x}', mail: 'Email', portrait: 'Profile picture of {x}, woven: a child flying over the hills' },
    forms: {
      title: 'One text, {n} cloths',
      lead: 'The content is written once; at every update, the blog takes a new form. The older ones stay open.',
      list: 'Choose a form of the blog',
      here: 'You are here',
      random: 'Surprise me',
      top: 'Back to top',
    },
    reader: {
      back: 'All research',
      toc: 'Contents',
      by: 'By {x}',
      progress: 'Reading progress',
      left: '{n} min of reading left',
      done: 'End of the article',
      try: 'Try the model: {x}',
      cite: 'Cite this article',
      copy: 'Copy BibTeX',
      copied: 'BibTeX copied',
      failed: 'Copy failed',
      older: 'Previous article',
      newer: 'Next article',
      missing: 'Article not found',
      frOnly: 'The body of this article is in French.',
    },
  },
}

const lookup = (table, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), table)

/** Espaces insécables du français, pour qu'un « : » ou un « ? » ne parte jamais seul à la ligne */
export const typeset = (text) => (lang.value === 'fr' ? nbsp(text) : text)

/** Texte dans la langue courante ; {n} est remplacé par vars.n */
export function t(key, vars = {}) {
  const value = lookup(DICT[lang.value], key) ?? lookup(DICT.fr, key) ?? key
  if (typeof value !== 'string') return value
  return typeset(value.replace(/\{(\w+)\}/g, (match, k) => vars[k] ?? match))
}

const locale = () => (lang.value === 'en' ? 'en-GB' : 'fr-FR')

const formats = new Map()
/** Formateur de nombres ou de dates, gardé d'un appel à l'autre : en créer un est lent */
function format(Kind, options) {
  const key = locale() + Object.values(options)
  if (!formats.has(key)) formats.set(key, new Kind(locale(), options))
  return formats.get(key)
}

/** Nombre à la typographie de la langue : 1 432 ou 1,432 */
export const num = (value, digits = 0) => format(Intl.NumberFormat, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)

/** Pourcentage : « 63 % » ou "63%" */
export const pct = (value, digits = 0) => (lang.value === 'en' ? `${num(value, digits)}%` : `${num(value, digits)}\u00a0%`)

/** Chiffre clé du profil (« -34.2% ») à la typographie de la langue : « −34,2 % » */
export function figure(value) {
  if (!/^-?\d+([.,]\d+)?%$/.test(value)) return value
  const digits = value.split(/[.,]/)[1]?.replace('%', '').length ?? 0
  return pct(parseFloat(value.replace(',', '.')), digits).replace('-', '\u2212')
}

/** "2026-10" → « octobre 2026 », ou « oct. 2026 » en version courte */
export function month(date = '', style = 'long') {
  const [year, m] = String(date).split('-').map(Number)
  if (!m) return String(year || '')
  return format(Intl.DateTimeFormat, { month: style, year: 'numeric' }).format(new Date(year, m - 1, 1))
}

const COUNTS = {
  fr: ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'],
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'],
}
/** Petit nombre en toutes lettres, au féminin en français */
export const count = (n) => COUNTS[lang.value][n] ?? num(n)

export const content = computed(() => contentIn(lang.value))
export { lang, setLang }
