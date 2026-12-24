<script setup>
import { inject } from 'vue'
import RichText from '../../../components/RichText.vue'
import { content, figure, t } from '../text.js'
import Digits from './Digits.vue'
import Go from './Go.vue'

/** Le laboratoire en un coup d'œil : les fils de la bande se posent ici et forment « 221 » */
const { filter, go } = inject('trame')
function browse(category) {
  filter.value = category
  go({ name: 'articles' })
}
</script>

<template>
  <section class="tr-sec tr-note tr-cross" data-tone="key" data-nav="home">
    <div class="tr-wrap">
      <div class="tr-grid tr-note__top">
        <figure class="tr-note__digits">
          <Digits text="221" />
          <figcaption class="tr-label">{{ t('notebook.code') }}</figcaption>
        </figure>
        <div class="tr-note__intro">
          <h2 class="tr-h2">{{ t('notebook.title') }}</h2>
          <RichText tag="p" :text="content.profile.intro" />
        </div>
      </div>

      <ul class="tr-figures">
        <li v-for="h in content.profile.highlights" :key="h.label">
          <button type="button" @click="browse(h.category)">
            <span class="tr-figures__value">{{ figure(h.value) }}</span>
            <span class="tr-label">{{ h.label }}</span>
            <span class="tr-label tr-soft">{{ h.note }}</span>
          </button>
        </li>
      </ul>

      <ul class="tr-domains">
        <li v-for="d in content.profile.domains" :key="d.id">
          <p class="tr-label tr-soft">{{ d.tag }}</p>
          <h3 class="tr-h3">{{ d.title }}</h3>
          <RichText tag="p" :text="d.text" />
          <Go class="tr-link" :to="d.to">{{ d.cta }}</Go>
        </li>
      </ul>
    </div>
  </section>
</template>

<style>
.tr-note__digits {
  grid-column: 1 / 9;
}
.tr-note__digits figcaption {
  margin-top: 18px;
}
.tr-note__intro {
  grid-column: 9 / 13;
  display: grid;
  gap: 24px;
  align-content: start;
}
.tr-note__intro strong {
  font-weight: 650;
}
.tr-figures {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: clamp(48px, 6vw, 96px);
  border-top: 1px solid var(--tr-line);
}
.tr-figures li + li {
  border-left: 1px solid var(--tr-line);
}
.tr-figures button {
  display: grid;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 20px var(--tr-gutter) 24px 0;
  text-align: left;
  align-content: start;
}
.tr-figures li + li button {
  padding-left: 18px;
}
.tr-figures__value {
  margin-bottom: 8px;
  font: 900 clamp(34px, 4.6vw, 70px) / 0.9 var(--tr-display);
  font-stretch: 62%;
  text-transform: uppercase;
  white-space: nowrap;
  transition: font-stretch 0.4s var(--tr-ease);
}
.tr-figures button:hover .tr-figures__value,
.tr-figures button:focus-visible .tr-figures__value {
  font-stretch: 84%;
}
.tr-domains {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 48px var(--tr-gutter);
  margin-top: clamp(48px, 5vw, 80px);
}
.tr-domains li {
  display: grid;
  gap: 12px;
  align-content: start;
  justify-items: start;
  font-size: 16px;
}
.tr-domains .tr-h3 {
  min-height: 2em;
}
.tr-domains .tr-link {
  padding-block: 8px;
  font-weight: 600;
}

@media (max-width: 1100px) {
  .tr-note__digits,
  .tr-note__intro {
    grid-column: 1 / -1;
  }
  .tr-note__intro {
    margin-top: 40px;
  }
  .tr-figures,
  .tr-domains {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .tr-figures li:nth-child(3) {
    border-left: 0;
  }
  .tr-figures li:nth-child(n + 3) {
    border-top: 1px solid var(--tr-line);
  }
  .tr-figures li:nth-child(3) button {
    padding-left: 0;
  }
  .tr-domains .tr-h3 {
    min-height: 0;
  }
}
@media (max-width: 620px) {
  .tr-domains {
    grid-template-columns: 1fr;
  }
  .tr-figures__value {
    font-size: 11.4vw;
  }
}
</style>
