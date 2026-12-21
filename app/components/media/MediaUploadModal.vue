<script setup lang="ts">
import { MEDIA_KINDS, type MediaKind } from '#shared/constants/domain'
import type { MediaItem } from '#shared/types/api'
import type { FuzzyDate } from '#shared/utils/dates'
import { enumItems } from '#shared/utils/labels'
import type { MediaLinkTarget } from '#shared/utils/schemas'

/**
 * Upload one or more files with shared metadata, linked to `links` (a person, event, source…).
 * Emits the created media items.
 */
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{
  links?: MediaLinkTarget[]
  defaultKind?: MediaKind
  /** Modal title; defaults to «Subir documentos o fotos». */
  heading?: string
}>(), { links: () => [], defaultKind: undefined, heading: undefined })
const emit = defineEmits<{ uploaded: [MediaItem[]] }>()

const { t } = useI18n()

const { upload, progress } = useUpload()
const notify = useNotify()

const files = ref<File[]>([])
const kind = ref<MediaKind | undefined>(props.defaultKind)
const title = ref('')
const description = ref('')
const date = ref<FuzzyDate | null>(null)
const placeId = ref<string | null>(null)
const busy = ref(false)
const current = ref(0)

watch(open, (value) => {
  if (!value) return
  files.value = []
  kind.value = props.defaultKind
  title.value = ''
  description.value = ''
  date.value = null
  placeId.value = null
})

const kindItems = enumItems('mediaKind', MEDIA_KINDS)

async function submit() {
  if (!files.value.length) return
  busy.value = true
  const created: Array<MediaItem & { duplicate: boolean }> = []
  try {
    for (const [index, file] of files.value.entries()) {
      current.value = index + 1
      created.push(await upload(file, {
        kind: kind.value ?? guessMediaKind(file),
        title: files.value.length === 1 && title.value.trim() ? title.value.trim() : undefined,
        description: description.value || null,
        date: date.value,
        placeId: placeId.value,
        links: props.links
      }))
    }
    const duplicates = created.filter(item => item.duplicate).length
    if (duplicates === created.length) {
      notify.success(t('media.upload.allDuplicates', duplicates))
    } else {
      const uploaded = created.length - duplicates
      notify.success([
        t('media.upload.uploaded', uploaded),
        duplicates ? t('media.upload.duplicatesLinked', duplicates) : ''
      ].filter(Boolean).join('; '))
    }
    emit('uploaded', created)
    await refreshNuxtData('media')
    open.value = false
  } catch (error) {
    notify.error(error, t('media.upload.failed'))
    if (created.length) emit('uploaded', created)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="props.heading ?? t('media.upload.heading')"
    :dismissible="!busy"
  >
    <template #body>
      <form
        id="media-upload-form"
        class="space-y-4"
        @submit.prevent="submit"
      >
        <UFileUpload
          v-model="files"
          multiple
          accept="image/*,application/pdf,.tif,.tiff"
          :label="t('media.upload.dropLabel')"
          :description="t('media.upload.dropDescription')"
          layout="list"
          class="w-full min-h-36"
        />
        <div class="grid sm:grid-cols-2 gap-4">
          <UFormField
            :label="t('common.type')"
            :help="t('media.upload.kindHelp')"
          >
            <USelect
              v-model="kind"
              :items="kindItems"
              :placeholder="t('media.upload.automatic')"
              class="w-full"
            />
          </UFormField>
          <UFormField
            v-if="files.length <= 1"
            :label="t('common.title')"
          >
            <UInput
              v-model="title"
              :placeholder="t('media.upload.titlePlaceholder')"
              class="w-full"
            />
          </UFormField>
        </div>
        <UFormField :label="t('media.upload.dateLabel')">
          <FuzzyDateInput v-model="date" />
        </UFormField>
        <UFormField :label="t('common.place')">
          <PlacePicker v-model="placeId" />
        </UFormField>
        <UFormField :label="t('common.description')">
          <UTextarea
            v-model="description"
            :rows="2"
            autoresize
            class="w-full"
          />
        </UFormField>
        <UProgress
          v-if="busy"
          :model-value="progress ?? 0"
          :max="100"
          status
        />
        <p
          v-if="busy && files.length > 1"
          class="text-xs text-muted"
        >
          {{ t('media.upload.progress', { current, total: files.length }) }}
        </p>
      </form>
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
          type="submit"
          form="media-upload-form"
          icon="i-lucide-upload"
          :label="files.length > 1 ? t('media.upload.submitMany', { n: files.length }) : t('common.upload')"
          :loading="busy"
          :disabled="!files.length"
        />
      </div>
    </template>
  </UModal>
</template>
