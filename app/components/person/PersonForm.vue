<script setup lang="ts">
import { isBrowserImage } from '#shared/utils/format'
import { enumItems } from '#shared/utils/labels'
import { mediaTitle } from '#shared/utils/media'
import { SEXES, type Sex } from '#shared/constants/domain'
import type { MediaItem, Person } from '#shared/types/api'

/**
 * Create or edit a person. When editing, `media` lets the user pick the profile photo among the
 * person's images. Emits the saved person.
 */
const props = withDefaults(defineProps<{
  person?: Person | null
  media?: MediaItem[]
  initial?: { givenNames?: string, surname1?: string, surname2?: string, sex?: Sex }
}>(), { person: null, media: () => [], initial: () => ({}) })
const emit = defineEmits<{ saved: [Person], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()

const state = reactive({
  givenNames: props.person?.givenNames ?? props.initial.givenNames ?? '',
  surname1: props.person?.surname1 ?? props.initial.surname1 ?? '',
  surname2: props.person?.surname2 ?? props.initial.surname2 ?? '',
  nickname: props.person?.nickname ?? '',
  sex: (props.person?.sex ?? props.initial.sex ?? 'unknown') as Sex,
  living: props.person?.living ?? false,
  notes: props.person?.notes ?? '',
  photoMediaId: props.person?.photoMediaId ?? null as string | null
})
const saving = ref(false)

const sexItems = enumItems('sex', SEXES)
const images = computed(() => props.media.filter(m => isBrowserImage(m.contentType)))
const hasName = computed(() => (state.givenNames + state.surname1 + state.surname2).trim().length > 0)

async function save() {
  if (!hasName.value) return
  saving.value = true
  try {
    const saved = props.person
      ? await api<Person>(`/api/persons/${props.person.id}`, { method: 'PATCH', body: state })
      : await api<Person>('/api/persons', { method: 'POST', body: state })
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
      :label="t('common.givenNames')"
      :help="t('people.form.givenNamesHelp')"
    >
      <UInput
        v-model="state.givenNames"
        :placeholder="t('people.form.givenNamesPlaceholder')"
        class="w-full"
        autofocus
      />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('common.surname1')">
        <UInput
          v-model="state.surname1"
          :placeholder="t('people.form.surname1Placeholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('common.surname2')">
        <UInput
          v-model="state.surname2"
          :placeholder="t('people.form.surname2Placeholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('common.nickname')">
        <UInput
          v-model="state.nickname"
          :placeholder="t('people.form.nicknamePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('common.sex')">
        <USelect
          v-model="state.sex"
          :items="sexItems"
          class="w-full"
        />
      </UFormField>
    </div>
    <USwitch
      v-model="state.living"
      :label="t('people.living')"
      :description="t('people.form.livingDescription')"
    />
    <UFormField
      v-if="images.length"
      :label="t('people.profilePhoto')"
    >
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="size-14 rounded-md ring-1 ring-default grid place-items-center text-xs text-muted hover:bg-elevated"
          :class="state.photoMediaId === null && 'ring-2 ring-primary'"
          @click="state.photoMediaId = null"
        >
          {{ t('people.form.noPhoto') }}
        </button>
        <button
          v-for="image in images"
          :key="image.id"
          type="button"
          class="rounded-md"
          :class="state.photoMediaId === image.id && 'ring-2 ring-primary ring-offset-2 ring-offset-default'"
          :aria-label="t('people.form.usePhoto', { title: mediaTitle(image) })"
          @click="state.photoMediaId = image.id"
        >
          <MediaThumb
            :item="image"
            size="sm"
          />
        </button>
      </div>
    </UFormField>
    <UFormField :label="t('common.notes')">
      <UTextarea
        v-model="state.notes"
        :rows="3"
        autoresize
        :placeholder="t('people.form.notesPlaceholder')"
        class="w-full"
      />
    </UFormField>
    <p
      v-if="!hasName"
      class="text-xs text-error"
    >
      {{ t('errors.nameOrSurnameRequired') }}
    </p>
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
        :disabled="!hasName"
        :label="props.person ? t('common.saveChanges') : t('people.form.create')"
      />
    </div>
  </form>
</template>
