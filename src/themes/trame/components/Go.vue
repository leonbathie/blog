<script setup>
import { computed, inject } from 'vue'
import { useRouter } from 'vue-router'

/** Lien interne : passe par le voile de la forme, mais reste un vrai lien (nouvel onglet, copie…) */
const props = defineProps({
  to: { type: [Object, String], required: true },
  /** Endroit de l'article où arriver, de 0 à 1 */
  at: { type: Number, default: null },
})
const router = useRouter()
const { go } = inject('trame')
const href = computed(() => router.resolve(props.to).href)

function click(event) {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  go(props.to, { at: props.at })
}
</script>

<template>
  <a :href="href" @click="click"><slot /></a>
</template>
