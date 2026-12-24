import { audioContext } from '../../core/audio.js'
import { IMPLOSIVE_RE } from '../../core/lab-math.js'

/**
 * Une voix très simple, faite de trois formants par lettre. Elle donne le spectre dessiné au
 * Laboratoire (fig. 3) et le son qui va avec : ce que l'on entend est ce que l'on voit.
 */
const VOWELS = { a: [730, 1220, 2500], e: [430, 1950, 2650], i: [290, 2250, 3000], o: [460, 860, 2500], u: [320, 760, 2350] }
const NASALS = { m: [260, 950, 2200], n: [270, 1400, 2400], ñ: [280, 1900, 2600], ŋ: [270, 1150, 2300] }
const GLIDES = { l: [360, 1250, 2700], r: [430, 1300, 1700], w: [310, 640, 2200], y: [290, 2150, 2900], ƴ: [290, 2150, 2900] }
const LOCUS = { ɓ: [250, 800, 2200], ɗ: [260, 1700, 2600], b: [250, 800, 2200], d: [260, 1700, 2600], p: [300, 800, 2200], t: [300, 1750, 2650], k: [300, 1500, 2100], g: [260, 1500, 2100], j: [280, 2050, 2800], c: [300, 2050, 2800] }

/** Sons d'une phrase : { char, tones, voiced, hiss, hook, length }, la durée comptée en battements */
export function sounds(text) {
  const out = []
  for (const char of text.toLowerCase().normalize('NFC')) {
    const bare = char.normalize('NFD')[0]
    const hook = IMPLOSIVE_RE.test(char)
    if (VOWELS[bare]) out.push({ char, tones: VOWELS[bare], voiced: 1, hiss: 0, hook, length: 1.5 })
    else if (NASALS[char]) out.push({ char, tones: NASALS[char], voiced: 0.5, hiss: 0, hook, length: 1.1 })
    else if (hook) out.push({ char, tones: (LOCUS[char] ?? GLIDES[char]), voiced: 0.75, hiss: 0.1, hook, length: 1.5 })
    else if (GLIDES[char]) out.push({ char, tones: GLIDES[char], voiced: 0.6, hiss: 0, hook, length: 0.9 })
    else if (/[sfhxz]/.test(char)) out.push({ char, tones: [400, 1600, 2700], voiced: 0.06, hiss: char === 'h' ? 0.4 : 0.9, hook, length: 1.1 })
    else if (LOCUS[char]) out.push({ char, tones: LOCUS[char], voiced: /[bdgj]/.test(char) ? 0.3 : 0.05, hiss: 0.45, hook, length: 0.8 })
    else if (/[\s,.;:!?]/.test(char) && out.length) out.push({ char, tones: out.at(-1).tones, voiced: 0, hiss: 0, hook: false, length: 0.7 })
  }
  return out
}

/**
 * Le spectre en `count` instants : { at(k), hook }, où at(k) est l'énergie à la fréquence k
 * (de 0 à 1 pour 0 à 4 000 Hz). D'un son à l'autre, les formants glissent.
 */
export function spectrum(list, count) {
  const total = list.reduce((sum, sound) => sum + sound.length, 0)
  const slices = []
  let index = 0
  let start = 0
  for (let i = 0; i < count; i++) {
    const beat = (i / count) * total
    while (index < list.length - 1 && beat > start + list[index].length) start += list[index++].length
    const now = list[index]
    const next = list[index + 1] ?? now
    const k = Math.max(0, (beat - start) / now.length - 0.55) / 0.45
    const slide = k * k * (3 - 2 * k)
    const blend = (a, b) => a + (b - a) * slide
    const tones = now.tones.map((tone, f) => blend(tone, next.tones[f]) / 4000)
    const [voiced, hiss] = [blend(now.voiced, next.voiced), blend(now.hiss, next.hiss)]
    slices.push({
      hook: now.hook,
      sound: index,
      at: (f) =>
        voiced * (Math.exp(-(((f - tones[0]) / 0.03) ** 2)) + 0.72 * Math.exp(-(((f - tones[1]) / 0.034) ** 2)) + 0.5 * Math.exp(-(((f - tones[2]) / 0.04) ** 2))) +
        hiss * 0.42 * Math.max(0, f - 0.45) * (1 + Math.sin(f * 190 + i * 2.4)),
    })
  }
  return slices
}

const BEAT = 0.075

/** Fait entendre la phrase ; rend sa durée en secondes et de quoi l'interrompre, ou null sans audio */
export function speak(list) {
  const audio = audioContext()
  if (!audio) return null
  const from = audio.currentTime + 0.05
  const out = audio.createGain()
  out.gain.value = 0.16
  out.connect(audio.destination)

  const voice = audio.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(138, from)
  const loud = audio.createGain()
  loud.gain.value = 0
  voice.connect(loud)
  const tones = [1, 0.62, 0.36].map((level) => {
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 9
    const gain = audio.createGain()
    gain.gain.value = level * 3
    loud.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    return filter
  })

  const air = audio.createBufferSource()
  air.buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = air.buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  air.loop = true
  const breath = audio.createGain()
  breath.gain.value = 0
  const high = audio.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = 3200
  air.connect(high)
  high.connect(breath)
  breath.connect(out)

  let at = from
  for (const { tones: formants, voiced, hiss, hook, length } of list) {
    tones.forEach((filter, i) => filter.frequency.setTargetAtTime(formants[i], at, 0.018))
    loud.gain.setTargetAtTime(voiced * 0.5, at, 0.012)
    breath.gain.setTargetAtTime(hiss * 0.12, at, 0.008)
    // Implosive : le larynx descend, l'air entre, puis la voyelle éclate
    voice.frequency.setTargetAtTime(hook ? 92 : 138 - ((at - from) / Math.max(1, list.length * BEAT)) * 22, at, hook ? 0.02 : 0.03)
    at += length * BEAT
  }
  loud.gain.setTargetAtTime(0, at, 0.02)
  breath.gain.setTargetAtTime(0, at, 0.02)
  const stop = (when = 0) => {
    voice.stop(when)
    air.stop(when)
  }
  voice.start(from)
  air.start(from)
  stop(at + 0.2)
  return { seconds: at - from, cancel: () => out.gain.setTargetAtTime(0, audio.currentTime, 0.02) }
}
