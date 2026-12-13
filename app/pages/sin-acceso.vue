<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Sin acceso · Raíces' })
</script>

<template>
  <div class="min-h-dvh grid place-items-center p-4 bg-default">
    <UEmpty
      icon="i-lucide-lock"
      title="Esta cuenta no tiene acceso"
      description="Raíces es una aplicación privada. Entra con la cuenta autorizada."
      class="max-w-md"
    >
      <template #actions>
        <ClientOnly>
          <SignOutButton redirect-url="/login">
            <UButton
              label="Cerrar sesión y cambiar de cuenta"
              icon="i-lucide-log-out"
            />
          </SignOutButton>
        </ClientOnly>
      </template>
    </UEmpty>
  </div>
</template>
