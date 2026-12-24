<script setup>
import { computed, inject, ref } from 'vue'
import { t } from '../text.js'
import Dip from './Dip.vue'
import LabGlitch from './LabGlitch.vue'
import LabPqc from './LabPqc.vue'
import LabPulaar from './LabPulaar.vue'
import LabWeibull from './LabWeibull.vue'
import Title from './Title.vue'

/** Le labo : quatre modèles à manipuler, dessinés avec des fils */
const props = defineProps({ module: { type: String, default: '' } })
const { go } = inject('trame')
const MODULES = { pulaar: LabPulaar, weibull: LabWeibull, glitch: LabGlitch, pqc: LabPqc }
const ids = Object.keys(MODULES)
const current = computed(() => (MODULES[props.module] ? props.module : ids[0]))
const tabs = ref(null)

const open = (id) => go({ name: 'lab', params: { module: id } }, { quiet: true })
function arrow(event) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  const next = (ids.indexOf(current.value) + step + ids.length) % ids.length
  open(ids[next])
  tabs.value.children[next].focus()
}
</script>

<template>
  <section id="labo" class="tr-sec tr-labs" data-bath="2" data-nav="lab" :aria-label="t('lab.title')">
    <Dip into="light" />
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <Title class="tr-h1" :text="t('lab.title')" />
        <p class="tr-lead">{{ t('lab.lead') }}</p>
      </header>
      <div ref="tabs" class="tr-seg tr-labs__tabs" role="tablist" :aria-label="t('lab.modules')" @keydown="arrow">
        <button
          v-for="id in ids"
          :id="`tr-tab-${id}`"
          :key="id"
          type="button"
          role="tab"
          aria-controls="tr-lab-panel"
          :data-text="t(`lab.tabs.${id}`)"
          :aria-selected="current === id"
          :tabindex="current === id ? 0 : -1"
          @click="open(id)"
        >
          {{ t(`lab.tabs.${id}`) }}
        </button>
      </div>
      <div id="tr-lab-panel" role="tabpanel" :aria-labelledby="`tr-tab-${current}`">
        <component :is="MODULES[current]" :key="current" />
      </div>
    </div>
  </section>
</template>

<style>
.tr-labs__tabs {
  margin-bottom: clamp(32px, 4vw, 60px);
}
.tr-lab {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 48px calc(var(--tr-gutter) * 2);
}
.tr-lab__side {
  display: grid;
  gap: 20px;
  align-content: start;
}
.tr-lab__side > p {
  max-width: 54ch;
}
.tr-lab__main {
  min-width: 0;
}
.tr-lab__canvas {
  display: block;
  width: 100%;
  height: clamp(300px, 46svh, 460px);
}
.tr-lab__canvas.is-drag {
  cursor: grab;
  touch-action: pan-y;
}
.tr-lab__verdict {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px 32px;
  margin-top: 28px;
}
.tr-lab__verdict p {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 20px;
}
.tr-lab__verdict .tr-btn {
  flex: none;
}
.tr-lab__verdict span {
  max-width: 34ch;
  font-size: 19px;
  line-height: 1.35;
}
.tr-lab__value {
  font: 800 clamp(64px, 7.6vw, 124px) / 0.86 var(--tr-display);
}
.tr-lab__value.is-word {
  flex-basis: 100%;
  font-size: clamp(36px, 4.2vw, 64px);
  line-height: 0.96;
}
.tr-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--tr-gutter);
  margin-top: 24px;
  border-top: 2px solid var(--tr-line);
  font-size: 16px;
}
.tr-facts div {
  display: flex;
  flex: 1 1 200px;
  justify-content: space-between;
  gap: 16px;
  padding-block: 12px;
}
.tr-facts dd {
  font-weight: 700;
  text-align: right;
}
@media (max-width: 980px) {
  .tr-lab {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr-lab__canvas {
    height: 320px;
  }
}
@media (max-width: 620px) {
  .tr-lab__verdict {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
