<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { displayName } from '#shared/utils/names'
import { lifeSpan } from '#shared/utils/format'

useClerkSpanish()
const devBypass = import.meta.dev && useRuntimeConfig().public.devAuthBypass
const { persons } = usePersons()
const route = useRoute()

const sections: Array<{ label: string, items: Array<{ label: string, icon: string, to: string }> }> = [{
  label: 'Archivo',
  items: [
    { label: 'Inicio', icon: 'i-lucide-house', to: '/' },
    { label: 'Personas', icon: 'i-lucide-users', to: '/personas' },
    { label: 'Árbol', icon: 'i-lucide-network', to: '/arbol' },
    { label: 'Cronología y mapa', icon: 'i-lucide-map', to: '/cronologia' },
    { label: 'Lugares', icon: 'i-lucide-map-pin', to: '/lugares' }
  ]
}, {
  label: 'Investigación',
  items: [
    { label: 'Fuentes', icon: 'i-lucide-library', to: '/fuentes' },
    { label: 'Documentos y fotos', icon: 'i-lucide-images', to: '/archivos' },
    { label: 'Tareas', icon: 'i-lucide-list-checks', to: '/tareas' }
  ]
}]
const settingsItem = { label: 'Ajustes', icon: 'i-lucide-settings', to: '/ajustes' }

function isActive(to: string) {
  return to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
}

/** Active entries get the rubric diamond of the register; the icon only shows when collapsed. */
function navItem(item: { label: string, icon: string, to: string }): NavigationMenuItem {
  return {
    ...item,
    active: isActive(item.to),
    class: isActive(item.to)
      ? 'font-semibold after:absolute after:-left-1 after:top-1/2 after:size-1.5 after:-translate-y-1/2 after:rotate-45 after:bg-primary'
      : undefined
  }
}

const mainNav = computed<NavigationMenuItem[]>(() => sections.flatMap((section, index) => [
  { label: section.label, type: 'label' as const, class: index > 0 ? 'pt-6' : undefined },
  ...section.items.map(navItem)
]))
const footerNav = computed<NavigationMenuItem[]>(() => [navItem(settingsItem)])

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
  items: [...sections.flatMap(s => s.items), settingsItem].map(item => ({ id: item.to, label: item.label, icon: item.icon, to: item.to }))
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
      class="print:hidden bg-(--sidebar-bg)"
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
            class="font-display italic text-2xl font-medium text-highlighted"
          >Raíces</span>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UDashboardSearchButton
          :collapsed="collapsed"
          label="Buscar persona…"
          class="bg-elevated ring-accented"
        />
        <UNavigationMenu
          :collapsed="collapsed"
          :items="mainNav"
          orientation="vertical"
          variant="link"
          tooltip
          :ui="{
            label: 'label-caps pb-1',
            link: 'text-[0.9375rem]',
            linkLeadingIcon: collapsed ? 'size-5' : 'hidden'
          }"
        />
        <UNavigationMenu
          :collapsed="collapsed"
          :items="footerNav"
          orientation="vertical"
          variant="link"
          tooltip
          class="mt-auto"
          :ui="{ link: 'text-[0.9375rem]', linkLeadingIcon: collapsed ? 'size-5' : 'hidden' }"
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
