<script setup>
import { computed } from 'vue'
import PageLink from '../../../components/PageLink.vue'
import { LABS } from '../labs.js'
import { objectOf } from '../objects.js'
import { content, figure, lang, month, t, typeset } from '../text.js'
import { letterRelief } from '../workshop.js'
import ArticleCard from './ArticleCard.vue'
import Frontispiece from './Frontispiece.vue'
import ObjectPlate from './ObjectPlate.vue'
import Print from './Print.vue'

/** Page de titre : le nom est sur la planche, au-dessus (Plate.vue) */
defineProps({
  /** Nombre de lignes de la planche */
  lines: { type: Number, default: 0 },
  /** #/arene : le jeu du frontispice s'ouvre tout de suite */
  playing: Boolean,
})
defineEmits(['play', 'close'])

const profile = computed(() => content.value.profile)
const latest = computed(() => content.value.articles[0])
const others = computed(() => content.value.articles.slice(1))
const place = computed(() => `${profile.value.city}, ${profile.value.country}`)

const FACE = '800 $px Playfair, Georgia, serif'
/** Lignes en biais : à plat, elles avaleraient le signe moins */
const NUMBERS = { pitch: 3.4, angle: -0.5, amp: 8, base: 0.13, tone: 0.42 }
/** Un chiffre clé, gravé comme le nom de la page de titre */
const engrave = (text) => (w, h) => letterRelief([text], { w: Math.round(w * 2), h: Math.round(h * 2), font: FACE, fit: 1.05 })
</script>

<template>
  <div class="mono-home">
    <h1 class="mono-hidden">{{ profile.name }}</h1>

    <section class="mono-wrap mono-letter">
      <p class="mono-letter__who">
        <strong>{{ profile.role }}</strong>
        {{ place }}
      </p>
      <p class="mono-lead">{{ typeset(profile.tagline[lang]) }}</p>
      <p class="mono-note mono-letter__hint">{{ t('home.hint', { n: lines || 74 }) }}</p>
    </section>

    <section class="mono-wrap mono-part">
      <PageLink class="mono-latest" :to="{ name: 'article', params: { slug: latest.slug } }">
        <ObjectPlate :name="objectOf(latest)" :lines="{ pitch: 5.2, amp: 22, base: 0.18 }" />
        <span class="mono-latest__text">
          <span class="mono-note">{{ t('home.latest') }}, {{ month(latest.date) }}</span>
          <h2 class="mono-h2">{{ typeset(latest.title) }}</h2>
          <span class="mono-latest__abstract">{{ typeset(latest.abstract) }}</span>
          <span class="mono-btn">{{ t('home.read') }}</span>
        </span>
      </PageLink>
    </section>

    <section class="mono-wrap mono-part" aria-labelledby="mono-plates">
      <header class="mono-title">
        <h2 id="mono-plates" class="mono-h2">{{ t('home.plates') }}</h2>
        <p class="mono-note">{{ t('home.platesText') }}</p>
        <PageLink class="mono-link" :to="{ name: 'articles' }">{{ t('home.all') }}</PageLink>
      </header>
      <ul class="mono-grid">
        <li v-for="article in others" :key="article.slug"><ArticleCard :article="article" /></li>
      </ul>
    </section>

    <Frontispiece :playing="playing" @play="$emit('play')" @close="$emit('close')" />

    <section class="mono-wrap mono-part" aria-labelledby="mono-lab">
      <header class="mono-title">
        <h2 id="mono-lab" class="mono-h2">{{ t('home.lab') }}</h2>
        <p class="mono-note">{{ t('home.labText') }}</p>
      </header>
      <ul class="mono-figures">
        <li v-for="(lab, i) in LABS" :key="lab.id">
          <PageLink class="mono-card" :to="{ name: 'lab', params: { module: lab.id } }">
            <ObjectPlate :name="lab.object" />
            <span class="mono-note">{{ t('lab.figure', { n: i + 1 }) }}</span>
            <h3 class="mono-h3">{{ t(`lab.${lab.id}.title`) }}</h3>
          </PageLink>
        </li>
      </ul>
    </section>

    <section class="mono-wrap mono-part" aria-labelledby="mono-numbers">
      <h2 id="mono-numbers" class="mono-hidden">{{ t('home.figures') }}</h2>
      <hr class="mono-rule" />
      <ul class="mono-numbers">
        <li v-for="item in profile.highlights" :key="item.label">
          <PageLink :to="{ name: 'articles', query: { domaine: item.category } }">
            <span class="mono-numbers__plate"><Print :id="`${item.value} ${lang}`" :source="engrave(figure(item.value))" :lines="NUMBERS" /></span>
            <span class="mono-hidden">{{ figure(item.value) }}</span>
            <strong>{{ item.label }}</strong>
            <span class="mono-note">{{ item.note }}</span>
          </PageLink>
        </li>
      </ul>
      <hr class="mono-rule" />
    </section>
  </div>
</template>

<style>
.mono-letter {
  display: grid;
  grid-template-columns: 3fr 7fr 3fr;
  align-items: start;
  gap: 24px clamp(24px, 4vw, 72px);
  padding-top: 26px;
}
.mono-letter__who strong {
  display: block;
  font-weight: 600;
}
.mono-letter__hint {
  font-style: italic;
}
.mono-latest {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 6fr);
  align-items: center;
  gap: clamp(24px, 5vw, 84px);
}
.mono-latest__text {
  display: grid;
  justify-items: start;
  gap: 18px;
}
.mono-latest .mono-btn {
  margin-top: 6px;
}
.mono-latest:hover .mono-btn {
  --mono-fill: 5px;
  color: var(--mono-paper);
}
.mono-title {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: end;
  gap: 8px 32px;
  margin-bottom: clamp(28px, 3.4vw, 52px);
}
.mono-title .mono-note {
  grid-column: 1;
  max-width: 34em;
}
.mono-title .mono-link {
  grid-area: 1 / 2 / 3 / 3;
  padding-block: 7px;
}
.mono-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(36px, 4.4vw, 68px) clamp(20px, 3vw, 48px);
}
.mono-figures {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 36px clamp(18px, 2.2vw, 36px);
}
.mono-numbers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-block: 26px 30px;
}
.mono-numbers li + li {
  border-left: 1px solid var(--mono-hair);
}
.mono-numbers a {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  text-align: center;
}
.mono-numbers a:hover strong {
  color: var(--mono-red);
}
.mono-numbers strong {
  font-weight: 600;
}
.mono-numbers__plate {
  display: block;
  width: 100%;
  height: clamp(84px, 9vw, 124px);
}
.mono-numbers canvas {
  width: 100%;
  height: 100%;
}

@media (max-width: 1020px) {
  .mono-letter {
    grid-template-columns: 1fr 2fr;
  }
  .mono-letter__hint {
    grid-column: 2;
  }
  .mono-grid,
  .mono-figures,
  .mono-numbers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .mono-numbers {
    row-gap: 26px;
  }
  .mono-numbers li:nth-child(odd) {
    border-left: 0;
  }
}
@media (max-width: 760px) {
  .mono-letter,
  .mono-latest {
    grid-template-columns: minmax(0, 1fr);
  }
  .mono-letter__hint {
    grid-column: auto;
  }
  .mono-title {
    grid-template-columns: minmax(0, 1fr);
  }
  .mono-title .mono-link {
    grid-area: auto;
    justify-self: start;
  }
}
@media (max-width: 560px) {
  .mono-grid,
  .mono-figures {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
