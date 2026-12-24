<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useThemes } from '../../../core/themes.js'
import { themeLabel } from '../../leontechlab/i18n.js'
import { content, count, t } from '../text.js'
import Dip from './Dip.vue'
import Go from './Go.vue'
import Patch from './Patch.vue'
import Title from './Title.vue'

/**
 * Pied de page : toutes les formes du blog, chacune en petite tapisserie. Quand on en approche
 * une, son vrai écran passe par-dessus le tissu, rang par rang ; un clic y mène. Au doigt, on
 * ne survole rien : c'est l'écran qui arrive au milieu du téléphone qui se montre.
 */
const { themes, active, archive, setTheme } = useThemes()
const near = ref('')

/** Aperçus par identifiant de forme ; une forme sans image garde le motif de son nom */
const views = Object.fromEntries(
  Object.entries(import.meta.glob('../img/formes/*.webp', { eager: true, import: 'default' })).map(([path, url]) => [path.match(/([\w-]+)\.webp$/)[1], url]),
)
const forms = computed(() =>
  archive ? themes.map((form) => ({ id: form.id, ...themeLabel(form), view: views[form.id] ?? '', here: form.id === active.value.id })) : [],
)
const list = ref(null)
let watcher = null
onMounted(() => {
  if (!list.value || !window.matchMedia('(hover: none)').matches) return
  watcher = new IntersectionObserver((entries) => entries.forEach((entry) => entry.target.classList.toggle('is-seen', entry.isIntersecting)), { rootMargin: '-30% 0px -40%' })
  for (const item of list.value.children) watcher.observe(item)
})
onBeforeUnmount(() => watcher?.disconnect())
function surprise() {
  const others = themes.filter((form) => form.id !== active.value.id)
  setTheme(others[Math.floor(Math.random() * others.length)].id)
}
</script>

<template>
  <footer id="formes" class="tr-sec tr-forms" data-bath="5" data-nav="forms">
    <Dip into="dark" />
    <div class="tr-wrap">
      <template v-if="forms.length">
        <header class="tr-grid tr-head">
          <Title class="tr-h1" :text="t('forms.title', { n: count(forms.length) })" />
          <div class="tr-forms__lead">
            <p class="tr-lead">{{ t('forms.lead') }}</p>
            <button type="button" class="tr-btn" @click="surprise">{{ t('forms.random') }}</button>
          </div>
        </header>

        <ul ref="list" class="tr-cloths" :aria-label="t('forms.list')">
          <li v-for="(f, i) in forms" :key="f.id">
            <component
              :is="f.here ? 'div' : 'button'"
              :type="f.here ? undefined : 'button'"
              :aria-current="f.here || undefined"
              @click="f.here || setTheme(f.id)"
              @pointerenter="near = f.id"
              @pointerleave="near = ''"
              @focus="near = f.id"
              @blur="near = ''"
            >
              <span class="tr-cloths__view">
                <Patch v-if="f.view && !f.here" kind="image" :src="f.view" :thread="3" :delay="(i % 4) * 0.12" />
                <Patch v-else kind="brocade" :text="f.name" :way="{ ground: 2, pick: 1, trim: 4 }" :delay="(i % 4) * 0.12" :stir="near === f.id" />
                <img v-if="f.view && !f.here" :src="f.view" alt="" loading="lazy" />
              </span>
              <span class="tr-h3">{{ f.name }}</span>
              <span v-if="f.here" class="tr-cloths__here">{{ t('forms.here') }}</span>
              <span class="tr-soft">{{ f.summary }}</span>
            </component>
          </li>
        </ul>
      </template>

      <p class="tr-forms__end">
        <span>© {{ new Date().getFullYear() }} {{ content.profile.name }}, {{ content.profile.city }}</span>
        <Go class="tr-link" :to="{ name: 'home' }">{{ t('forms.top') }}</Go>
      </p>
    </div>
  </footer>
</template>

<style>
@property --tr-pass {
  syntax: '<length>';
  inherits: false;
  initial-value: 0px;
}
.tr-forms {
  padding-bottom: 36px;
}
.tr-forms__lead {
  grid-column: 8 / 13;
  display: grid;
  gap: 24px;
  justify-items: start;
}
.tr-cloths {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(36px, 4vw, 64px) var(--tr-gutter);
}
.tr-cloths li > * {
  display: grid;
  gap: 8px;
  align-content: start;
  width: 100%;
  font-size: 16px;
  line-height: 1.45;
  text-align: left;
}
.tr-cloths__view {
  position: relative;
  aspect-ratio: 16 / 10;
  margin-bottom: 8px;
  overflow: hidden;
}
/* Le vrai écran passe comme une trame : seize pixels par duite, qui s'épaississent jusqu'à se toucher */
.tr-cloths img {
  --tr-pass: 0px;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 0;
  -webkit-mask: repeating-linear-gradient(#000 0 var(--tr-pass), transparent var(--tr-pass) 16px);
  mask: repeating-linear-gradient(#000 0 var(--tr-pass), transparent var(--tr-pass) 16px);
  transition: --tr-pass 0.5s var(--tr-ease);
}
.tr-cloths .is-seen img,
.tr-cloths button:hover img,
.tr-cloths button:focus-visible img {
  --tr-pass: 16px;
}
.tr-cloths .tr-h3 {
  text-decoration: underline transparent 4px;
  text-underline-offset: 6px;
  transition: text-decoration-color 0.2s;
}
.tr-cloths button:hover .tr-h3 {
  text-decoration-color: var(--tr-gold);
}
.tr-cloths__here {
  color: var(--tr-thread);
  font-weight: 700;
}
.tr-forms__end {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px 24px;
  margin-top: clamp(64px, 8vw, 128px);
  padding-top: 24px;
  border-top: 2px solid var(--tr-line);
}

@media (max-width: 980px) {
  .tr-cloths {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 860px) {
  .tr-forms__lead {
    grid-column: 1 / -1;
  }
}
</style>
