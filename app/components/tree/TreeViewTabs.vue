<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

/** Switches between the tree views, keeping the focus person (?person=). */
const route = useRoute()
const { t } = useI18n()

const items = computed<NavigationMenuItem[]>(() => {
  const query = typeof route.query.person === 'string' ? { person: route.query.person } : {}
  return [
    { label: t('tree.interactive'), icon: 'i-lucide-network', to: { path: '/tree', query }, active: route.path === '/tree' },
    { label: t('tree.pedigree'), icon: 'i-lucide-git-fork', to: { path: '/tree/pedigree', query }, active: route.path === '/tree/pedigree' },
    { label: t('tree.fan'), icon: 'i-lucide-chart-pie', to: { path: '/tree/fan', query }, active: route.path === '/tree/fan' }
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
    :aria-label="t('tree.views')"
  />
</template>
