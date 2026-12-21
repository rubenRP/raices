<script setup lang="ts">
import type { Place, PlaceWithCounts } from '#shared/types/api'
import { foldText } from '#shared/utils/names'
import { isDefaultCountry } from '#shared/utils/places'

const api = useApi()
const { t } = useI18n()
const notify = useNotify()
const confirm = useConfirm()
const { places, pending, refresh } = usePlaces()
const { defaultCountry } = useAppSettings()

const search = ref('')
const filtered = computed(() => {
  const q = foldText(search.value)
  return places.value.filter(p => !q || foldText([placeLabel(p), p.parish, p.country].filter(Boolean).join(' ')).includes(q))
})
const missingCoordinates = computed(() => places.value.filter(p => p.latitude === null || p.longitude === null).length)

const modal = ref<{ place: Place | null } | null>(null)

async function remove(place: PlaceWithCounts) {
  const ok = await confirm({
    title: t('places.confirmDelete', { name: place.name }),
    description: place.eventCount
      ? t('places.deleteKeepsEvents', place.eventCount)
      : t('common.cannotUndo')
  })
  if (!ok) return
  try {
    await api<{ ok: boolean }>(`/api/places/${place.id}`, { method: 'DELETE' })
    await Promise.all([refresh(), invalidateTree()])
    notify.success(t('places.deleted'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

async function onSaved() {
  modal.value = null
  await invalidateTree()
  notify.success(t('places.saved'))
}
</script>

<template>
  <AppPage
    id="places"
    :title="t('nav.places')"
  >
    <template #actions>
      <UButton
        icon="i-lucide-plus"
        :label="t('places.newPlace')"
        @click="modal = { place: null }"
      />
    </template>

    <div class="space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          :placeholder="t('places.list.searchPlaceholder')"
          class="flex-1 sm:max-w-md"
        />
        <UButton
          to="/timeline"
          icon="i-lucide-map"
          :label="t('common.viewOnMap')"
          color="neutral"
          variant="outline"
          class="sm:ml-auto"
        />
      </div>

      <p
        v-if="missingCoordinates"
        class="text-sm text-muted flex items-center gap-1.5"
      >
        <UIcon
          name="i-lucide-map-pin-off"
          class="size-4"
        />
        {{ t('places.list.missingCoordinates', missingCoordinates) }}
      </p>

      <div
        v-if="pending && !places.length"
        class="space-y-2"
      >
        <USkeleton
          v-for="i in 4"
          :key="i"
          class="h-14 w-full"
        />
      </div>

      <UEmpty
        v-else-if="!places.length"
        icon="i-lucide-map-pin"
        :title="t('places.list.emptyTitle')"
        :description="t('places.list.emptyDescription')"
      >
        <template #actions>
          <UButton
            icon="i-lucide-plus"
            :label="t('places.list.addPlace')"
            @click="modal = { place: null }"
          />
        </template>
      </UEmpty>

      <p
        v-else-if="!filtered.length"
        class="text-sm text-muted py-6 text-center"
      >
        {{ t('places.list.noMatches') }}
      </p>

      <ul
        v-else
        class="divide-y divide-default rounded-lg border border-default bg-elevated/40"
      >
        <li
          v-for="place in filtered"
          :key="place.id"
          class="flex items-center gap-3 px-4 py-3 hover:bg-elevated transition-colors"
        >
          <UIcon
            :name="place.latitude !== null && place.longitude !== null ? 'i-lucide-map-pin' : 'i-lucide-map-pin-off'"
            class="size-5 shrink-0"
            :class="place.latitude !== null && place.longitude !== null ? 'text-primary' : 'text-dimmed'"
            :title="place.latitude !== null ? t('places.list.withCoordinates') : t('places.list.withoutCoordinates')"
          />
          <NuxtLink
            :to="`/places/${place.id}`"
            class="min-w-0 flex-1"
          >
            <span class="block font-medium text-highlighted truncate hover:text-primary">{{ place.name }}</span>
            <span class="block text-sm text-muted truncate">
              {{ [place.parish && place.parish !== place.name ? t('places.list.parishOf', { name: place.parish }) : null, place.municipality, place.province, isDefaultCountry(place.country, defaultCountry) ? null : place.country].filter(Boolean).join(' · ') || '—' }}
            </span>
          </NuxtLink>
          <span class="text-xs text-muted tabular-nums shrink-0">
            {{ t('places.eventsCount', place.eventCount) }}
          </span>
          <UDropdownMenu
            :items="[[
              { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => (modal = { place }) },
              { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => remove(place) }
            ]]"
          >
            <UButton
              icon="i-lucide-ellipsis-vertical"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="t('common.actions')"
            />
          </UDropdownMenu>
        </li>
      </ul>
    </div>

    <UModal
      :open="modal !== null"
      :title="modal?.place ? t('places.editPlace') : t('places.newPlace')"
      @update:open="(open: boolean) => !open && (modal = null)"
    >
      <template #body>
        <PlaceForm
          :place="modal?.place"
          @saved="onSaved"
          @cancel="modal = null"
        />
      </template>
    </UModal>
  </AppPage>
</template>
