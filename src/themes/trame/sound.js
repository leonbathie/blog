import { ref } from 'vue'
import { tone } from '../../core/audio.js'
import { readPref, writePref } from '../../core/prefs.js'

/**
 * Son de la forme « Trame », coupé tant que le visiteur ne l'allume pas.
 * La bande se joue alors comme une kora : 21 cordes, en fa majeur.
 */
const PREF = 'trame:son'
export const sound = ref(readPref(PREF, 'off') === 'on')

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const FA = 174.61

/** Fréquence de la corde n, de 0 (grave) à 20 (aiguë) */
const pitch = (n) => FA * 2 ** (Math.floor(n / 7) + MAJOR[n % 7] / 12)

/** Pince une corde, même son coupé : réservé aux boutons « Écouter » */
export function string(n, { at = 0, gain = 0.05 } = {}) {
  const freq = pitch(((n % 21) + 21) % 21)
  tone({ freq, type: 'triangle', duration: 0.95, gain, at })
  tone({ freq: freq * 2, type: 'sine', duration: 0.3, gain: gain * 0.4, at })
}

export const pluck = (n, options) => sound.value && string(n, options)
export const tick = (freq = 1700) => sound.value && tone({ freq, type: 'square', duration: 0.016, gain: 0.01 })

export function toggleSound() {
  sound.value = !sound.value
  writePref(PREF, sound.value ? 'on' : 'off')
  ;[4, 8, 11].forEach((n, i) => pluck(n, { at: i * 0.09 }))
}
