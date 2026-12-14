<script setup lang="ts">
import { MEDIA_KINDS, MEDIA_KIND_LABELS, type MediaKind } from '#shared/constants/domain'
import type { MediaItem } from '#shared/types/api'
import type { FuzzyDate } from '#shared/utils/dates'
import type { MediaLinkTarget } from '#shared/utils/schemas'

/**
 * Upload one or more files with shared metadata, linked to `links` (a person, event, source…).
 * Emits the created media items.
 */
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{
  links?: MediaLinkTarget[]
  defaultKind?: MediaKind
  heading?: string
}>(), { links: () => [], defaultKind: undefined, heading: 'Subir documentos o fotos' })
const emit = defineEmits<{ uploaded: [MediaItem[]] }>()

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

const kindItems = MEDIA_KINDS.map(k => ({ value: k, label: MEDIA_KIND_LABELS[k] }))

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
      notify.success(duplicates === 1 ? 'Ese archivo ya estaba subido: lo he enlazado' : 'Esos archivos ya estaban subidos: los he enlazado')
    } else {
      const uploaded = created.length - duplicates
      notify.success([
        uploaded === 1 ? 'Archivo subido' : `${uploaded} archivos subidos`,
        duplicates ? `${duplicates} ya estaba${duplicates === 1 ? '' : 'n'} subido${duplicates === 1 ? '' : 's'} y se ha${duplicates === 1 ? '' : 'n'} enlazado` : ''
      ].filter(Boolean).join('; '))
    }
    emit('uploaded', created)
    await refreshNuxtData('media')
    open.value = false
  } catch (error) {
    notify.error(error, 'No se ha podido subir')
    if (created.length) emit('uploaded', created)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="props.heading"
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
          label="Arrastra aquí los archivos"
          description="Fotos, escaneos de partidas y certificados, PDF…"
          layout="list"
          class="w-full min-h-36"
        />
        <div class="grid sm:grid-cols-2 gap-4">
          <UFormField
            label="Tipo"
            help="Si lo dejas vacío lo deduzco del archivo."
          >
            <USelect
              v-model="kind"
              :items="kindItems"
              placeholder="Automático"
              class="w-full"
            />
          </UFormField>
          <UFormField
            v-if="files.length <= 1"
            label="Título"
          >
            <UInput
              v-model="title"
              placeholder="Automático («Foto de …»)"
              class="w-full"
            />
          </UFormField>
        </div>
        <UFormField label="Fecha del documento o la foto">
          <FuzzyDateInput v-model="date" />
        </UFormField>
        <UFormField label="Lugar">
          <PlacePicker v-model="placeId" />
        </UFormField>
        <UFormField label="Descripción">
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
          Subiendo {{ current }} de {{ files.length }}…
        </p>
      </form>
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
          type="submit"
          form="media-upload-form"
          icon="i-lucide-upload"
          :label="files.length > 1 ? `Subir ${files.length} archivos` : 'Subir'"
          :loading="busy"
          :disabled="!files.length"
        />
      </div>
    </template>
  </UModal>
</template>
