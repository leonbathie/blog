<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageLink from '../../../components/PageLink.vue'
import { plain, wordsOf } from '../../../core/reading.js'
import { objectOf } from '../objects.js'
import { content, count, month, num, t, typeset } from '../text.js'
import ObjectPlate from './ObjectPlate.vue'

/** Tous les articles, par domaine (dans l'adresse) ou par mot */
const route = useRoute()
const router = useRouter()
const domain = computed(() => {
  const asked = String(route.query.domaine ?? '')
  return content.value.categories.some((c) => c.id === asked) ? asked : ''
})
const choose = (id) => router.replace({ query: id ? { domaine: id } : {} })

const query = ref('')
const articles = computed(() => {
  const words = plain(query.value).split(/\s+/).filter(Boolean)
  return content.value.articles
    .filter((article) => !domain.value || article.category === domain.value)
    .filter((article) => words.every((word) => wordsOf(article).some(({ key }) => key.includes(word))))
})
const found = computed(() => {
  const q = query.value.trim()
  if (!q) return ''
  const n = articles.value.length
  return n > 1 ? t('articles.found', { n: num(n), q }) : t(n ? 'articles.one' : 'articles.none', { q })
})
function reset() {
  query.value = ''
  choose('')
}
const domainOf = (article) => content.value.categories.find((c) => c.id === article.category)?.label
</script>

<template>
  <section class="mono-wrap mono-articles">
    <h1 class="mono-hidden">{{ t('articles.title') }}</h1>
    <p class="mono-lead">{{ t('articles.lead', { count: count(content.articles.length) }) }}</p>

    <div class="mono-sift">
      <div class="mono-choices" role="group" :aria-label="t('articles.filter')">
        <button type="button" class="mono-btn" :aria-pressed="!domain" @click="choose('')">{{ t('articles.all') }}</button>
        <button v-for="c in content.categories" :key="c.id" type="button" class="mono-btn" :aria-pressed="domain === c.id" @click="choose(c.id)">{{ c.label }}</button>
      </div>
      <input v-model="query" type="search" class="mono-input" :placeholder="t('articles.search')" :aria-label="t('articles.search')" />
    </div>
    <p class="mono-sift__found" role="status">{{ found }}</p>

    <ol class="mono-catalogue">
      <li v-for="article in articles" :key="article.slug">
        <PageLink class="mono-entry" :to="{ name: 'article', params: { slug: article.slug } }">
          <ObjectPlate :name="objectOf(article)" />
          <span class="mono-entry__text">
            <h2 class="mono-h3">{{ typeset(article.title) }}</h2>
            <span>{{ typeset(article.abstract) }}</span>
          </span>
          <span class="mono-note mono-entry__facts">
            <span>{{ month(article.date) }}</span>
            <span>{{ domainOf(article) }}</span>
            <span>{{ t('reader.minutes', { n: article.readTime }) }}</span>
          </span>
        </PageLink>
      </li>
    </ol>
    <button v-if="!articles.length" type="button" class="mono-btn" @click="reset">{{ t('articles.reset') }}</button>
  </section>
</template>

<style>
.mono-sift {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 32px;
  margin-top: 34px;
}
.mono-sift > .mono-link {
  padding-block: 7px;
}
.mono-choices {
  display: flex;
  flex-wrap: wrap;
}
.mono-choices .mono-btn {
  margin: 0 -1px -1px 0;
}
.mono-input {
  flex: 1 1 240px;
  min-width: 0;
  max-width: 400px;
  height: 46px;
  padding: 4px 2px 6px;
  border: 0;
  border-bottom: 1px solid var(--mono-ink);
  background: none;
  color: inherit;
  font: italic 1.1875rem/1.3 var(--mono-text);
}
.mono-input::placeholder {
  color: var(--mono-soft);
  opacity: 1;
}
.theme-monographie .mono-input:focus-visible {
  outline: none;
  border-bottom: 2px solid var(--mono-red);
}
.mono-sift__found {
  min-height: 1.6em;
  margin-top: 14px;
  font-style: italic;
}
.mono-catalogue > li {
  border-top: 1px solid var(--mono-hair);
}
.mono-entry {
  display: grid;
  grid-template-columns: minmax(170px, 3fr) 8fr minmax(150px, 2fr);
  gap: clamp(20px, 3vw, 48px);
  padding-block: 30px 32px;
}
.mono-entry__text {
  display: grid;
  align-content: center;
  gap: 12px;
  max-width: 41em;
}
.mono-entry h2 {
  font-size: clamp(1.5rem, 2.3vw, 2.125rem);
  font-weight: 500;
  transition: color 0.2s;
}
.mono-entry:hover h2 {
  color: var(--mono-red);
}
.mono-entry__facts {
  display: grid;
  align-content: center;
  gap: 2px;
}
@media (max-width: 860px) {
  .mono-entry {
    grid-template-columns: minmax(110px, 2fr) 5fr;
    gap: 10px 20px;
  }
  .mono-entry .mono-object {
    align-self: start;
    grid-row: span 2;
  }
  .mono-entry__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 16px;
  }
}
@media (max-width: 560px) {
  .mono-choices {
    width: 100%;
  }
  .mono-choices .mono-btn {
    flex: 1 1 40%;
  }
  .mono-entry {
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 10px 16px;
  }
  .mono-entry__text > span {
    display: none;
  }
  .mono-entry h2 {
    font-size: 1.3rem;
    hyphens: auto;
    overflow-wrap: anywhere;
  }
}
</style>
