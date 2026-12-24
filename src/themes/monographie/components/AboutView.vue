<script setup>
import { computed } from 'vue'
import RichText from '../../../components/RichText.vue'
import { content, t, typeset } from '../text.js'

/** Le parcours : la planche, au-dessus, est la photo du profil gravée */
const profile = computed(() => content.value.profile)
const about = computed(() => profile.value.about)
</script>

<template>
  <section class="mono-wrap mono-about">
    <h1 class="mono-h1">{{ typeset(about.title) }}</h1>
    <RichText tag="p" class="mono-lead" :text="typeset(about.text)" />

    <h2 class="mono-hidden">{{ t('about.steps') }}</h2>
    <ol class="mono-steps">
      <li v-for="step in about.timeline" :key="step.role">
        <p class="mono-steps__when">{{ typeset(step.period) }}</p>
        <div>
          <h3 class="mono-h3">{{ typeset(step.role) }}</h3>
          <RichText tag="p" :text="typeset(step.text)" />
        </div>
      </li>
    </ol>

    <h2 class="mono-h2 mono-about__write">{{ t('about.contact') }}</h2>
    <p class="mono-about__links">
      <a class="mono-btn" :href="`mailto:${profile.links.email}`">{{ t('about.mail') }}</a>
      <a class="mono-btn" :href="profile.links.github" target="_blank" rel="noopener">GitHub</a>
      <a class="mono-btn" :href="profile.links.linkedin" target="_blank" rel="noopener">LinkedIn</a>
    </p>
  </section>
</template>

<style>
.mono-about .mono-h1 {
  max-width: 17em;
}
.mono-about .mono-lead {
  max-width: 41em;
  margin-top: 28px;
}
.mono-steps {
  margin-top: clamp(48px, 6vw, 88px);
  border-top: 1px solid var(--mono-ink);
}
.mono-steps li {
  display: grid;
  grid-template-columns: minmax(150px, 3fr) 9fr;
  gap: 8px clamp(24px, 4vw, 64px);
  padding-block: 28px 32px;
  border-bottom: 1px solid var(--mono-hair);
}
.mono-steps__when {
  font: 500 clamp(1.4rem, 2.2vw, 2rem)/1.15 var(--mono-title);
  font-variant-numeric: oldstyle-nums;
}
.mono-steps .mono-h3 {
  margin-bottom: 8px;
}
.mono-steps li > div {
  max-width: 44em;
}
.mono-about__write {
  margin-top: clamp(64px, 8vw, 120px);
}
.mono-about__links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 26px;
}
@media (max-width: 700px) {
  .mono-steps li {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
