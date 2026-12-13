<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

/** Switches between the tree views, keeping the focus person (?persona=). */
const route = useRoute()

const items = computed<NavigationMenuItem[]>(() => {
  const query = typeof route.query.persona === 'string' ? { persona: route.query.persona } : {}
  return [
    { label: 'Interactivo', icon: 'i-lucide-network', to: { path: '/arbol', query }, active: route.path === '/arbol' },
    { label: 'Pedigrí', icon: 'i-lucide-git-fork', to: { path: '/arbol/pedigri', query }, active: route.path === '/arbol/pedigri' },
    { label: 'Abanico', icon: 'i-lucide-chart-pie', to: { path: '/arbol/abanico', query }, active: route.path === '/arbol/abanico' }
  ]
})
</script>

<template>
  <UNavigationMenu
    :items="items"
    orientation="horizontal"
    variant="pill"
    highlight
    class="-mx-1"
    aria-label="Vistas del árbol"
  />
</template>
