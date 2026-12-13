<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { displayName } from '#shared/utils/names'
import { lifeSpan } from '#shared/utils/format'

useClerkSpanish()
const devBypass = import.meta.dev && useRuntimeConfig().public.devAuthBypass
const { persons } = usePersons()

const nav: NavigationMenuItem[][] = [[
  { label: 'Inicio', icon: 'i-lucide-house', to: '/' },
  { label: 'Personas', icon: 'i-lucide-users', to: '/personas' },
  { label: 'Árbol', icon: 'i-lucide-network', to: '/arbol' },
  { label: 'Cronología y mapa', icon: 'i-lucide-map', to: '/cronologia' },
  { label: 'Lugares', icon: 'i-lucide-map-pin', to: '/lugares' },
  { label: 'Fuentes', icon: 'i-lucide-library', to: '/fuentes' },
  { label: 'Documentos y fotos', icon: 'i-lucide-images', to: '/archivos' },
  { label: 'Tareas', icon: 'i-lucide-list-checks', to: '/tareas' }
], [
  { label: 'Ajustes', icon: 'i-lucide-settings', to: '/ajustes' }
]]

const searchGroups = computed(() => [{
  id: 'persons',
  label: 'Personas',
  items: persons.value.map(p => ({
    id: p.id,
    label: displayName(p),
    suffix: lifeSpan(p),
    icon: p.sex === 'female' ? 'i-lucide-user-round' : 'i-lucide-user',
    to: `/personas/${p.id}`
  }))
}, {
  id: 'pages',
  label: 'Ir a',
  items: nav.flat().map(item => ({ id: String(item.to), label: String(item.label), icon: item.icon, to: item.to }))
}])
</script>

<template>
  <UDashboardGroup unit="rem">
    <UDashboardSidebar
      id="main"
      collapsible
      resizable
      :default-size="15"
      :min-size="12"
      :max-size="20"
      class="print:hidden"
      :ui="{ footer: 'border-t border-default' }"
    >
      <template #header="{ collapsed }">
        <NuxtLink
          to="/"
          class="flex items-center gap-2.5 px-1"
        >
          <AppLogo size="sm" />
          <span
            v-if="!collapsed"
            class="font-display text-lg font-semibold text-highlighted"
          >Raíces</span>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UDashboardSearchButton
          :collapsed="collapsed"
          label="Buscar persona…"
          class="bg-transparent ring-default"
        />
        <UNavigationMenu
          :collapsed="collapsed"
          :items="nav[0]"
          orientation="vertical"
          tooltip
        />
        <UNavigationMenu
          :collapsed="collapsed"
          :items="nav[1]"
          orientation="vertical"
          tooltip
          class="mt-auto"
        />
      </template>

      <template #footer="{ collapsed }">
        <div
          class="flex w-full items-center gap-2"
          :class="collapsed ? 'flex-col' : 'justify-between'"
        >
          <ClientOnly>
            <UserButton v-if="!devBypass" />
            <UBadge
              v-else
              color="warning"
              variant="subtle"
              label="Dev"
            />
          </ClientOnly>
          <UColorModeButton />
        </div>
      </template>
    </UDashboardSidebar>

    <UDashboardSearch
      :groups="searchGroups"
      placeholder="Busca por nombre o apellidos…"
      :color-mode="false"
    />

    <slot />
  </UDashboardGroup>
</template>
