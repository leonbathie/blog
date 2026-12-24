<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import { IMPLOSIVES, IMPLOSIVE_RE, PULAAR_SAMPLES, compressionRate, morphTokens, splitWords, standardTokens } from '../../../core/lab-math.js'
import { letter } from '../glyphs.js'
import { string } from '../sound.js'
import { num, pct, t } from '../text.js'

/** Le même texte, découpé par deux tokenizers : des miettes d'un côté, des mots de l'autre */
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

/** Pastilles d'une lettre, en un seul tracé */
const disc = ([x, y], r) => `M${x + 0.5 - r} ${y + 0.5}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const keys = IMPLOSIVES.map((char) => {
  const cells = letter(char)
  return { char, on: cells.filter((c) => c[2]).map((c) => disc(c, 0.46)).join(''), off: cells.filter((c) => !c[2]).map((c) => disc(c, 0.09)).join('') }
})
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
      <h3 class="tr-lab__title">{{ t('lab.pulaar.title') }}</h3>
      <RichText tag="p" :text="t('lab.pulaar.text')" />
      <div class="tr-seg" role="group" :aria-label="t('lab.pulaar.samples')">
        <button v-for="(s, i) in PULAAR_SAMPLES" :key="s.text" type="button" :aria-pressed="text === s.text" @click="text = s.text">
          {{ t('lab.pulaar.names')[i] }}
        </button>
      </div>
      <label class="tr-field">
        <span class="tr-label">{{ t('lab.pulaar.field') }}</span>
        <textarea ref="field" v-model="text" rows="2" maxlength="140" spellcheck="false" />
      </label>
      <div class="tr-keys" role="group" :aria-label="t('lab.pulaar.keys')">
        <button v-for="k in keys" :key="k.char" type="button" :aria-label="t('lab.pulaar.key', { c: k.char })" @click="insert(k.char)">
          <svg viewBox="0 0 7 11" aria-hidden="true"><path :d="k.on" /><path :d="k.off" /></svg>
        </button>
      </div>
    </div>

    <div class="tr-lab__main">
      <section v-for="cut in cuts" :key="cut.id" class="tr-cut" :class="`is-${cut.id}`">
        <header class="tr-label">
          <h4>{{ t(`lab.pulaar.${cut.id}`) }}</h4>
          <span class="tr-num">{{ t('lab.pulaar.tokens', { n: num(size(cut)) }) }}</span>
        </header>
        <p :lang="tongue">
          <span v-for="(word, w) in cut.words" :key="w" class="tr-cut__word"
            ><b v-for="token in word" :key="token.n" :class="{ 'is-hook': token.hook, 'is-tail': token.tail, 'is-on': playing === `${cut.id}:${token.n}` }">{{
              token.text
            }}</b
            >{{ ' ' }}</span
          >
        </p>
      </section>
      <div class="tr-lab__verdict">
        <p role="status"><strong class="tr-big">{{ pct(-gain).replace('-', '\u2212') }}</strong> <span class="tr-voice">{{ t('lab.pulaar.gain') }}</span></p>
        <button type="button" class="tr-btn" @click="listen">{{ t('lab.pulaar.play') }}</button>
      </div>
    </div>
  </div>
</template>

<style>
.tr-field textarea {
  display: block;
  width: 100%;
  margin-top: 6px;
  padding: 12px 14px;
  border: 1px solid var(--tr-fg);
  border-radius: 0;
  background: transparent;
  font: 500 18px/1.4 var(--tr-text);
  resize: vertical;
}
.tr-keys {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tr-keys button {
  width: 58px;
  height: 84px;
  padding: 9px;
  background: var(--tr-night);
  color: var(--tr-signal);
  transition:
    transform 0.2s var(--tr-ease),
    background-color 0.2s;
}
.tr-keys button:hover {
  background: var(--tr-key);
  color: #fff;
}
.tr-keys button:active {
  transform: translateY(4px);
}
.tr-keys svg {
  width: 100%;
  height: 100%;
  fill: currentColor;
}
.tr-cut {
  padding-block: 16px 26px;
  border-top: 1px solid var(--tr-line);
}
.tr-cut header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.tr-cut p {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  margin-top: 14px;
}
.tr-cut__word {
  display: inline-flex;
  gap: 3px;
}
.tr-cut b {
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 54px;
  padding: 0 7px;
  background: var(--tr-night);
  color: var(--tr-signal);
  font: 900 clamp(20px, 2vw, 28px) / 1 var(--tr-display);
  font-stretch: 70%;
  transition:
    transform 0.18s var(--tr-ease),
    background-color 0.18s;
}
.tr-cut b.is-hook {
  background: var(--tr-key);
  color: #fff;
}
.tr-cut b.is-tail {
  background: transparent;
  color: inherit;
  box-shadow: inset 0 0 0 2px currentColor;
}
.tr-cut b.is-on {
  transform: translateY(-12px) scaleY(1.24);
}
</style>
