<script setup lang="ts">
import type { Repository } from '#shared/types/api'

/** Create or edit a repository: the archive or registry that keeps the originals. */
const props = defineProps<{ repository?: Repository | null }>()
const emit = defineEmits<{ saved: [Repository], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()

const state = reactive({
  name: props.repository?.name ?? '',
  address: props.repository?.address ?? '',
  phone: props.repository?.phone ?? '',
  email: props.repository?.email ?? '',
  url: props.repository?.url ?? '',
  notes: props.repository?.notes ?? ''
})
const saving = ref(false)

async function save() {
  if (!state.name.trim()) return
  saving.value = true
  try {
    const saved = props.repository
      ? await api<Repository>(`/api/repositories/${props.repository.id}`, { method: 'PATCH', body: state })
      : await api<Repository>('/api/repositories', { method: 'POST', body: state })
    await refreshNuxtData(['repositories', 'sources'])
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
      :label="t('common.name')"
      required
    >
      <UInput
        v-model="state.name"
        :placeholder="t('sources.repositoryForm.namePlaceholder')"
        class="w-full"
        autofocus
      />
    </UFormField>
    <UFormField :label="t('sources.repositoryForm.address')">
      <UInput
        v-model="state.address"
        :placeholder="t('sources.repositoryForm.addressPlaceholder')"
        class="w-full"
      />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('sources.repositoryForm.phone')">
        <UInput
          v-model="state.phone"
          type="tel"
          :placeholder="t('sources.repositoryForm.phonePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('sources.repositoryForm.email')">
        <UInput
          v-model="state.email"
          type="email"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField :label="t('sources.repositoryForm.web')">
      <UInput
        v-model="state.url"
        type="url"
        :placeholder="t('sources.repositoryForm.urlPlaceholder')"
        class="w-full"
      />
    </UFormField>
    <UFormField
      :label="t('common.notes')"
      :help="t('sources.repositoryForm.notesHelp')"
    >
      <UTextarea
        v-model="state.notes"
        :rows="3"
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
        :disabled="!state.name.trim()"
        :label="t('sources.repositoryForm.save')"
      />
    </div>
  </form>
</template>
