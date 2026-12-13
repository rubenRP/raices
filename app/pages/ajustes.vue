<script setup lang="ts">
const { settings, setHomePerson } = useAppSettings()
const notify = useNotify()
const devBypass = import.meta.dev && useRuntimeConfig().public.devAuthBypass

const homePersonId = computed({
  get: () => settings.value.homePersonId,
  set: (value: string | null | undefined) => {
    setHomePerson(value ?? null)
      .then(() => notify.success('Persona raíz actualizada'))
      .catch(error => notify.error(error))
  }
})
</script>

<template>
  <AppPage
    id="settings"
    title="Ajustes"
  >
    <div class="mx-auto w-full max-w-2xl space-y-6">
      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            Persona raíz
          </h2>
          <p class="text-sm text-muted">
            Los árboles, el abanico y el mapa empiezan desde esta persona.
          </p>
        </template>
        <PersonPicker v-model="homePersonId" />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            Copia de seguridad
          </h2>
          <p class="text-sm text-muted">
            Descarga todos los datos en un archivo JSON. Las fotos y documentos no se incluyen; siguen en el almacenamiento privado.
          </p>
        </template>
        <UButton
          href="/api/export"
          external
          download
          icon="i-lucide-download"
          label="Descargar copia (JSON)"
          color="neutral"
          variant="outline"
        />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            Cuenta
          </h2>
        </template>
        <div class="flex items-center justify-between gap-4">
          <p class="text-sm text-muted">
            Raíces solo admite las cuentas de la lista de emails autorizados del servidor.
          </p>
          <ClientOnly>
            <SignOutButton
              v-if="!devBypass"
              redirect-url="/login"
            >
              <UButton
                icon="i-lucide-log-out"
                label="Cerrar sesión"
                color="neutral"
                variant="outline"
              />
            </SignOutButton>
          </ClientOnly>
        </div>
      </UCard>
    </div>
  </AppPage>
</template>
