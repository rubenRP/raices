<script setup lang="ts">
import { SOURCE_KINDS, type SourceKind } from '#shared/constants/domain'
import type { Repository, Source } from '#shared/types/api'
import { enumItems } from '#shared/utils/labels'

/** Create or edit a source (a parish book, a civil registry entry, a census…). */
const props = defineProps<{ source?: Source | null, initialTitle?: string }>()
const emit = defineEmits<{ saved: [Source], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()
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

const kindItems = enumItems('sourceKind', SOURCE_KINDS)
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
      :label="t('common.title')"
      required
    >
      <UInput
        v-model="state.title"
        :placeholder="t('sources.sourceForm.titlePlaceholder')"
        class="w-full"
        autofocus
      />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('common.type')">
        <USelect
          v-model="state.kind"
          :items="kindItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        :label="t('sources.fields.repository')"
        :help="t('sources.sourceForm.repositoryHelp')"
      >
        <USelectMenu
          v-model="state.repositoryId"
          :items="repositoryItems"
          value-key="value"
          create-item
          clear
          :placeholder="t('sources.sourceForm.repositoryPlaceholder')"
          class="w-full"
          @create="createRepository"
        >
          <template #create-item-label="{ item }">
            {{ t('sources.sourceForm.createRepository', { name: item }) }}
          </template>
        </USelectMenu>
      </UFormField>
      <UFormField
        :label="t('sources.fields.callNumber')"
        :help="t('sources.sourceForm.callNumberHelp')"
      >
        <UInput
          v-model="state.callNumber"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('sources.fields.coverage')">
        <UInput
          v-model="state.coverage"
          :placeholder="t('sources.sourceForm.coveragePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('sources.fields.author')">
        <UInput
          v-model="state.author"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('sources.fields.link')">
        <UInput
          v-model="state.url"
          type="url"
          :placeholder="t('sources.sourceForm.urlPlaceholder')"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField :label="t('common.notes')">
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
        :label="t('common.cancel')"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!state.title.trim()"
        :label="t('sources.sourceForm.save')"
      />
    </div>
  </form>
</template>
