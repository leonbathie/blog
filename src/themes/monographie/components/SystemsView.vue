<script setup>
import { computed, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import { plain } from '../../../core/reading.js'
import { content, num, t, typeset } from '../text.js'
import ObjectPlate from './ObjectPlate.vue'

/** Les projets : un index alphabétique, comme à la fin d'un livre, puis les systèmes et les machines */
const category = ref('')
const index = computed(() => {
  const groups = new Map()
  const repos = content.value.repos.filter((repo) => !category.value || repo.cat === category.value)
  for (const repo of [...repos].sort((a, b) => plain(a.name).localeCompare(plain(b.name)))) {
    const letter = repo.name[0].toUpperCase()
    if (!groups.has(letter)) groups.set(letter, [])
    groups.get(letter).push(repo)
  }
  return [...groups]
})
const OBJECTS = ['horn', 'gauge', 'lock', 'satellite']
/** « SYS-01 // TARO LEARNING » → « Taro learning » n'aurait pas de sens : on garde le nom, sans le code */
const nameOf = (code) => code.split(/\/\/|:/).at(-1).trim()
</script>

<template>
  <div>
    <section class="mono-wrap">
      <h1 class="mono-hidden">{{ t('projects.title') }}</h1>
      <p class="mono-lead">{{ t('projects.lead', { n: num(content.repos.length) }) }}</p>
      <div class="mono-sift">
        <div class="mono-choices" role="group" :aria-label="t('projects.filter')">
          <button type="button" class="mono-btn" :aria-pressed="!category" @click="category = ''">{{ t('projects.all') }}</button>
          <button v-for="c in content.repoCategories" :key="c.id" type="button" class="mono-btn" :aria-pressed="category === c.id" @click="category = c.id">{{ c.label }}</button>
        </div>
        <a class="mono-link" :href="`${content.profile.links.github}?tab=repositories`" target="_blank" rel="noopener">{{ t('projects.profile') }}</a>
      </div>

      <h2 class="mono-hidden">{{ t('projects.index') }}</h2>
      <dl class="mono-index">
        <div v-for="[letter, repos] in index" :key="letter" class="mono-index__group">
          <span class="mono-index__letter" aria-hidden="true">{{ letter }}</span>
          <div v-for="repo in repos" :key="repo.name" class="mono-index__entry">
            <dt>
              <a :href="repo.url" target="_blank" rel="noopener">{{ repo.name }}</a>
            </dt>
            <dd>
              {{ typeset(repo.desc) }}
              <span class="mono-note">{{ repo.lang }}<template v-if="!repo.public">, {{ t('projects.private') }}</template><template v-if="repo.site">, <a class="mono-link" :href="repo.site" target="_blank" rel="noopener">{{ t('projects.site') }}</a></template></span>
            </dd>
          </div>
        </div>
      </dl>
    </section>

    <section class="mono-wrap mono-part" aria-labelledby="mono-systems">
      <header class="mono-title">
        <h2 id="mono-systems" class="mono-h2">{{ t('projects.systems') }}</h2>
        <p class="mono-note">{{ t('projects.systemsText') }}</p>
      </header>
      <ul class="mono-systems">
        <li v-for="(system, i) in content.systems" :key="system.code">
          <ObjectPlate :name="OBJECTS[i % OBJECTS.length]" :lines="{ pitch: 4.2, amp: 16 }" />
          <div>
            <p class="mono-note">{{ nameOf(system.code) }}</p>
            <h3 class="mono-h3">{{ typeset(system.title) }}</h3>
            <RichText tag="p" :text="typeset(system.text)" />
            <p class="mono-note">{{ system.stack.join(', ') }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section class="mono-wrap mono-part" aria-labelledby="mono-machines">
      <h2 id="mono-machines" class="mono-h2">{{ t('projects.machines') }}</h2>
      <ul class="mono-machines">
        <li v-for="node in content.infrastructure" :key="node.node">
          <h3 class="mono-h3">{{ typeset(node.title) }}</h3>
          <p class="mono-note">{{ nameOf(node.node) }}</p>
          <RichText tag="p" :text="typeset(node.text)" />
        </li>
      </ul>
    </section>
  </div>
</template>

<style>
.mono-index {
  columns: 3 300px;
  column-gap: clamp(28px, 4vw, 64px);
  column-rule: 1px solid var(--mono-hair);
  margin-top: clamp(36px, 4vw, 60px);
}
.mono-index__group {
  display: grid;
  grid-template-columns: 2.6rem minmax(0, 1fr);
  padding-bottom: 20px;
}
.mono-index__letter {
  grid-row: 1 / span 9;
  color: var(--mono-red);
  font: 900 2.6rem/0.86 var(--mono-title);
}
.mono-index__entry {
  grid-column: 2;
  break-inside: avoid;
  padding-bottom: 16px;
  font-size: 1.0625rem;
  line-height: 1.38;
}
.mono-index__entry dt {
  font-size: 1.25rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.mono-index__entry dt a {
  display: block;
  margin-block: -6px;
  padding-block: 6px;
  transition: color 0.2s;
}
.mono-index__entry dt a:hover {
  color: var(--mono-red);
}
.mono-index__entry .mono-note {
  display: block;
  font-size: 1rem;
  font-style: italic;
}
.mono-systems {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(40px, 5vw, 76px) clamp(28px, 4vw, 64px);
}
.mono-systems li {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 18px;
}
.mono-systems li > div {
  display: grid;
  gap: 8px;
}
.mono-systems .mono-object {
  aspect-ratio: 16 / 9;
}
.mono-machines {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 34px clamp(24px, 4vw, 64px);
  margin-top: 34px;
}
.mono-machines li {
  padding-top: 20px;
  border-top: 1px solid var(--mono-ink);
}
.mono-machines p + p {
  margin-top: 10px;
}
@media (max-width: 860px) {
  .mono-systems,
  .mono-machines {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
