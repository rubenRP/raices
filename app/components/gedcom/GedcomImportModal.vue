<script setup lang="ts">
import type { GedcomImportSummary } from '#shared/types/api'

/**
 * Imports a GEDCOM file in two steps: a dry run that shows what would be added, then the import.
 * The file goes gzipped: Vercel caps request bodies at 4.5 MB.
 */
const open = defineModel<boolean>('open', { default: false })

const api = useApi()
const notify = useNotify()

const file = ref<File | null>(null)
const summary = ref<GedcomImportSummary | null>(null)
const checking = ref(false)
const importing = ref(false)
const busy = computed(() => checking.value || importing.value)

watch(open, (value) => {
  if (!value) return
  file.value = null
  summary.value = null
})

function send(blob: Blob, dryRun: boolean) {
  return api<GedcomImportSummary>('/api/gedcom/import', {
    method: 'POST',
    query: dryRun ? { dryRun: '1' } : {},
    body: blob,
    headers: { 'content-type': 'application/gzip' }
  })
}

let gzipped: Blob | null = null

watch(file, async (value) => {
  summary.value = null
  gzipped = null
  if (!value) return
  checking.value = true
  try {
    gzipped = await new Response(value.stream().pipeThrough(new CompressionStream('gzip'))).blob()
    if (file.value !== value) return
    summary.value = await send(gzipped, true)
  } catch (error) {
    notify.error(error, 'No se ha podido leer el archivo')
    file.value = null
  } finally {
    checking.value = false
  }
})

async function submit() {
  if (!gzipped || !summary.value) return
  importing.value = true
  try {
    const result = await send(gzipped, false)
    notify.success(result.persons === 1 ? 'Importada 1 persona' : `Importadas ${result.persons} personas`)
    await Promise.all([invalidateTree(), refreshNuxtData()])
    open.value = false
  } catch (error) {
    notify.error(error, 'No se ha podido importar')
  } finally {
    importing.value = false
  }
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

const lines = computed(() => {
  const s = summary.value
  if (!s) return []
  return [
    plural(s.persons, 'persona', 'personas') + (s.living ? ` (${plural(s.living, 'marcada', 'marcadas')} como viva${s.living === 1 ? '' : 's'})` : ''),
    plural(s.families, 'familia', 'familias'),
    plural(s.events, 'evento', 'eventos'),
    `${plural(s.sources, 'fuente', 'fuentes')} y ${plural(s.citations, 'cita', 'citas')}`,
    s.repositories ? plural(s.repositories, 'archivo o institución', 'archivos o instituciones') : '',
    `${plural(s.newPlaces, 'lugar nuevo', 'lugares nuevos')}${s.reusedPlaces ? `; ${plural(s.reusedPlaces, 'ya estaba guardado', 'ya estaban guardados')}` : ''}`,
    s.tasks ? plural(s.tasks, 'tarea', 'tareas') : '',
    s.mediaLinks ? plural(s.mediaLinks, 'enlace a un archivo ya subido', 'enlaces a archivos ya subidos') : ''
  ].filter(Boolean)
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="Importar GEDCOM"
    description="Añade a tu árbol las personas, familias, eventos y fuentes de un archivo .ged."
    :dismissible="!busy"
  >
    <template #body>
      <div class="space-y-4">
        <UFileUpload
          v-model="file"
          accept=".ged,.gedcom,text/plain"
          label="Arrastra aquí el archivo GEDCOM"
          description="Lo exportan Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet…"
          layout="list"
          :disabled="busy"
          class="w-full min-h-28"
        />
        <p
          v-if="checking"
          class="text-sm text-muted"
        >
          Leyendo el archivo…
        </p>
        <template v-if="summary">
          <div>
            <p class="text-sm font-medium text-highlighted">
              Se añadirá:
            </p>
            <ul class="mt-1 list-disc pl-5 text-sm text-default">
              <li
                v-for="line in lines"
                :key="line"
              >
                {{ line }}
              </li>
            </ul>
          </div>
          <UAlert
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            description="Todo entra como nuevo: quien ya esté en tu árbol quedará repetido. Los lugares que ya tienes se reutilizan."
          />
          <UAlert
            v-if="summary.warnings.length"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Lo que no se importa tal cual"
          >
            <template #description>
              <ul class="list-disc pl-4 space-y-0.5">
                <li
                  v-for="warning in summary.warnings"
                  :key="warning"
                >
                  {{ warning }}
                </li>
              </ul>
            </template>
          </UAlert>
        </template>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="Cancelar"
          :disabled="busy"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-file-input"
          :label="summary ? `Importar ${plural(summary.persons, 'persona', 'personas')}` : 'Importar'"
          :loading="importing"
          :disabled="!summary || checking"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>
