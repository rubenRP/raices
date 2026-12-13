<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Entrar · Raíces' })
useClerkSpanish()

const colorMode = useColorMode()
const { isLoaded, isSignedIn } = useAuth()

const appearance = computed(() => ({
  variables: {
    colorPrimary: colorMode.value === 'dark' ? '#CC7C54' : '#9A4B2C',
    borderRadius: '0.375rem',
    fontFamily: 'Public Sans Variable, sans-serif',
    ...(colorMode.value === 'dark'
      ? { colorBackground: '#26221D', colorText: '#FAF7F1', colorTextSecondary: '#A89E8E', colorInputBackground: '#1F1C18', colorInputText: '#FAF7F1', colorNeutral: '#FAF7F1' }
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
          <h1 class="text-3xl font-semibold text-highlighted">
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
