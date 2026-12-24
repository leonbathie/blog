<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useCanvas } from '../../../core/canvas.js'
import { compressionRate, IMPLOSIVE_RE, IMPLOSIVES, morphTokens, PULAAR_SAMPLES, splitWords, standardTokens } from '../../../core/lab-math.js'
import { mix, smooth } from '../../../core/motion.js'
import { rule } from '../etching.js'
import { inks } from '../print.js'
import { num, pct, t } from '../text.js'
import { sounds, spectrum, speak } from '../voice.js'

/** Fig. 3 : la même phrase composée au plomb de deux façons, et son spectre */
const text = ref(PULAAR_SAMPLES[0].text)
const field = ref(null)
const tongue = computed(() => (text.value === PULAAR_SAMPLES[2].text ? 'wo' : 'ff'))

/** Caractères de plomb, mot par mot : [[{ text, tail, hook }]] */
const compose = (cut) => splitWords(text.value).map((word) => cut([word]).map((piece) => ({ text: piece.replace(/^##/, ''), tail: piece.startsWith('##'), hook: IMPLOSIVE_RE.test(piece) })))
const cuts = computed(() => [
  { id: 'standard', words: compose(standardTokens) },
  { id: 'morph', words: compose(morphTokens) },
])
const size = (cut) => cut.words.flat().length
const gain = computed(() => compressionRate({ length: size(cuts.value[0]) }, { length: size(cuts.value[1]) }))

async function insert(char) {
  const el = field.value
  const [from, to] = [el.selectionStart ?? text.value.length, el.selectionEnd ?? text.value.length]
  text.value = text.value.slice(0, from) + char + text.value.slice(to)
  await nextTick()
  el.focus()
  el.setSelectionRange(from + char.length, from + char.length)
}

/* ---------- Le spectre ---------- */
const LINES = 58
const phrase = computed(() => sounds(text.value.slice(0, 160)))
const slices = computed(() => (phrase.value.length ? spectrum(phrase.value, LINES) : []))
const canvas = ref(null)
let voice = null
let began = 0
const { wake } = useCanvas(canvas, draw, { repaint: [slices, inks], margin: '120px 0px' })

function listen() {
  voice?.cancel()
  voice = speak(phrase.value)
  began = performance.now()
  wake()
}
onBeforeUnmount(() => voice?.cancel())

function draw(ctx, { w, h, now, still: calm }) {
  const { ink, paper, hot } = inks.value
  const narrow = w < 620
  const lean = narrow ? 20 : w * 0.1
  const [x0, x1] = [narrow ? 2 : 10, w - lean - (narrow ? 2 : 10)]
  const [back, front] = [h * 0.34, h - 38]
  const tall = h * 0.29
  const points = narrow ? 110 : 210
  // Pendant l'écoute, l'instant que l'on entend se soulève
  const heard = voice ? ((now - began) / 1000 / voice.seconds) * LINES : -9
  if (voice && heard > LINES + 2) voice = null

  slices.value.forEach((slice, i) => {
    const k = i / (LINES - 1)
    const [x, y] = [mix(x0 + lean, x0, k), mix(back, front, k)]
    const near = voice ? Math.exp(-(((i - heard) / 1.6) ** 2)) : 0
    const path = []
    for (let p = 0; p <= points; p++) {
      const f = p / points
      const edge = smooth(0, 0.03, f) * smooth(1, 0.96, f)
      const energy = slice.at(f) * edge * (0.9 + near * 0.8)
      path.push(x + f * (x1 - x0), y - energy * tall, 0.42 + Math.min(1.5, energy * 1.5) + near * 0.5)
    }
    ctx.beginPath()
    ctx.moveTo(x, y + 2)
    for (let p = 0; p < path.length; p += 3) ctx.lineTo(path[p], path[p + 1])
    ctx.lineTo(x + x1 - x0, y + 2)
    ctx.fillStyle = paper
    ctx.fill()
    ctx.fillStyle = slice.hook || near > 0.4 ? hot : ink
    rule(ctx, path)
  })

  ctx.fillStyle = ink
  ctx.font = `${narrow ? 14 : 16}px "Libertinus Serif", Georgia, serif`
  for (let khz = 0; khz <= 4; khz++) {
    const x = x0 + (khz / 4) * (x1 - x0)
    ctx.fillRect(Math.min(x1 - 1, x), front + 4, 1, 7)
    ctx.textAlign = khz === 0 ? 'left' : khz === 4 ? 'right' : 'center'
    ctx.fillText(`${khz} kHz`, x, front + 28)
  }
  return !!voice && !calm
}
</script>

<template>
  <div class="mono-lab">
    <div class="mono-type">
      <label class="mono-note" for="mono-phrase">{{ t('lab.pulaar.input') }}</label>
      <input id="mono-phrase" ref="field" v-model="text" class="mono-input" type="text" maxlength="160" autocomplete="off" autocapitalize="off" spellcheck="false" :lang="tongue" />
      <div class="mono-type__tools">
        <div role="group" :aria-label="t('lab.pulaar.letters')">
          <button v-for="char in IMPLOSIVES" :key="char" type="button" class="mono-sort is-key" @click="insert(char)">{{ char }}</button>
        </div>
        <div class="mono-choices" role="group" :aria-label="t('lab.pulaar.samples')">
          <button v-for="(sample, i) in PULAAR_SAMPLES" :key="i" type="button" class="mono-btn" :aria-pressed="text === sample.text" @click="text = sample.text">{{ t('lab.pulaar.sampleNames')[i] }}</button>
        </div>
      </div>

      <div v-for="cut in cuts" :key="cut.id" class="mono-type__line">
        <h2>
          {{ t(`lab.pulaar.${cut.id}`) }}
          <span class="mono-note">{{ t('lab.pulaar.pieces', { n: num(size(cut)) }) }}</span>
        </h2>
        <p :lang="tongue">
          <span v-for="(word, i) in cut.words" :key="i" class="mono-word"><span v-for="(piece, j) in word" :key="j" class="mono-sort" :class="{ 'is-hook': piece.hook && word.length > 1 && cut.id === 'standard' }">{{ piece.text }}</span></span>
          <template v-if="!cut.words.length">{{ t('lab.pulaar.empty') }}</template>
        </p>
      </div>
      <p v-if="cuts[0].words.length" class="mono-lab__verdict" role="status">{{ gain ? t('lab.pulaar.gain', { n: pct(gain) }) : t('lab.pulaar.same') }}</p>
    </div>

    <canvas v-show="slices.length" ref="canvas" class="mono-lab__figure" role="img" :aria-label="t('lab.pulaar.alt')" />
    <div class="mono-lab__legend">
      <p class="mono-note">{{ t('lab.pulaar.voice') }}</p>
      <button type="button" class="mono-btn" :disabled="!slices.length" @click="listen">{{ t('lab.pulaar.play') }}</button>
    </div>
  </div>
</template>

<style>
.mono-type {
  display: grid;
  gap: 14px;
}
.mono-type .mono-input {
  width: 100%;
  max-width: none;
  height: auto;
  padding: 6px 0 10px;
  font: 500 clamp(1.5rem, 3vw, 2.4rem)/1.25 var(--mono-text);
}
.mono-type__tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 14px 28px;
}
.mono-type__line {
  margin-top: 14px;
}
.mono-type__line h2 {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 14px;
  margin-bottom: 12px;
  font-size: 1.25rem;
  font-weight: 600;
}
.mono-type__line p {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.mono-word {
  display: inline-flex;
}
/* Un caractère de plomb : une tige biseautée, le côté dans l'ombre */
.mono-sort {
  display: inline-grid;
  place-items: center;
  min-width: 34px;
  height: 48px;
  margin-right: 2px;
  padding: 0 7px 3px;
  border: 1px solid var(--mono-ink);
  background: linear-gradient(var(--mono-shade), var(--mono-paper));
  box-shadow:
    inset 1px 1px 0 var(--mono-paper),
    inset 0 -4px 0 var(--mono-hair);
  font-size: 1.5rem;
  line-height: 1;
}
.mono-sort.is-hook {
  border-color: var(--mono-red);
  color: var(--mono-red);
}
button.mono-sort {
  min-width: 46px;
  transition: transform 0.12s;
}
button.mono-sort:hover {
  color: var(--mono-red);
}
button.mono-sort:active {
  transform: translateY(2px);
}
</style>
