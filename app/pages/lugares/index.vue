<script setup lang="ts">
import type { Place, PlaceWithCounts } from '#shared/types/api'
import { foldText } from '#shared/utils/names'

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { places, pending, refresh } = usePlaces()

const search = ref('')
const filtered = computed(() => {
  const q = foldText(search.value)
  return places.value.filter(p => !q || foldText([placeLabel(p), p.parish, p.country].filter(Boolean).join(' ')).includes(q))
})
const missingCoordinates = computed(() => places.value.filter(p => p.latitude === null || p.longitude === null).length)

const modal = ref<{ place: Place | null } | null>(null)

async function remove(place: PlaceWithCounts) {
  const ok = await confirm({
    title: `¿Eliminar «${place.name}»?`,
    description: place.eventCount
      ? `Tiene ${place.eventCount} ${place.eventCount === 1 ? 'evento' : 'eventos'}. Los eventos se conservan, pero quedarán sin lugar.`
      : 'Esta acción no se puede deshacer.'
  })
  if (!ok) return
  try {
    await api<{ ok: boolean }>(`/api/places/${place.id}`, { method: 'DELETE' })
    await Promise.all([refresh(), invalidateTree()])
    notify.success('Lugar eliminado')
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
  }
}

async function onSaved() {
  modal.value = null
  await invalidateTree()
  notify.success('Lugar guardado')
}
</script>

<template>
  <AppPage
    id="places"
    title="Lugares"
  >
    <template #actions>
      <UButton
        icon="i-lucide-plus"
        label="Nuevo lugar"
        @click="modal = { place: null }"
      />
    </template>

    <div class="space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          placeholder="Busca por lugar, municipio o provincia…"
          class="flex-1 sm:max-w-md"
        />
        <UButton
          to="/cronologia"
          icon="i-lucide-map"
          label="Ver en el mapa"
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
        {{ missingCoordinates === 1 ? 'Un lugar no tiene coordenadas' : `${missingCoordinates} lugares no tienen coordenadas` }} y no saldrá en el mapa. Edítalo y pulsa «Buscar».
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
        title="Aún no hay lugares"
        description="Los lugares se crean al registrar nacimientos, bodas o defunciones, o aquí directamente: San Andrés de las Puentes, Torre del Bierzo, Astorga…"
      >
        <template #actions>
          <UButton
            icon="i-lucide-plus"
            label="Añadir un lugar"
            @click="modal = { place: null }"
          />
        </template>
      </UEmpty>

      <p
        v-else-if="!filtered.length"
        class="text-sm text-muted py-6 text-center"
      >
        Ningún lugar coincide con la búsqueda.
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
            :title="place.latitude !== null ? 'Con coordenadas' : 'Sin coordenadas'"
          />
          <NuxtLink
            :to="`/lugares/${place.id}`"
            class="min-w-0 flex-1"
          >
            <span class="block font-medium text-highlighted truncate hover:text-primary">{{ place.name }}</span>
            <span class="block text-sm text-muted truncate">
              {{ [place.parish && place.parish !== place.name ? `Parroquia de ${place.parish}` : null, place.municipality, place.province, place.country !== 'España' ? place.country : null].filter(Boolean).join(' · ') || '—' }}
            </span>
          </NuxtLink>
          <span class="text-xs text-muted tabular-nums shrink-0">
            {{ place.eventCount }} {{ place.eventCount === 1 ? 'evento' : 'eventos' }}
          </span>
          <UDropdownMenu
            :items="[[
              { label: 'Editar', icon: 'i-lucide-pencil', onSelect: () => (modal = { place }) },
              { label: 'Eliminar', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => remove(place) }
            ]]"
          >
            <UButton
              icon="i-lucide-ellipsis-vertical"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Acciones"
            />
          </UDropdownMenu>
        </li>
      </ul>
    </div>

    <UModal
      :open="modal !== null"
      :title="modal?.place ? 'Editar lugar' : 'Nuevo lugar'"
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
