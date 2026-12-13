<script setup lang="ts">
import { MEDIA_KIND_LABELS } from '#shared/constants/domain'
import type { MediaItem } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { formatBytes, isBrowserImage } from '#shared/utils/format'

/** Photos and documents of the person (or of their events), with a viewer and uploads. */
const props = defineProps<{
  personId: string
  media: MediaItem[]
  photoMediaId: string | null
}>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()

const uploading = ref(false)
const viewing = ref<MediaItem | null>(null)
const viewerOpen = computed({
  get: () => viewing.value !== null,
  set: (open: boolean) => { if (!open) viewing.value = null }
})

const isImage = (m: MediaItem) => isBrowserImage(m.contentType)
const isPdf = (m: MediaItem) => m.contentType === 'application/pdf'
const directLink = (m: MediaItem) => m.links.find(l => l.personId === props.personId) ?? null

async function setProfile(m: MediaItem) {
  try {
    await api(`/api/persons/${props.personId}`, { method: 'PATCH', body: { photoMediaId: m.id } })
    notify.success('Foto de perfil actualizada')
    emit('changed')
  } catch (error) {
    notify.error(error)
  }
}

async function unlink(m: MediaItem) {
  const link = directLink(m)
  if (!link) return
  if (!await confirm({ title: '¿Quitar este archivo de la persona?', description: 'El archivo no se borra; sigue en Documentos y fotos.', confirmLabel: 'Quitar' })) return
  try {
    await api(`/api/media-links/${link.id}`, { method: 'DELETE' })
    if (props.photoMediaId === m.id) {
      await api(`/api/persons/${props.personId}`, { method: 'PATCH', body: { photoMediaId: null } })
    }
    viewing.value = null
    emit('changed')
  } catch (error) {
    notify.error(error, 'No se ha podido quitar')
  }
}

function uploaded(items: MediaItem[]) {
  // The first photo uploaded to someone without a profile picture becomes it.
  const firstImage = items.find(isImage)
  if (!props.photoMediaId && firstImage) void setProfile(firstImage)
  else emit('changed')
}

defineExpose({ upload: () => (uploading.value = true) })
</script>

<template>
  <div>
    <div
      v-if="props.media.length"
      class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2"
    >
      <button
        v-for="m in props.media"
        :key="m.id"
        type="button"
        class="group relative text-left"
        :aria-label="`Ver ${m.title || MEDIA_KIND_LABELS[m.kind]}`"
        @click="viewing = m"
      >
        <MediaThumb
          :item="m"
          size="lg"
          class="transition group-hover:ring-primary/50"
        />
        <UIcon
          v-if="m.id === props.photoMediaId"
          name="i-lucide-circle-user-round"
          class="absolute top-1 right-1 size-4 text-inverted drop-shadow"
          aria-label="Foto de perfil"
        />
        <span class="mt-1 block truncate text-xs text-muted">{{ m.title || MEDIA_KIND_LABELS[m.kind] }}</span>
      </button>
    </div>
    <p
      v-else
      class="text-sm text-dimmed"
    >
      Sube fotos, partidas o certificados de esta persona.
    </p>

    <MediaUploadModal
      v-model:open="uploading"
      :links="[{ personId: props.personId }]"
      heading="Subir a esta persona"
      @uploaded="uploaded"
    />

    <UModal
      v-model:open="viewerOpen"
      :title="viewing?.title || (viewing ? MEDIA_KIND_LABELS[viewing.kind] : '')"
      :description="viewing ? [MEDIA_KIND_LABELS[viewing.kind], formatFuzzyDate(viewing.date, 'long'), viewing.placeName, formatBytes(viewing.size)].filter(Boolean).join(' · ') : undefined"
      :ui="{ content: 'sm:max-w-4xl' }"
    >
      <template #body>
        <div
          v-if="viewing"
          class="space-y-4"
        >
          <div class="rounded-md bg-muted overflow-hidden grid place-items-center">
            <img
              v-if="isImage(viewing)"
              :src="viewing.url"
              :alt="viewing.title"
              class="max-h-[70vh] w-auto object-contain"
            >
            <iframe
              v-else-if="isPdf(viewing)"
              :src="viewing.url"
              :title="viewing.title"
              class="w-full h-[70vh] bg-white"
            />
            <div
              v-else
              class="py-16 text-center text-muted"
            >
              <UIcon
                name="i-lucide-file"
                class="size-10"
              />
              <p class="mt-2 text-sm">
                Este tipo de archivo no se puede previsualizar.
              </p>
            </div>
          </div>
          <p
            v-if="viewing.description"
            class="text-sm text-toned whitespace-pre-line"
          >
            {{ viewing.description }}
          </p>
          <div
            v-if="viewing.links.length"
            class="flex flex-wrap gap-1.5"
          >
            <UBadge
              v-for="link in viewing.links"
              :key="link.id"
              color="neutral"
              variant="subtle"
              icon="i-lucide-link"
              :label="link.label"
            />
          </div>
        </div>
      </template>
      <template #footer>
        <div
          v-if="viewing"
          class="flex w-full flex-wrap items-center gap-2"
        >
          <UButton
            v-if="isImage(viewing) && viewing.id !== props.photoMediaId"
            icon="i-lucide-circle-user-round"
            color="neutral"
            variant="outline"
            label="Usar como foto de perfil"
            @click="setProfile(viewing)"
          />
          <UButton
            v-if="directLink(viewing)"
            icon="i-lucide-unlink"
            color="neutral"
            variant="ghost"
            label="Quitar de esta persona"
            @click="unlink(viewing)"
          />
          <div class="ml-auto flex gap-2">
            <UButton
              :to="viewing.url"
              target="_blank"
              icon="i-lucide-external-link"
              color="neutral"
              variant="ghost"
              label="Abrir"
            />
            <UButton
              :to="`${viewing.url}?download=1`"
              external
              icon="i-lucide-download"
              label="Descargar"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
