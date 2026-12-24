<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { plain, wordsOf } from '../../../core/reading.js'
import { useThemes } from '../../../core/themes.js'
import { LABS } from '../labs.js'
import { onPlate, turnOver } from '../print.js'
import { content, lang, setLang, t, typeset } from '../text.js'

/** La recherche (Ctrl K) : articles, dépôts, figures, pages, formes et réglages */
const props = defineProps({ go: { type: Function, required: true } })
const emit = defineEmits(['close'])
const { themes, active, archive, setTheme } = useThemes()
const router = useRouter()

const query = ref('')
const at = ref(0)
const field = ref(null)
const list = ref(null)
const dialog = ref(null)

const visit = (to) => () => props.go(to)
const entries = computed(() => [
  ...content.value.articles.map((article) => ({ kind: 'article', label: typeset(article.title), deep: article, run: visit({ name: 'article', params: { slug: article.slug } }) })),
  ...LABS.map((lab) => ({ kind: 'lab', label: t(`lab.${lab.id}.title`), more: t(`lab.${lab.id}.text`), run: visit({ name: 'lab', params: { module: lab.id } }) })),
  ...['home', 'articles', 'projects', 'lab', 'about'].map((name) => ({ kind: 'page', label: t(`nav.${name}`), run: visit({ name }) })),
  { kind: 'page', label: t('find.game'), run: visit({ name: 'arena' }) },
  ...content.value.repos.map((repo) => ({ kind: 'repo', label: repo.name, more: repo.desc, run: () => window.open(repo.url, '_blank', 'noopener') })),
  { kind: 'action', label: t(onPlate.value ? 'tools.paper' : 'tools.metal'), run: turnOver },
  { kind: 'action', label: t('tools.lang'), run: () => setLang(lang.value === 'fr' ? 'en' : 'fr') },
  ...(archive ? themes.filter(({ id }) => id !== active.value.id).map((theme) => ({ kind: 'form', label: theme.name, more: theme.summary, run: () => setTheme(theme.id) })) : []),
])

/** Un mot du titre compte plus qu'un mot de la description, lui-même plus qu'un mot du texte */
function score(entry, words) {
  const [label, more] = [plain(entry.label), plain(entry.more ?? '')]
  let total = 0
  for (const word of words) {
    if (label.startsWith(word)) total += 6
    else if (label.includes(word)) total += 4
    else if (more.includes(word)) total += 2
    else if (entry.deep && wordsOf(entry.deep).some(({ key }) => key.includes(word))) total += 1
    else return 0
  }
  return total
}
const results = computed(() => {
  const words = plain(query.value).split(/\s+/).filter(Boolean)
  if (!words.length) return entries.value.filter(({ kind }) => kind !== 'repo').slice(0, 18)
  return entries.value
    .map((entry) => ({ entry, points: score(entry, words) }))
    .filter(({ points }) => points)
    .sort((a, b) => b.points - a.points)
    .slice(0, 24)
    .map(({ entry }) => entry)
})
watch(query, () => (at.value = 0))
watch(at, async () => {
  await nextTick()
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
})

function choose(entry) {
  if (!entry) return
  emit('close')
  entry.run()
}
function onKey(event) {
  const count = results.value.length
  if (event.key === 'ArrowDown') at.value = (at.value + 1) % Math.max(1, count)
  else if (event.key === 'ArrowUp') at.value = (at.value - 1 + count) % Math.max(1, count)
  else if (event.key === 'Enter') choose(results.value[at.value])
  else if (event.key === 'Tab') field.value?.focus()
  else return
  event.preventDefault()
}
// Le bouton « Retour » du téléphone ferme la recherche avec la page
const stop = router.afterEach(() => emit('close'))
onMounted(() => {
  dialog.value.showModal()
  field.value.focus()
})
onBeforeUnmount(stop)
</script>

<template>
  <dialog ref="dialog" class="mono-find" :aria-label="t('find.title')" @keydown="onKey" @cancel.prevent="$emit('close')" @click.self="$emit('close')">
    <div class="mono-find__card">
      <input
        ref="field"
        v-model="query"
        class="mono-input"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-controls="mono-found"
        :aria-activedescendant="results.length ? `mono-found-${at}` : undefined"
        :placeholder="t('find.placeholder')"
        :aria-label="t('find.title')"
        autocomplete="off"
        spellcheck="false"
      />
      <ul id="mono-found" ref="list" role="listbox" :aria-label="t('find.title')">
        <li v-for="(entry, i) in results" :id="`mono-found-${i}`" :key="`${entry.kind} ${entry.label}`" role="option" :aria-selected="i === at" @pointermove="at = i" @click="choose(entry)">
          <span>{{ entry.label }}</span>
          <em>{{ t(`find.groups.${entry.kind}`) }}</em>
        </li>
      </ul>
      <p class="mono-note" role="status">{{ results.length ? t('find.keys') : t('find.none', { q: query }) }}</p>
    </div>
  </dialog>
</template>

<style>
.mono-find {
  width: 100vw;
  max-width: none;
  height: 100dvh;
  max-height: none;
  padding: clamp(12px, 10vh, 110px) 16px 16px;
  border: 0;
  background: none;
  color: var(--mono-ink);
}
/* Le fond se couvre de lignes, comme une planche que l'on ombre */
.mono-find::backdrop {
  background: repeating-linear-gradient(0deg, rgb(11 21 18 / 0.82) 0 2.4px, rgb(11 21 18 / 0.42) 2.4px 4px);
}
.mono-find__card {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 12px;
  width: min(100%, 720px);
  max-height: min(100%, 680px);
  margin-inline: auto;
  padding: 24px 28px 20px;
  border: 3px double var(--mono-ink);
  background: var(--mono-paper);
}
.mono-find .mono-input {
  width: 100%;
  max-width: none;
  height: auto;
  padding: 4px 0 10px;
  font-size: clamp(1.4rem, 4vw, 1.9rem);
}
.mono-find ul {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.mono-find li {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 16px;
  padding: 10px;
  line-height: 1.3;
  cursor: pointer;
}
.mono-find li + li {
  border-top: 1px solid var(--mono-hair);
}
.mono-find li em {
  color: var(--mono-soft);
}
.mono-find li[aria-selected='true'] {
  background: var(--mono-ink);
  color: var(--mono-paper);
}
.mono-find li[aria-selected='true'] em {
  color: inherit;
}
</style>
