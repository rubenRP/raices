<script setup lang="ts">
import type { CitationView, MediaItem, SourceWithRepository } from '#shared/types/api'
import { enumLabel } from '#shared/utils/labels'
import { mediaTitle } from '#shared/utils/media'

const route = useRoute()
const id = computed(() => String(route.params.id))
const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { t } = useI18n()
const toErrorText = useErrorMessage()

const { data: source, error, refresh: refreshSource } = useApiData<SourceWithRepository | null>(
  () => `source-${id.value}`,
  () => `/api/sources/${id.value}`,
  () => null
)
const { data: citations, pending: citationsPending, refresh: refreshCitations } = useApiData<CitationView[]>(
  () => `citations-source-${id.value}`,
  () => `/api/citations?sourceId=${id.value}`,
  () => []
)
const { data: media, refresh: refreshMedia } = useApiData<MediaItem[]>(
  () => `media-source-${id.value}`,
  () => `/api/media?sourceId=${id.value}`,
  () => []
)

const errorText = computed(() => (error.value ? toErrorText(error.value) : ''))

const editing = ref(false)
const citationModal = ref<CitationView | null>(null)
const uploading = ref(false)
const selectedMedia = ref<MediaItem | null>(null)
const mediaOpen = ref(false)

function openMedia(item: MediaItem) {
  selectedMedia.value = item
  mediaOpen.value = true
}

async function removeSource() {
  if (!source.value) return
  const count = citations.value.length
  const ok = await confirm({
    title: t('sources.detail.deleteSourceTitle', { title: source.value.title }),
    description: count
      ? t('sources.detail.deleteSourceWithCitations', count)
      : t('common.cannotUndo')
  })
  if (!ok) return
  try {
    await api(`/api/sources/${id.value}`, { method: 'DELETE' })
    await refreshNuxtData('sources')
    notify.success(t('sources.detail.sourceDeleted'))
    await navigateTo('/sources')
  } catch (e) {
    notify.error(e, t('common.deleteFailed'))
  }
}

async function removeCitation(citation: CitationView) {
  const ok = await confirm({ title: t('sources.detail.deleteCitationTitle'), description: t('sources.citation.about', { target: citation.targetLabel }) })
  if (!ok) return
  try {
    await api(`/api/citations/${citation.id}`, { method: 'DELETE' })
    await Promise.all([refreshCitations(), refreshSource(), refreshNuxtData('sources')])
    notify.success(t('sources.detail.citationDeleted'))
  } catch (e) {
    notify.error(e, t('common.deleteFailed'))
  }
}

async function onCitationSaved() {
  citationModal.value = null
  await Promise.all([refreshCitations(), refreshSource()])
  notify.success(t('sources.detail.citationSaved'))
}

async function onSourceSaved() {
  editing.value = false
  await refreshSource()
  notify.success(t('sources.detail.sourceSaved'))
}

async function onMediaChanged() {
  await refreshMedia()
}
</script>

<template>
  <AppPage
    id="source"
    :title="source?.title ?? t('common.source')"
    back="/sources"
  >
    <template #actions>
      <template v-if="source">
        <UButton
          icon="i-lucide-pencil"
          :label="t('common.edit')"
          color="neutral"
          variant="outline"
          class="hidden sm:inline-flex"
          @click="editing = true"
        />
        <UDropdownMenu
          :items="[[
            { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => (editing = true) },
            { label: t('sources.detail.deleteSource'), icon: 'i-lucide-trash-2', color: 'error', onSelect: removeSource }
          ]]"
        >
          <UButton
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            :aria-label="t('common.moreActions')"
          />
        </UDropdownMenu>
      </template>
    </template>

    <UEmpty
      v-if="error"
      icon="i-lucide-book-x"
      :title="t('sources.detail.notFound')"
      :description="errorText"
    >
      <template #actions>
        <UButton
          to="/sources"
          :label="t('sources.detail.backToSources')"
          icon="i-lucide-arrow-left"
        />
      </template>
    </UEmpty>

    <div
      v-else-if="!source"
      class="space-y-3"
    >
      <USkeleton class="h-8 w-2/3" />
      <USkeleton class="h-24 w-full" />
    </div>

    <div
      v-else
      class="space-y-8 max-w-4xl"
    >
      <!-- Header -->
      <section class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <UBadge
            :label="enumLabel('sourceKind', source.kind)"
            color="primary"
            variant="subtle"
          />
          <span
            v-if="source.coverage"
            class="text-sm text-muted"
          >{{ source.coverage }}</span>
        </div>
        <h1 class="text-2xl sm:text-3xl font-semibold text-highlighted">
          {{ source.title }}
        </h1>
        <dl class="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div v-if="source.repositoryName">
            <dt class="text-muted">
              {{ t('sources.fields.repository') }}
            </dt>
            <dd>
              <NuxtLink
                to="/sources?tab=repositories"
                class="hover:text-primary"
              >
                {{ source.repositoryName }}
              </NuxtLink>
            </dd>
          </div>
          <div v-if="source.callNumber">
            <dt class="text-muted">
              {{ t('sources.fields.callNumber') }}
            </dt>
            <dd>{{ source.callNumber }}</dd>
          </div>
          <div v-if="source.author">
            <dt class="text-muted">
              {{ t('sources.fields.author') }}
            </dt>
            <dd>{{ source.author }}</dd>
          </div>
          <div v-if="source.url">
            <dt class="text-muted">
              {{ t('sources.fields.link') }}
            </dt>
            <dd class="truncate">
              <a
                :href="source.url"
                target="_blank"
                rel="noopener"
                class="text-primary hover:underline"
              >{{ source.url }}</a>
            </dd>
          </div>
        </dl>
        <p
          v-if="source.notes"
          class="text-sm text-toned whitespace-pre-line"
        >
          {{ source.notes }}
        </p>
      </section>

      <!-- Citations -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-xl font-semibold text-highlighted">
            {{ t('sources.detail.citations') }}
            <span class="text-base font-normal text-muted tabular-nums">({{ citations.length }})</span>
          </h2>
        </div>
        <p class="text-sm text-muted">
          {{ t('sources.detail.citationsHint') }}
        </p>
        <div
          v-if="citationsPending && !citations.length"
          class="space-y-2"
        >
          <USkeleton
            v-for="i in 2"
            :key="i"
            class="h-16 w-full"
          />
        </div>
        <p
          v-else-if="!citations.length"
          class="text-sm text-dimmed italic"
        >
          {{ t('sources.detail.noCitations') }}
        </p>
        <div
          v-else
          class="divide-y divide-default border-y border-default"
        >
          <SourceCitationCard
            v-for="citation in citations"
            :key="citation.id"
            :citation="citation"
            :focused="route.query.citation === citation.id"
            @edit="(c: CitationView) => (citationModal = c)"
            @delete="removeCitation"
          />
        </div>
      </section>

      <!-- Media -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-xl font-semibold text-highlighted">
            {{ t('sources.detail.media') }}
            <span class="text-base font-normal text-muted tabular-nums">({{ media.length }})</span>
          </h2>
          <UButton
            icon="i-lucide-upload"
            :label="t('common.upload')"
            color="neutral"
            variant="outline"
            @click="uploading = true"
          />
        </div>
        <p
          v-if="!media.length"
          class="text-sm text-dimmed italic"
        >
          {{ t('sources.detail.noMedia') }}
        </p>
        <div
          v-else
          class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3"
        >
          <button
            v-for="item in media"
            :key="item.id"
            type="button"
            class="text-left space-y-1 group"
            @click="openMedia(item)"
          >
            <MediaThumb
              :item="item"
              size="lg"
              class="group-hover:ring-primary transition"
            />
            <span class="block text-xs truncate text-toned group-hover:text-primary">{{ mediaTitle(item) }}</span>
          </button>
        </div>
      </section>
    </div>

    <UModal
      v-model:open="editing"
      :title="t('sources.detail.editSource')"
    >
      <template #body>
        <SourceForm
          :source="source"
          @saved="onSourceSaved"
          @cancel="editing = false"
        />
      </template>
    </UModal>

    <UModal
      :open="citationModal !== null"
      :title="t('sources.detail.editCitation')"
      @update:open="(open: boolean) => !open && (citationModal = null)"
    >
      <template #body>
        <SourceCitationForm
          :citation="citationModal"
          @saved="onCitationSaved"
          @cancel="citationModal = null"
        />
      </template>
    </UModal>

    <MediaUploadModal
      v-model:open="uploading"
      :links="[{ sourceId: id }]"
      default-kind="document"
      :heading="t('sources.detail.uploadHeading')"
      @uploaded="onMediaChanged"
    />

    <MediaDetailSlideover
      v-model:open="mediaOpen"
      :item="selectedMedia"
      @changed="onMediaChanged"
      @deleted="onMediaChanged"
    />
  </AppPage>
</template>
