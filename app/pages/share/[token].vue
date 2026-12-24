<script setup lang="ts">
import type { SharedView } from '#shared/types/api'
import { displayName } from '#shared/utils/names'

/** What a share link opens, for people without an account (see middleware/auth.global.ts). */
definePageMeta({ layout: false })

const { t } = useI18n()
const token = String(useRoute().params.token)
provideShareToken(token)
const { data: view, pending, error } = useApiData<SharedView | null>(`shared-${token}`, `/api/shared/${encodeURIComponent(token)}`, () => null)
const errorMessage = useErrorMessage()

const title = computed(() => {
  if (view.value?.kind === 'person') return displayName(view.value.person)
  const name = view.value?.personName
  return name ? t('tree.interactivePage.titleOf', { name }) : t('share.page.tree')
})
useHead({ title: () => (view.value ? t('common.pageTitle', { title: title.value }) : t('common.appName')) })
</script>

<template>
  <div
    class="flex flex-col bg-default"
    :class="view?.kind === 'tree' ? 'h-dvh' : 'min-h-dvh'"
  >
    <header class="flex items-center gap-3 border-b border-default px-4 py-2 sm:px-6">
      <AppLogo size="sm" />
      <div class="min-w-0">
        <component
          :is="view?.kind === 'tree' ? 'h1' : 'p'"
          class="truncate font-display text-lg leading-tight text-highlighted"
        >
          {{ view?.kind === 'tree' ? title : t('common.appName') }}
        </component>
        <p class="truncate text-xs text-muted">
          {{ t('share.page.readOnly') }}
        </p>
      </div>
      <UColorModeButton class="ml-auto" />
    </header>

    <ShareTreePage
      v-if="view?.kind === 'tree'"
      :view="view"
    />
    <SharePersonPage
      v-else-if="view"
      :view="view"
    />
    <div
      v-else
      class="grid flex-1 place-items-center p-4"
    >
      <UIcon
        v-if="pending"
        name="i-lucide-loader-circle"
        class="size-8 animate-spin text-primary"
      />
      <UEmpty
        v-else-if="error?.statusCode === 404"
        icon="i-lucide-unlink"
        :title="t('share.page.goneTitle')"
        :description="t('share.page.goneDescription')"
      />
      <UEmpty
        v-else
        icon="i-lucide-triangle-alert"
        :title="t('common.loadFailed')"
        :description="errorMessage(error)"
      />
    </div>
  </div>
</template>
