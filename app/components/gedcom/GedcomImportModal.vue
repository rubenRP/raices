<script setup lang="ts">
import type { GedcomImportSummary, GedcomWarning } from '#shared/types/api'

/**
 * Imports a GEDCOM file in two steps: a dry run that shows what would be added, then the import.
 * The file goes gzipped: Vercel caps request bodies at 4.5 MB.
 */
const open = defineModel<boolean>('open', { default: false })

const api = useApi()
const notify = useNotify()
const { t } = useI18n()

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
    notify.error(error, t('settings.gedcomImport.readFailed'))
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
    notify.success(t('settings.gedcomImport.imported', result.persons))
    await Promise.all([invalidateTree(), refreshNuxtData()])
    open.value = false
  } catch (error) {
    notify.error(error, t('settings.gedcomImport.importFailed'))
  } finally {
    importing.value = false
  }
}

/** «3 personas», "3 people"… */
const count = (key: string, n: number) => t(`settings.gedcomImport.${key}`, n)

const lines = computed(() => {
  const s = summary.value
  if (!s) return []
  const persons = count('persons', s.persons)
  const places = count('newPlaces', s.newPlaces)
  return [
    s.living ? t('settings.gedcomImport.personsLiving', { persons, living: count('living', s.living) }) : persons,
    count('families', s.families),
    count('events', s.events),
    t('settings.gedcomImport.sourcesAndCitations', { sources: count('sources', s.sources), citations: count('citations', s.citations) }),
    s.repositories ? count('repositories', s.repositories) : '',
    s.reusedPlaces ? t('settings.gedcomImport.newAndReusedPlaces', { new: places, reused: count('reusedPlaces', s.reusedPlaces) }) : places,
    s.tasks ? count('tasks', s.tasks) : '',
    s.mediaLinks ? count('mediaLinks', s.mediaLinks) : ''
  ].filter(Boolean)
})

/** A warning in the interface language; «(3)» when it happened more than once. */
function warningText(warning: GedcomWarning): string {
  if (warning.code === 'mediaNotImported') return t('settings.gedcomWarnings.mediaNotImported', warning.count)
  const text = t(`settings.gedcomWarnings.${warning.code}`, warning.params)
  return warning.count > 1 ? t('settings.gedcomImport.warningCount', { warning: text, count: warning.count }) : text
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="t('settings.gedcomImport.title')"
    :description="t('settings.gedcomImport.description')"
    :dismissible="!busy"
  >
    <template #body>
      <div class="space-y-4">
        <UFileUpload
          v-model="file"
          accept=".ged,.gedcom,text/plain"
          :label="t('settings.gedcomImport.dropLabel')"
          :description="t('settings.gedcomImport.dropDescription')"
          layout="list"
          :disabled="busy"
          class="w-full min-h-28"
        />
        <p
          v-if="checking"
          class="text-sm text-muted"
        >
          {{ t('settings.gedcomImport.reading') }}
        </p>
        <template v-if="summary">
          <div>
            <p class="text-sm font-medium text-highlighted">
              {{ t('settings.gedcomImport.willAdd') }}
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
            :description="t('settings.gedcomImport.allNew')"
          />
          <UAlert
            v-if="summary.warnings.length"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            :title="t('settings.gedcomImport.warningsTitle')"
          >
            <template #description>
              <ul class="list-disc pl-4 space-y-0.5">
                <li
                  v-for="warning in summary.warnings"
                  :key="`${warning.code}:${JSON.stringify(warning.params)}`"
                >
                  {{ warningText(warning) }}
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
          :label="t('common.cancel')"
          :disabled="busy"
          @click="open = false"
        />
        <UButton
          icon="i-lucide-file-input"
          :label="summary ? t('settings.gedcomImport.importPersons', summary.persons) : t('settings.gedcomImport.importButton')"
          :loading="importing"
          :disabled="!summary || checking"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>
