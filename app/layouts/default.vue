<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

useClerkLocale()
const signInMode = useSignInMode()
const signOut = useSignOut()
const isDemo = useRuntimeConfig().public.demo
// Loaded here for every screen: see useHomePersonId().
useAppSettings()
const route = useRoute()
const { t } = useI18n()

const sections: Array<{ label: string, items: Array<{ label: string, icon: string, to: string }> }> = [{
  label: t('nav.sectionRecords'),
  items: [
    { label: t('nav.home'), icon: 'i-lucide-house', to: '/' },
    { label: t('nav.people'), icon: 'i-lucide-users', to: '/people' },
    { label: t('nav.tree'), icon: 'i-lucide-network', to: '/tree' },
    { label: t('nav.timeline'), icon: 'i-lucide-map', to: '/timeline' },
    { label: t('nav.places'), icon: 'i-lucide-map-pin', to: '/places' }
  ]
}, {
  label: t('nav.sectionResearch'),
  items: [
    { label: t('nav.sources'), icon: 'i-lucide-library', to: '/sources' },
    { label: t('nav.media'), icon: 'i-lucide-images', to: '/media' },
    { label: t('nav.tasks'), icon: 'i-lucide-list-checks', to: '/tasks' }
  ]
}]
const settingsItem = { label: t('nav.settings'), icon: 'i-lucide-settings', to: '/settings' }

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
          class="flex items-center gap-2.5"
          :class="collapsed ? '-mx-1' : 'px-1'"
        >
          <AppLogo size="sm" />
          <span
            v-if="!collapsed"
            class="font-display italic text-2xl font-medium text-highlighted"
          >{{ t('common.appName') }}</span>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UDashboardSearchButton
          :collapsed="collapsed"
          :label="t('nav.search.button')"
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
            <UserButton v-if="signInMode === 'clerk'" />
            <UTooltip
              v-else-if="signInMode === 'password'"
              :text="t('auth.signOut')"
            >
              <UButton
                icon="i-lucide-log-out"
                :aria-label="t('auth.signOut')"
                color="neutral"
                variant="ghost"
                @click="signOut"
              />
            </UTooltip>
            <UBadge
              v-else
              :color="isDemo ? 'primary' : 'warning'"
              variant="subtle"
              :label="isDemo ? 'Demo' : 'Dev'"
            />
          </ClientOnly>
          <UColorModeButton />
        </div>
      </template>
    </UDashboardSidebar>

    <AppSearch :pages="[...sections.flatMap(s => s.items), settingsItem]" />

    <slot />
  </UDashboardGroup>
</template>
