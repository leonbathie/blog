<script setup>
import { inject, ref } from 'vue'
import RichText from '../../../components/RichText.vue'
import controlTall from '../img/control-tall.webp'
import { content, figure, t } from '../text.js'
import Go from './Go.vue'
import Patch from './Patch.vue'
import Tapestry from './Tapestry.vue'
import Title from './Title.vue'

/** Le laboratoire : une tapisserie suspendue, les chiffres clés brochés, les quatre domaines */
const { filter, go } = inject('trame')
const near = ref(-1)
/** Un coloris par chiffre : coton sur nuit, nuit sur coton teint, accent, franc */
const WAYS = [
  { ground: 0, pick: 1, trim: 4 },
  { ground: 3, pick: 6, trim: 1 },
  { ground: 4, pick: 6, trim: 1 },
  { ground: 2, pick: 1, trim: 3 },
]
function browse(category) {
  filter.value = category
  go({ name: 'articles' })
}
</script>

<template>
  <section class="tr-intro" data-bath="0" data-nav="home">
    <div class="tr-wrap">
      <div class="tr-grid tr-intro__top">
        <Tapestry class="tr-intro__cloth" :src="controlTall" :alt="t('intro.controlAlt')" :caption="t('intro.control')" :mark="[0.39, 0.74819, 0.021]" :gamma="0.86" hang />
        <div class="tr-intro__say">
          <Title class="tr-h1" :text="t('intro.title')" />
          <RichText tag="p" class="tr-intro__text" :text="content.profile.intro" />
        </div>
      </div>

      <ul class="tr-figures">
        <li v-for="(h, i) in content.profile.highlights" :key="h.label">
          <button type="button" @click="browse(h.category)" @pointerenter="near = i" @pointerleave="near = -1" @focus="near = i" @blur="near = -1">
            <Patch kind="brocade" :text="figure(h.value)" :way="WAYS[i % WAYS.length]" :delay="i * 0.12" :stir="near === i" />
            <strong class="tr-hide">{{ figure(h.value) }}</strong>
            <span class="tr-figures__label">{{ h.label }}</span>
            <span class="tr-soft">{{ h.note }}</span>
          </button>
        </li>
      </ul>

      <ul class="tr-domains">
        <li v-for="d in content.profile.domains" :key="d.id">
          <h3 class="tr-h3">{{ d.title }}</h3>
          <RichText tag="p" :text="d.text" />
          <Go class="tr-link" :to="d.to">{{ d.cta }}</Go>
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-intro {
  position: relative;
  z-index: 1;
  padding-block: clamp(56px, 8vw, 120px) calc(var(--tr-dip) + 56px);
}
/* Le premier bain commence dans les dernières images de la plongée, s'il y en a une */
.tr-hero:not(.is-still) + .tr-intro {
  margin-top: -68svh;
  padding-top: 0;
}
.theme-trame .tr-intro[data-bath] {
  background: none;
}
.tr-intro__top {
  align-items: center;
  row-gap: 48px;
}
.tr-intro__cloth {
  grid-column: 1 / 6;
}
.tr-intro__cloth canvas {
  aspect-ratio: 480 / 700;
  height: auto;
}
.tr-intro__say {
  grid-column: 7 / 13;
  display: grid;
  gap: clamp(24px, 3vw, 48px);
}
.tr-intro__say .tr-h1 {
  font-size: clamp(50px, 7.1vw, 122px);
}
.tr-intro__text {
  max-width: 34em;
  font-size: clamp(19px, 1.6vw, 24px);
  line-height: 1.5;
}
.tr-intro__text strong {
  font-weight: 700;
}

.tr-figures {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--tr-gutter);
  margin-top: clamp(56px, 7vw, 112px);
}
.tr-figures button {
  display: block;
  width: 100%;
  text-align: left;
}
.tr-figures .tr-patch {
  height: auto;
  aspect-ratio: 4 / 3;
  margin-bottom: 14px;
}
.tr-figures span {
  display: block;
  font-size: 17px;
  line-height: 1.35;
}
.tr-figures__label {
  font-weight: 700;
}
.tr-domains {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 48px var(--tr-gutter);
  margin-top: clamp(56px, 6vw, 96px);
}
.tr-domains li {
  display: grid;
  gap: 12px;
  align-content: start;
  justify-items: start;
  font-size: 17px;
  line-height: 1.5;
}
.tr-domains strong {
  font-weight: 500;
}

@media (max-width: 980px) {
  /* Ici le texte vient avant la tapisserie : il attend la fin de la plongée */
  .tr-hero:not(.is-still) + .tr-intro {
    margin-top: -56svh;
  }
  .tr-intro__cloth {
    grid-column: 1 / 9;
  }
  .tr-intro__say {
    grid-column: 1 / -1;
    grid-row: 1;
  }
  .tr-figures,
  .tr-domains {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  .tr-intro__cloth {
    grid-column: 1 / -1;
  }
  .tr-domains {
    grid-template-columns: 1fr;
  }
}
</style>
