<script setup>
import { computed, inject, ref } from 'vue'
import { t } from '../text.js'
import LabGlitch from './LabGlitch.vue'
import LabPqc from './LabPqc.vue'
import LabPulaar from './LabPulaar.vue'
import LabWeibull from './LabWeibull.vue'

/** Le labo, sur aplat de signal : quatre modèles dessinés en fils et en pastilles */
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
  <section id="labo" class="tr-sec tr-cross tr-labs" data-tone="signal" data-nav="lab" :aria-label="t('lab.title')">
    <div class="tr-wrap">
      <header class="tr-grid tr-head">
        <h2 class="tr-h2">{{ t('lab.title') }}</h2>
        <div class="tr-labs__say">
          <p class="tr-voice">{{ t('lab.lead') }}</p>
          <div ref="tabs" class="tr-seg" role="tablist" :aria-label="t('lab.modules')" @keydown="arrow">
            <button
              v-for="id in ids"
              :id="`tr-tab-${id}`"
              :key="id"
              type="button"
              role="tab"
              aria-controls="tr-lab-panel"
              :aria-selected="current === id"
              :tabindex="current === id ? 0 : -1"
              @click="open(id)"
            >
              {{ t(`lab.tabs.${id}`) }}
            </button>
          </div>
        </div>
      </header>
      <div id="tr-lab-panel" role="tabpanel" :aria-labelledby="`tr-tab-${current}`">
        <component :is="MODULES[current]" :key="current" />
      </div>
    </div>
  </section>
</template>

<style>
.tr-labs .tr-head {
  margin-bottom: clamp(32px, 4vw, 60px);
}
.tr-labs__say {
  grid-column: 7 / 13;
}
.tr-labs__say .tr-voice {
  max-width: 40ch;
  margin-bottom: 24px;
}
.tr-lab {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 48px calc(var(--tr-gutter) * 2);
}
.tr-lab__side {
  display: grid;
  gap: 18px;
  align-content: start;
}
.tr-lab__side > p {
  max-width: 54ch;
}
.tr-lab__title {
  font: 900 clamp(28px, 3vw, 46px) / 0.92 var(--tr-display);
  font-stretch: 72%;
  text-transform: uppercase;
  text-wrap: balance;
}
.tr-lab__main {
  min-width: 0;
}
.tr-lab__canvas {
  display: block;
  width: 100%;
  height: clamp(280px, 40svh, 420px);
}
.tr-lab__canvas.is-drag {
  cursor: ew-resize;
  touch-action: pan-y;
}
.tr-lab__verdict {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px 32px;
  margin-top: 26px;
}
.tr-lab__verdict p {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 22px;
}
.tr-lab__verdict .tr-voice {
  max-width: 26ch;
}
.tr-lab__verdict .tr-btn {
  flex: none;
}
.tr-lab__verdict.is-word {
  align-items: flex-end;
}
.tr-lab__verdict.is-word .tr-voice {
  flex-basis: 100%;
  max-width: 34ch;
}
.tr-big--word {
  font-size: clamp(36px, 4.2vw, 62px);
}
.tr-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--tr-gutter);
  margin-top: 22px;
  border-top: 1px solid var(--tr-line);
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
  .tr-labs__say {
    grid-column: 1 / -1;
  }
  .tr-lab {
    grid-template-columns: minmax(0, 1fr);
  }
  .tr-lab__canvas {
    height: 300px;
  }
}
@media (max-width: 620px) {
  .tr-lab__verdict {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
