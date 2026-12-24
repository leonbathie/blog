import { computed } from 'vue'
import { lang, setLang } from '../../core/i18n.js'
import { contentIn } from '../../content/index.js'
import { nbsp } from './loom.js'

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
      ink: 'Encre',
      inkOf: 'Encre {x}',
      sound: 'Son',
    },
    intro: { time: 'Il est, à Dakar', skip: 'Passer' },
    hero: {
      form: 'Forme {n}, {x}',
      count: '{a} articles, {w} mots',
      latest: 'Dernier article : {d}',
      lead: 'Cette bande est le texte du blog : un fil, {n}\u00a0mots. Touchez-la pour la lire.',
      search: 'Chercher un mot dans la bande',
      sample: 'pulaar',
      hits: '« {q} » : {n} mots, {a} articles',
      hit: '« {q} » : {n} mots, 1 article',
      none: '« {q} » n’est pas dans la bande',
      cta: 'Lire le dernier article',
    },
    notebook: { title: 'Le laboratoire', code: '+221, l’indicatif du Sénégal' },
    picture: {
      control: 'Rufisque / Dakar, vu de la salle de contrôle',
      controlAlt: 'Un ingénieur à lunettes regarde un globe tourné vers l’Afrique ; Dakar y clignote.',
      hint: 'Approchez : la trame s’affine',
      village: 'Le village d’Arcade 221, au coucher du soleil',
      villageAlt: 'Un village et ses baobabs au coucher du soleil.',
    },
    research: {
      title: 'Recherche',
      lead: '{n}\u00a0articles publiés depuis {d}, {m}\u00a0minutes de lecture en tout.',
      filter: 'Filtrer les articles',
      all: 'Tout',
      view: 'Présentation',
      badges: 'Badges',
      list: 'Liste',
      min: '{n} min',
      none: 'Aucun article dans ce domaine pour l’instant.',
    },
    lab: {
      title: 'Labo',
      lead: 'Quatre modèles à manipuler. Déplacez un curseur, la trame se recalcule.',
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
        text: 'Chaque pastille est une machine. Sa date de panne suit la loi de Weibull $R(t) = e^{-(t/\\eta)^\\beta}$ réglée ci-dessous.',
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
        text: 'Kyber cache le secret dans un réseau de points brouillé par un bruit $\\sigma$. Trop peu de bruit, le réseau se devine ; trop, le message ne se déchiffre plus.',
        n: 'Dimension $n$',
        sigma: 'Bruit $\\sigma$',
        level: 'Niveau NIST {n}, {b} bits',
        time: 'Encapsulation en {t} ms',
        low: 'Marge de bruit faible',
        ok: 'Bruit bien réglé',
        high: 'Échecs de déchiffrement',
        run: 'Tirer une nouvelle clé',
        secret: 'Secret partagé, simulé',
        chart: 'Réseau de points brouillé par un bruit de {s}',
      },
    },
    projects: {
      title: 'Projets',
      lead: '{m} projets, dont {n} dépôts publics à ouvrir. Chaque étiquette porte un vrai code-barres.',
      systems: 'Systèmes en production et au banc',
      infra: 'Machines',
      repos: 'Dépôts',
      filter: 'Filtrer les dépôts',
      all: 'Tous',
      open: 'Voir le code',
      private: 'Dépôt privé',
    },
    career: { title: 'Parcours', contact: 'Écrire à {x}', mail: 'Courriel', portrait: 'Photo de profil de {x}, en pastilles' },
    tv: {
      title: 'Le même blog, sur {n} chaînes',
      list: 'Choisir une forme du blog',
      channel: 'CH {n}',
      here: 'Vous êtes ici',
      live: 'À l’antenne',
      watch: 'Regarder cette forme',
      random: 'Au hasard',
      top: 'Haut de page',
    },
    reader: {
      back: 'Toute la recherche',
      toc: 'Au programme',
      by: 'Par {x}',
      progress: 'Avancement de la lecture',
      try: 'Essayer le modèle',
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
      ink: 'Ink',
      inkOf: '{x} ink',
      sound: 'Sound',
    },
    intro: { time: 'The time in Dakar', skip: 'Skip' },
    hero: {
      form: 'Form {n}, {x}',
      count: '{a} articles, {w} words',
      latest: 'Latest article: {d}',
      lead: 'This band is the text of the blog: one thread, {n}\u00a0words. Touch it to read.',
      search: 'Find a word in the band',
      sample: 'pulaar',
      hits: '“{q}”: {n} words, {a} articles',
      hit: '“{q}”: {n} words, 1 article',
      none: '“{q}” is not in the band',
      cta: 'Read the latest article',
    },
    notebook: { title: 'The laboratory', code: '+221, the dialling code of Senegal' },
    picture: {
      control: 'Rufisque / Dakar, seen from the control room',
      controlAlt: 'An engineer with glasses looks at a globe turned towards Africa, with Dakar blinking.',
      hint: 'Come closer: the screen gets finer',
      village: 'The village from Arcade 221, at sunset',
      villageAlt: 'A village and its baobabs at sunset.',
    },
    research: {
      title: 'Research',
      lead: '{n}\u00a0articles published since {d}, {m}\u00a0minutes of reading in all.',
      filter: 'Filter articles',
      all: 'All',
      view: 'Layout',
      badges: 'Badges',
      list: 'List',
      min: '{n} min',
      none: 'No article in this field yet.',
    },
    lab: {
      title: 'Lab',
      lead: 'Four models to play with. Move a slider and the dots are recomputed.',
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
        text: 'Each dot is a machine. Its failure date follows the Weibull law $R(t) = e^{-(t/\\eta)^\\beta}$ set below.',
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
        text: 'Kyber hides the secret in a lattice of points blurred by a noise $\\sigma$. Too little noise and the lattice can be guessed; too much and the message no longer decrypts.',
        n: 'Dimension $n$',
        sigma: 'Noise $\\sigma$',
        level: 'NIST level {n}, {b} bits',
        time: 'Encapsulation in {t} ms',
        low: 'Low noise margin',
        ok: 'Noise well set',
        high: 'Decryption failures',
        run: 'Draw a new key',
        secret: 'Shared secret, simulated',
        chart: 'Lattice of points blurred by a noise of {s}',
      },
    },
    projects: {
      title: 'Projects',
      lead: '{m} projects, {n} of them public repositories to open. Every label carries a real barcode.',
      systems: 'Systems in production and on the bench',
      infra: 'Machines',
      repos: 'Repositories',
      filter: 'Filter repositories',
      all: 'All',
      open: 'See the code',
      private: 'Private repository',
    },
    career: { title: 'Career', contact: 'Write to {x}', mail: 'Email', portrait: 'Profile picture of {x}, in dots' },
    tv: {
      title: 'The same blog, on {n} channels',
      list: 'Choose a form of the blog',
      channel: 'CH {n}',
      here: 'You are here',
      live: 'On air',
      watch: 'Watch this form',
      random: 'Surprise me',
      top: 'Back to top',
    },
    reader: {
      back: 'All research',
      toc: 'On the programme',
      by: 'By {x}',
      progress: 'Reading progress',
      try: 'Try the model',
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

/** Nombre à la typographie de la langue : 1 432 ou 1,432 */
export const num = (value, digits = 0) =>
  Number(value).toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })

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
  return new Date(year, m - 1, 1).toLocaleDateString(locale(), { month: style, year: 'numeric' })
}

/** Durée en minutes → « 04:12 » */
export function clock(minutes) {
  const seconds = Math.max(0, Math.round(minutes * 60))
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export const pad3 = (n) => String(n).padStart(3, '0')

/** Heure de Dakar (UTC toute l'année), « 09:41:07 » */
export const dakarTime = (date = new Date()) => date.toISOString().slice(11, 19)

export const content = computed(() => contentIn(lang.value))
export { lang, setLang }
