<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Entrar · Raíces' })
useClerkSpanish()

const colorMode = useColorMode()
const { isLoaded, isSignedIn } = useAuth()

const appearance = computed(() => ({
  variables: {
    colorPrimary: colorMode.value === 'dark' ? '#CF6655' : '#9B2C1F',
    borderRadius: '0.125rem',
    fontFamily: 'Instrument Sans Variable, sans-serif',
    ...(colorMode.value === 'dark'
      ? { colorBackground: '#221E19', colorText: '#F8F4EC', colorTextSecondary: '#A99D8A', colorInputBackground: '#1E1A16', colorInputText: '#F8F4EC', colorNeutral: '#F8F4EC' }
      : {})
  },
  elements: { rootBox: 'w-full', cardBox: 'w-full shadow-lg' }
}))

watch([isLoaded, isSignedIn], ([loaded, signedIn]) => {
  if (loaded && signedIn) void navigateTo('/')
}, { immediate: true })
</script>

<template>
  <div class="min-h-dvh grid place-items-center p-4 bg-default">
    <div class="w-full max-w-md space-y-8">
      <div class="flex flex-col items-center gap-3 text-center">
        <AppLogo size="lg" />
        <div>
          <h1 class="text-4xl italic font-medium text-highlighted">
            Raíces
          </h1>
          <p class="text-muted mt-1">
            Tu árbol genealógico, tus documentos y tu investigación.
          </p>
        </div>
      </div>
      <ClientOnly>
        <SignIn
          routing="hash"
          :appearance="appearance"
        />
        <template #fallback>
          <div class="flex justify-center py-10">
            <UIcon
              name="i-lucide-loader-circle"
              class="size-8 text-primary animate-spin"
            />
          </div>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>
