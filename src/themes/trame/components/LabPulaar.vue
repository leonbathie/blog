<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import { IMPLOSIVES, IMPLOSIVE_RE, PULAAR_SAMPLES, compressionRate, morphTokens, splitWords, standardTokens } from '../../../core/lab-math.js'
import { string } from '../sound.js'
import { num, pct, t } from '../text.js'

/** Le même texte, coupé par deux tokenizers : des chutes de tissu d'un côté, des mots entiers de l'autre */
const text = ref(PULAAR_SAMPLES[0].text)
const tongue = computed(() => (text.value === PULAAR_SAMPLES[2].text ? 'wo' : 'ff'))
const field = ref(null)

/** Morceaux rangés mot par mot : [[{ text, tail, hook, n }]] */
function rows(cut) {
  let n = 0
  return splitWords(text.value).map((word) =>
    cut([word]).map((token) => ({ text: token.replace(/^##/, ''), tail: token.startsWith('##'), hook: IMPLOSIVE_RE.test(token), n: n++ })),
  )
}
const cuts = computed(() => [
  { id: 'standard', words: rows(standardTokens) },
  { id: 'morph', words: rows(morphTokens) },
])
const size = (cut) => cut.words.reduce((n, w) => n + w.length, 0)
const gain = computed(() => compressionRate({ length: size(cuts.value[0]) }, { length: size(cuts.value[1]) }))

async function insert(char) {
  const el = field.value
  const [from, to] = [el.selectionStart ?? text.value.length, el.selectionEnd ?? text.value.length]
  text.value = text.value.slice(0, from) + char + text.value.slice(to)
  await nextTick()
  el.focus()
  el.setSelectionRange(from + char.length, from + char.length)
}

/* ---------- Écouter : une note par morceau ---------- */
const playing = ref('')
let timers = []
function hush() {
  timers.forEach(clearTimeout)
  timers = []
  playing.value = ''
}
function listen() {
  hush()
  let at = 0
  for (const cut of cuts.value) {
    for (const token of cut.words.flat()) {
      const beat = 70 + token.text.length * 26
      timers.push(
        setTimeout(() => {
          playing.value = `${cut.id}:${token.n}`
          string(token.hook ? 14 + (token.text.length % 5) : 3 + token.text.length)
        }, at),
      )
      at += beat
    }
    at += 460
  }
  timers.push(setTimeout(hush, at))
}
onBeforeUnmount(hush)
</script>

<template>
  <div class="tr-lab">
    <div class="tr-lab__side">
      <h3 class="tr-h2">{{ t('lab.pulaar.title') }}</h3>
      <RichText tag="p" :text="t('lab.pulaar.text')" />
      <div class="tr-seg" role="group" :aria-label="t('lab.pulaar.samples')">
        <button v-for="(s, i) in PULAAR_SAMPLES" :key="s.text" type="button" :data-text="t('lab.pulaar.names')[i]" :aria-pressed="text === s.text" @click="text = s.text">
          {{ t('lab.pulaar.names')[i] }}
        </button>
      </div>
      <label class="tr-field">
        <span>{{ t('lab.pulaar.field') }}</span>
        <textarea ref="field" v-model="text" rows="2" maxlength="140" spellcheck="false" />
      </label>
      <div class="tr-keys" role="group" :aria-label="t('lab.pulaar.keys')">
        <button v-for="char in IMPLOSIVES" :key="char" type="button" lang="ff" :aria-label="t('lab.pulaar.key', { c: char })" @click="insert(char)">{{ char }}</button>
      </div>
    </div>

    <div class="tr-lab__main">
      <section v-for="cut in cuts" :key="cut.id" class="tr-cut" :class="`is-${cut.id}`">
        <header>
          <h4>{{ t(`lab.pulaar.${cut.id}`) }}</h4>
          <span class="tr-num">{{ t('lab.pulaar.tokens', { n: num(size(cut)) }) }}</span>
        </header>
        <p :lang="tongue">
          <span v-for="(word, w) in cut.words" :key="w" class="tr-cut__word"
            ><b
              v-for="token in word"
              :key="token.n"
              :class="{ 'is-hook': token.hook, 'is-tail': token.tail, 'is-on': playing === `${cut.id}:${token.n}` }"
              :style="{ '--shift': `${((token.n * 7) % 5) - 2}px` }"
              >{{ token.text }}</b
            >{{ ' ' }}</span
          >
        </p>
      </section>
      <div class="tr-lab__verdict">
        <p role="status"><strong class="tr-lab__value">{{ pct(-gain).replace('-', '\u2212') }}</strong> <span>{{ t('lab.pulaar.gain') }}</span></p>
        <button type="button" class="tr-btn" @click="listen">{{ t('lab.pulaar.play') }}</button>
      </div>
    </div>
  </div>
</template>

<style>
.tr-field span {
  font-weight: 500;
}
.tr-field textarea {
  display: block;
  width: 100%;
  margin-top: 8px;
  padding: 12px 14px;
  border: 0;
  border-bottom: 4px solid var(--tr-deep);
  border-radius: 0;
  background: color-mix(in oklab, var(--tr-cotton) 62%, transparent);
  font: 400 20px/1.4 var(--tr-text);
  /* Le champ suit son texte ; la poignée du navigateur coûterait une saccade à sa première apparition */
  field-sizing: content;
  min-height: calc(2lh + 24px);
  resize: none;
}
.tr-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tr-keys button {
  width: 60px;
  height: 64px;
  background: var(--tr-deep);
  color: var(--tr-cotton);
  font: 800 34px/1 var(--tr-display);
  transition:
    transform 0.2s var(--tr-ease),
    background-color 0.2s,
    color 0.2s;
}
.tr-keys button:hover {
  background: var(--tr-gold);
  color: var(--tr-dark);
}
.tr-keys button:active {
  transform: translateY(4px);
}

/* Chutes de tissu, coupées aux ciseaux cranteurs : les crans sont peints à la couleur du bain,
   car une découpe (clip-path) coûterait une saccade à sa première apparition */
.tr-cut {
  padding-block: 14px 30px;
  border-top: 2px solid var(--tr-line);
}
.tr-cut header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.tr-cut h4 {
  font-weight: 700;
}
.tr-cut p {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  margin-top: 16px;
}
.tr-cut__word {
  display: inline-flex;
}
.tr-cut b {
  --weave:
    conic-gradient(from 225deg at 100% 50%, var(--tr-bg) 90deg, transparent 91deg) 0 4.83px / 5px 9.667px repeat-y,
    conic-gradient(from 45deg at 0 50%, var(--tr-bg) 90deg, transparent 91deg) 100% 4.83px / 5px 9.667px repeat-y,
    repeating-linear-gradient(90deg, rgb(0 0 0 / 0.16) 0 1px, transparent 1px 4px), repeating-linear-gradient(rgb(255 255 255 / 0.1) 0 1px, transparent 1px 4px);
  display: grid;
  place-items: center;
  min-width: 34px;
  height: 58px;
  padding: 0 14px;
  background: var(--weave), var(--tr-deep);
  color: var(--tr-cotton);
  font: 800 clamp(22px, 2vw, 29px) / 1 var(--tr-display);
  transition:
    transform 0.2s var(--tr-ease),
    background-color 0.2s;
}
.tr-cut.is-standard b {
  transform: translateY(calc(var(--shift) * 2));
}
.tr-cut b.is-tail {
  background: var(--weave), var(--tr-mid);
}
.tr-cut b.is-hook {
  background: var(--weave), var(--tr-gold);
  color: var(--tr-dark);
}
.tr-cut b.is-on {
  transform: translateY(-14px);
}
</style>
