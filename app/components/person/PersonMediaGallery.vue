<script setup lang="ts">
import type { MediaView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { formatBytes, isBrowserImage } from '#shared/utils/format'
import { enumLabel } from '#shared/utils/labels'
import { mediaTitle } from '#shared/utils/media'

/** Photos and documents of the person (or of their events), with a viewer and uploads. */
const props = defineProps<{
  personId: string
  media: MediaView[]
  photoMediaId: string | null
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { t } = useI18n()

const uploading = ref(false)
const viewingId = ref<string | null>(null)
const viewing = computed(() => props.media.find(m => m.id === viewingId.value) ?? null)
const viewerOpen = computed({
  get: () => viewing.value !== null,
  set: (open: boolean) => { if (!open) viewingId.value = null }
})

const isImage = (m: MediaView) => isBrowserImage(m.contentType)
const isPdf = (m: MediaView) => m.contentType === 'application/pdf'
const directLink = (m: MediaView) => m.links.find(l => l.personId === props.personId) ?? null

async function setProfile(m: MediaView | null) {
  try {
    await api(`/api/persons/${props.personId}`, { method: 'PATCH', body: { photoMediaId: m?.id ?? null } })
    notify.success(t(m ? 'people.media.profileUpdated' : 'people.media.profileRemoved'))
    emit('changed')
  } catch (error) {
    notify.error(error)
  }
}

async function unlink(m: MediaView) {
  const link = directLink(m)
  if (!link) return
  if (!await confirm({ title: t('people.media.unlinkTitle'), description: t('people.media.unlinkDescription'), confirmLabel: t('common.remove') })) return
  try {
    await api(`/api/media-links/${link.id}`, { method: 'DELETE' })
    if (props.photoMediaId === m.id) {
      await api(`/api/persons/${props.personId}`, { method: 'PATCH', body: { photoMediaId: null } })
    }
    viewingId.value = null
    emit('changed')
  } catch (error) {
    notify.error(error, t('people.removeFailed'))
  }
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
        :aria-label="t('people.media.view', { title: mediaTitle(m) })"
        @click="viewingId = m.id"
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
          :aria-label="t('people.profilePhoto')"
        />
        <span class="mt-1 block truncate text-xs text-muted">{{ mediaTitle(m) }}</span>
      </button>
    </div>
    <p
      v-else
      class="text-sm text-dimmed"
    >
      {{ t('people.media.empty') }}
    </p>

    <MediaUploadModal
      v-if="!props.readonly"
      v-model:open="uploading"
      :links="[{ personId: props.personId }]"
      :heading="t('people.media.uploadHeading')"
      @uploaded="emit('changed')"
    />

    <UModal
      v-model:open="viewerOpen"
      :title="viewing ? mediaTitle(viewing) : ''"
      :description="viewing ? [enumLabel('mediaKind', viewing.kind), formatFuzzyDate(viewing.date, 'long'), viewing.placeName, formatBytes(viewing.size)].filter(Boolean).join(' · ') : undefined"
      :ui="{ content: 'sm:max-w-4xl' }"
    >
      <template #body>
        <div
          v-if="viewing"
          class="space-y-4"
        >
          <MediaPhoto
            v-if="isImage(viewing)"
            :item="viewing"
            :person-id="props.personId"
            :readonly="props.readonly"
            @changed="emit('changed')"
          />
          <div
            v-else
            class="rounded-md bg-muted overflow-hidden grid place-items-center"
          >
            <iframe
              v-if="isPdf(viewing)"
              :src="viewing.url"
              :title="mediaTitle(viewing)"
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
                {{ t('people.media.noPreview') }}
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
            v-if="!props.readonly && isImage(viewing)"
            icon="i-lucide-circle-user-round"
            color="neutral"
            variant="outline"
            :label="t(viewing.id === props.photoMediaId ? 'people.media.removeProfile' : 'people.media.useAsProfile')"
            @click="setProfile(viewing.id === props.photoMediaId ? null : viewing)"
          />
          <UButton
            v-if="!props.readonly && directLink(viewing)"
            icon="i-lucide-unlink"
            color="neutral"
            variant="ghost"
            :label="t('people.media.removeFromPerson')"
            @click="unlink(viewing)"
          />
          <div class="ml-auto flex gap-2">
            <UButton
              :to="viewing.url"
              target="_blank"
              icon="i-lucide-external-link"
              color="neutral"
              variant="ghost"
              :label="t('common.open')"
            />
            <UButton
              :to="`${viewing.url}?download=1`"
              external
              icon="i-lucide-download"
              :label="t('common.download')"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
