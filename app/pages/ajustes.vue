<script setup lang="ts">
const { settings, setHomePerson } = useAppSettings()
const notify = useNotify()
const devBypass = import.meta.dev && useRuntimeConfig().public.devAuthBypass

const includeLiving = ref(false)
const gedcomUrl = computed(() => `/api/gedcom/export${includeLiving.value ? '?living=1' : ''}`)
const importOpen = ref(false)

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
            GEDCOM
          </h2>
          <p class="text-sm text-muted">
            El formato que entienden casi todos los programas de genealogía: Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet…
            Sirve para llevar el árbol a otro sitio o traerlo de allí, no como copia de seguridad: algunos datos de Raíces no caben en él.
          </p>
        </template>
        <div class="space-y-5">
          <div class="space-y-3">
            <USwitch
              v-model="includeLiving"
              label="Incluir los datos de las personas vivas"
              description="Si no, salen como «Privado»: siguen en el árbol, sin nombre, fechas ni notas."
            />
            <UButton
              :href="gedcomUrl"
              external
              download
              icon="i-lucide-download"
              label="Exportar GEDCOM"
              color="neutral"
              variant="outline"
            />
          </div>
          <USeparator />
          <div class="flex flex-wrap items-center justify-between gap-4">
            <p class="text-sm text-muted">
              Importa un archivo .ged de otro programa. Antes de guardar nada te enseño lo que se va a añadir.
            </p>
            <UButton
              icon="i-lucide-file-input"
              label="Importar GEDCOM"
              color="neutral"
              variant="outline"
              @click="importOpen = true"
            />
          </div>
        </div>
        <GedcomImportModal v-model:open="importOpen" />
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
