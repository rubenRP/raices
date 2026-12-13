<script setup lang="ts">
import { SOURCE_KINDS, SOURCE_KIND_LABELS, type SourceKind } from '#shared/constants/domain'
import type { Repository, Source } from '#shared/types/api'

/** Create or edit a source (a parish book, a civil registry entry, a census…). */
const props = defineProps<{ source?: Source | null, initialTitle?: string }>()
const emit = defineEmits<{ saved: [Source], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { repositories, refresh: refreshRepositories } = useRepositories()

const state = reactive({
  title: props.source?.title ?? props.initialTitle ?? '',
  kind: (props.source?.kind ?? 'parish_register') as SourceKind,
  repositoryId: props.source?.repositoryId ?? undefined as string | undefined,
  author: props.source?.author ?? '',
  callNumber: props.source?.callNumber ?? '',
  coverage: props.source?.coverage ?? '',
  url: props.source?.url ?? '',
  notes: props.source?.notes ?? ''
})
const saving = ref(false)

const kindItems = SOURCE_KINDS.map(k => ({ value: k, label: SOURCE_KIND_LABELS[k] }))
const repositoryItems = computed(() => repositories.value.map(r => ({ value: r.id, label: r.name })))

async function createRepository(name: string) {
  try {
    const repo = await api<Repository>('/api/repositories', { method: 'POST', body: { name } })
    await refreshRepositories()
    state.repositoryId = repo.id
  } catch (error) {
    notify.error(error)
  }
}

async function save() {
  if (!state.title.trim()) return
  saving.value = true
  try {
    const body = { ...state, repositoryId: state.repositoryId ?? null }
    const saved = props.source
      ? await api<Source>(`/api/sources/${props.source.id}`, { method: 'PATCH', body })
      : await api<Source>('/api/sources', { method: 'POST', body })
    await refreshNuxtData('sources')
    emit('saved', saved)
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="space-y-4"
    @submit.prevent="save"
  >
    <UFormField
      label="Título"
      required
    >
      <UInput
        v-model="state.title"
        placeholder="Libro 2 de bautismos de San Andrés de las Puentes"
        class="w-full"
        autofocus
      />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField label="Tipo">
        <USelect
          v-model="state.kind"
          :items="kindItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        label="Archivo"
        help="Dónde se guarda el original."
      >
        <USelectMenu
          v-model="state.repositoryId"
          :items="repositoryItems"
          value-key="value"
          create-item
          clear
          placeholder="Archivo Diocesano de Astorga…"
          class="w-full"
          @create="createRepository"
        >
          <template #create-item-label="{ item }">
            Crear archivo «{{ item }}»
          </template>
        </USelectMenu>
      </UFormField>
      <UFormField
        label="Signatura"
        help="Referencia en el archivo."
      >
        <UInput
          v-model="state.callNumber"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Años que cubre">
        <UInput
          v-model="state.coverage"
          placeholder="1730–1851"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Autor o institución">
        <UInput
          v-model="state.author"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Enlace">
        <UInput
          v-model="state.url"
          type="url"
          placeholder="https://pares.mcu.es/…"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField label="Notas">
      <UTextarea
        v-model="state.notes"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>
    <div class="flex justify-end gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        label="Cancelar"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!state.title.trim()"
        label="Guardar fuente"
      />
    </div>
  </form>
</template>
