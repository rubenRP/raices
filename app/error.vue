<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
useHead({ title: 'Error · Raíces' })
</script>

<template>
  <UApp>
    <div class="min-h-dvh grid place-items-center p-4">
      <UEmpty
        icon="i-lucide-tree-deciduous"
        :title="props.error.statusCode === 404 ? 'Esta página no existe' : 'Algo ha fallado'"
        :description="props.error.statusMessage || props.error.message"
      >
        <template #actions>
          <UButton
            label="Volver al inicio"
            icon="i-lucide-house"
            @click="clearError({ redirect: '/' })"
          />
        </template>
      </UEmpty>
    </div>
  </UApp>
</template>
