<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import { content, t } from '../text.js'
import Barcode from './Barcode.vue'

/** Projets : le défilé des noms, les systèmes, puis chaque dépôt comme une étiquette à scanner */
const cat = ref('')
const repos = computed(() => content.value.repos.filter((r) => !cat.value || r.cat === cat.value))
/** Deux rangées qui se croisent ; chaque nom est écrit deux fois pour boucler sans couture */
const ribbons = computed(() => {
  const names = content.value.repos.map((r) => r.name)
  const half = Math.ceil(names.length / 2)
  return [names.slice(0, half), names.slice(half)]
})

// Le ruban ne tourne que lorsqu'il est à l'écran.
const ribbon = ref(null)
const rolling = ref(false)
let observer = null
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => (rolling.value = entry.isIntersecting))
  observer.observe(ribbon.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section id="projets" class="tr-sec tr-cross tr-projects" data-tone="night" data-nav="projects" :aria-label="t('projects.title')">
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <h2 class="tr-h2">{{ t('projects.title') }}</h2>
        <p class="tr-voice">{{ t('projects.lead', { n: content.repos.filter((r) => r.public).length, m: content.repos.length }) }}</p>
      </header>
    </div>

    <div ref="ribbon" class="tr-ribbon" :class="{ 'is-rolling': rolling }" aria-hidden="true">
      <div v-for="(row, r) in ribbons" :key="r" :class="{ 'is-back': r }">
        <span v-for="n in 2" :key="n"
          ><b v-for="(name, i) in row" :key="name" :class="`is-${(i + r) % 3}`">{{ name }}<i /></b
        ></span>
      </div>
    </div>

    <div class="tr-wrap">
      <h3 class="tr-label tr-projects__sub">{{ t('projects.systems') }}</h3>
      <ul class="tr-systems">
        <li v-for="s in content.systems" :key="s.code">
          <p class="tr-label tr-systems__top"><span class="tr-soft">{{ s.code }}</span><span class="tr-pill">{{ s.status }}</span></p>
          <h4 class="tr-h3">{{ s.title }}</h4>
          <RichText tag="p" :text="s.text" />
          <p class="tr-label tr-soft">{{ s.stack.join(' · ') }}</p>
        </li>
      </ul>

      <div class="tr-projects__bar">
        <h3 class="tr-label tr-projects__sub">{{ t('projects.repos') }}</h3>
        <div class="tr-seg" role="group" :aria-label="t('projects.filter')">
          <button type="button" :aria-pressed="!cat" @click="cat = ''">{{ t('projects.all') }}</button>
          <button v-for="c in content.repoCategories" :key="c.id" type="button" :aria-pressed="cat === c.id" @click="cat = c.id">{{ c.label }}</button>
        </div>
      </div>
      <TransitionGroup tag="ul" name="tr-tags" class="tr-tags">
        <li v-for="r in repos" :key="r.name">
          <a class="tr-tag" data-tone="paper" :href="r.url" target="_blank" rel="noopener noreferrer">
            <span class="tr-tag__hole" aria-hidden="true" />
            <span class="tr-label tr-soft">{{ r.lang }}</span>
            <span class="tr-tag__name">{{ r.name }}</span>
            <span class="tr-tag__text">{{ r.desc }}</span>
            <Barcode :text="r.name" />
            <span class="tr-label tr-tag__foot">{{ t(r.public ? 'projects.open' : 'projects.private') }}</span>
          </a>
        </li>
      </TransitionGroup>

      <h3 class="tr-label tr-projects__sub">{{ t('projects.infra') }}</h3>
      <ul class="tr-nodes">
        <li v-for="n in content.infrastructure" :key="n.node">
          <p class="tr-label tr-systems__top"><span class="tr-soft">{{ n.node }}</span><span>{{ n.status }}</span></p>
          <h4 class="tr-h3">{{ n.title }}</h4>
          <RichText tag="p" :text="n.text" />
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-ribbon {
  position: relative;
  display: grid;
  gap: 6px;
  overflow: hidden;
  margin-bottom: clamp(56px, 7vw, 112px);
  background: var(--tr-bg);
}
.tr-ribbon > div {
  display: flex;
  width: max-content;
  animation: tr-roll 60s linear infinite paused;
}
.tr-ribbon > .is-back {
  animation-direction: reverse;
  animation-duration: 74s;
}
.tr-ribbon.is-rolling > div {
  animation-play-state: running;
}
.tr-ribbon:hover > div {
  animation-play-state: paused;
}
@keyframes tr-roll {
  to {
    transform: translateX(-50%);
  }
}
.tr-ribbon span {
  display: flex;
}
.tr-ribbon b {
  display: flex;
  align-items: center;
  font: 900 clamp(48px, 7.4vw, 112px) / 0.92 var(--tr-display);
  font-stretch: 50%;
  text-transform: uppercase;
  white-space: nowrap;
}
.tr-ribbon b.is-1 {
  font-stretch: 150%;
}
.tr-ribbon b.is-2 {
  font-stretch: 88%;
  color: var(--tr-key-night);
}
.tr-ribbon i {
  width: 0.16em;
  height: 0.16em;
  margin-inline: 0.3em;
  border-radius: 50%;
  background: var(--tr-signal);
}

.tr-projects__sub {
  margin-bottom: 18px;
}
.tr-systems {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 var(--tr-gutter);
  margin-bottom: clamp(56px, 7vw, 112px);
}
.tr-systems li,
.tr-nodes li {
  display: grid;
  gap: 14px;
  align-content: start;
  padding-block: 20px 36px;
  border-top: 1px solid var(--tr-line);
  font-size: 16px;
}
.tr-systems li > p:not(.tr-label),
.tr-nodes li > p:not(.tr-label) {
  max-width: 62ch;
}
.tr-systems__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.tr-nodes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 var(--tr-gutter);
}

.tr-projects__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 20px;
}
.tr-projects__bar .tr-projects__sub {
  margin: 0;
}
.tr-tags {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--tr-gutter);
  margin-bottom: clamp(56px, 7vw, 112px);
}
.tr-tag {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  padding: 18px 16px 14px;
  clip-path: polygon(0 0, calc(100% - 26px) 0, 100% 26px, 100% 100%, 0 100%);
  transition: transform 0.35s var(--tr-ease);
}
.tr-tag:hover,
.tr-tag:focus-visible {
  transform: translateY(-6px);
}
.tr-tag:focus-visible {
  outline-offset: -5px;
}
.tr-tag__hole {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--tr-night);
}
.tr-tag__name {
  font: 900 clamp(22px, 2vw, 30px) / 0.95 var(--tr-display);
  font-stretch: 66%;
  text-transform: uppercase;
  overflow-wrap: anywhere;
  transition: font-stretch 0.35s var(--tr-ease);
}
.tr-tag:hover .tr-tag__name {
  font-stretch: 78%;
}
.tr-tag__text {
  flex: 1;
  margin-bottom: 8px;
  font-size: 14.5px;
  line-height: 1.42;
}
.tr-tag__foot {
  color: var(--tr-accent);
}
.tr-tags-enter-active,
.tr-tags-leave-active,
.tr-tags-move {
  transition:
    transform 0.4s var(--tr-ease),
    opacity 0.25s;
}
.tr-tags-enter-from,
.tr-tags-leave-to {
  opacity: 0;
  transform: translateY(24px);
}
.tr-tags-leave-active {
  position: absolute;
  visibility: hidden;
}

/* Colonnes assez larges pour que le plus long des codes-barres garde des modules d'un pixel */
@media (max-width: 1300px) {
  .tr-tags {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 960px) {
  .tr-tags {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 760px) {
  .tr-systems,
  .tr-nodes {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 520px) {
  .tr-tags {
    grid-template-columns: 1fr;
  }
}
</style>
