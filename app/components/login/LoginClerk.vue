<script setup lang="ts">
/** Clerk's sign-in form, in the colours of the app. */
useClerkLocale()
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
</template>
