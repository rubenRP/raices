<script setup lang="ts">
definePageMeta({ layout: false })
const { t } = useI18n()
useHead({ title: () => t('common.pageTitle', { title: t('auth.signInTitle') }) })
const mode = useSignInMode()
</script>

<template>
  <div class="min-h-dvh grid place-items-center p-4 bg-default">
    <div class="w-full max-w-md space-y-8">
      <div class="flex flex-col items-center gap-3 text-center">
        <AppLogo size="lg" />
        <div>
          <h1 class="text-4xl italic font-medium text-highlighted">
            {{ t('common.appName') }}
          </h1>
          <p class="text-muted mt-1">
            {{ t('common.tagline') }}
          </p>
        </div>
      </div>
      <LazyLoginClerk v-if="mode === 'clerk'" />
      <LoginPassword v-else />
    </div>
  </div>
</template>
