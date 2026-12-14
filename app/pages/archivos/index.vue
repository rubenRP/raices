<script setup lang="ts">
import { MEDIA_KINDS, MEDIA_KIND_LABELS, type MediaKind } from '#shared/constants/domain'
import type { MediaItem } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { mediaTitle } from '#shared/utils/media'
import { foldText } from '#shared/utils/names'

const route = useRoute()
const router = useRouter()

const { data: media, pending, refresh } = useApiData<MediaItem[]>('media', '/api/media', () => [])

/** Kind filter in the query string: /archivos?tipo=certificate */
const kind = computed({
  get: () => (MEDIA_KINDS.includes(route.query.tipo as MediaKind) ? route.query.tipo as MediaKind : 'all'),
  set: (value: string) => { void router.replace({ query: { ...route.query, tipo: value === 'all' ? undefined : value } }) }
})
const search = ref('')

const counts = computed(() => {
  const map = new Map<string, number>()
  for (const item of media.value) map.set(item.kind, (map.get(item.kind) ?? 0) + 1)
  return map
})
const tabs = computed(() => [
  { value: 'all', label: 'Todo', badge: media.value.length || undefined },
  ...MEDIA_KINDS.map(k => ({ value: k, label: MEDIA_KIND_LABELS[k], badge: counts.value.get(k) || undefined }))
])

const filtered = computed(() => {
  const q = foldText(search.value)
  return media.value.filter(item =>
    (kind.value === 'all' || item.kind === kind.value)
    && (!q || foldText([mediaTitle(item), item.description, item.placeName, ...item.links.map(l => l.label)].filter(Boolean).join(' ')).includes(q))
  )
})

const uploading = ref(false)
const selected = ref<MediaItem | null>(null)
const detailOpen = ref(false)

function openItem(item: MediaItem) {
  selected.value = item
  detailOpen.value = true
}

function onChanged(fresh: MediaItem) {
  const index = media.value.findIndex(m => m.id === fresh.id)
  if (index >= 0) media.value.splice(index, 1, fresh)
  selected.value = fresh
}

async function onUploaded(items: MediaItem[]) {
  await refresh()
  if (items.length === 1) openItem(media.value.find(m => m.id === items[0]!.id) ?? items[0]!)
}
</script>

<template>
  <AppPage
    id="media"
    title="Documentos y fotos"
  >
    <template #actions>
      <UButton
        icon="i-lucide-upload"
        label="Subir"
        @click="uploading = true"
      />
    </template>

    <div class="space-y-5">
      <UTabs
        v-model="kind"
        :items="tabs"
        :content="false"
        variant="link"
        class="w-full overflow-x-auto"
      />

      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Busca por título, descripción, lugar o persona enlazada…"
        class="w-full sm:max-w-md"
      />

      <div
        v-if="pending && !media.length"
        class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4"
      >
        <USkeleton
          v-for="i in 6"
          :key="i"
          class="aspect-square"
        />
      </div>

      <UEmpty
        v-else-if="!media.length"
        icon="i-lucide-images"
        title="Aún no hay documentos ni fotos"
        description="Sube fotos de familia, escaneos de partidas de bautismo, certificados literales del Registro Civil o cualquier documento. Luego podrás enlazarlos con cada persona."
      >
        <template #actions>
          <UButton
            icon="i-lucide-upload"
            label="Subir el primero"
            @click="uploading = true"
          />
        </template>
      </UEmpty>

      <p
        v-else-if="!filtered.length"
        class="text-sm text-muted py-6 text-center"
      >
        No hay archivos que coincidan.
      </p>

      <div
        v-else
        class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4"
      >
        <button
          v-for="item in filtered"
          :key="item.id"
          type="button"
          class="group text-left space-y-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
          @click="openItem(item)"
        >
          <MediaThumb
            :item="item"
            size="lg"
            class="group-hover:ring-primary transition"
          />
          <span class="block text-sm font-medium truncate text-highlighted group-hover:text-primary">
            {{ mediaTitle(item) }}
          </span>
          <span class="block text-xs text-muted truncate">
            {{ [MEDIA_KIND_LABELS[item.kind], formatFuzzyDate(item.date)].filter(Boolean).join(' · ') }}
          </span>
          <span
            v-if="item.links.length"
            class="block text-xs text-dimmed truncate"
          >
            <UIcon
              name="i-lucide-link"
              class="size-3 align-[-1px]"
            />
            {{ item.links.map(l => l.label).join(', ') }}
          </span>
        </button>
      </div>
    </div>

    <MediaUploadModal
      v-model:open="uploading"
      :default-kind="kind === 'all' ? undefined : kind"
      @uploaded="onUploaded"
    />

    <MediaDetailSlideover
      v-model:open="detailOpen"
      :item="selected"
      @changed="onChanged"
      @deleted="() => refresh()"
    />
  </AppPage>
</template>
