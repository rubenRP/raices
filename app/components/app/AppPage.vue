<script setup lang="ts">
/** Standard page frame: dashboard panel with a navbar (title, back link, actions) and a scrolling body. */
const props = defineProps<{
  id: string
  title: string
  /** Shows a back arrow to this route. */
  back?: string
  /** Full-bleed body without padding (charts, maps). */
  bleed?: boolean
}>()

const { t } = useI18n()
useHead({ title: () => t('common.pageTitle', { title: props.title }) })
</script>

<template>
  <UDashboardPanel
    :id="props.id"
    :ui="props.bleed ? { body: 'p-0 sm:p-0 gap-0' } : undefined"
  >
    <template #header>
      <UDashboardNavbar
        class="print:hidden"
        :title="props.title"
        :ui="{ title: 'font-display text-lg truncate' }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
          <UButton
            v-if="props.back"
            :to="props.back"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            :aria-label="t('common.back')"
          />
        </template>
        <template #right>
          <slot name="actions" />
        </template>
      </UDashboardNavbar>
      <slot name="toolbar" />
    </template>
    <template #body>
      <slot />
    </template>
  </UDashboardPanel>
</template>
