<script setup lang="ts">
import { SOURCE_KINDS, SOURCE_KIND_LABELS, type SourceKind } from '#shared/constants/domain'
import type { Repository } from '#shared/types/api'
import { foldText } from '#shared/utils/names'

const route = useRoute()
const router = useRouter()
const api = useApi()
const notify = useNotify()
const confirm = useConfirm()

const { sources, pending: sourcesPending } = useSources()
const { repositories, pending: repositoriesPending } = useRepositories()

/** The active tab lives in the query string so links like /fuentes?tab=archivos work. */
const tab = computed({
  get: () => (route.query.tab === 'archivos' ? 'archivos' : 'fuentes'),
  set: (value: string) => { void router.replace({ query: { ...route.query, tab: value === 'archivos' ? 'archivos' : undefined } }) }
})
const tabs = computed(() => [
  { value: 'fuentes', label: 'Fuentes', icon: 'i-lucide-book-open', badge: sources.value.length || undefined },
  { value: 'archivos', label: 'Archivos', icon: 'i-lucide-landmark', badge: repositories.value.length || undefined }
])

/* --------------------------------- sources -------------------------------- */

const search = ref('')
const kindFilter = ref<SourceKind | 'all'>('all')
const kindItems = [
  { value: 'all', label: 'Todos los tipos' },
  ...SOURCE_KINDS.map(k => ({ value: k, label: SOURCE_KIND_LABELS[k] }))
]

const filteredSources = computed(() => {
  const q = foldText(search.value)
  return sources.value.filter(s =>
    (kindFilter.value === 'all' || s.kind === kindFilter.value)
    && (!q || foldText([s.title, s.repositoryName, s.callNumber, s.author, s.coverage].filter(Boolean).join(' ')).includes(q))
  )
})

const creatingSource = ref(false)

/* ------------------------------ repositories ------------------------------ */

const repositoryModal = ref<{ repository: Repository | null } | null>(null)

function sourcesIn(repositoryId: string) {
  return sources.value.filter(s => s.repositoryId === repositoryId).length
}

async function removeRepository(repository: Repository) {
  const count = sourcesIn(repository.id)
  const ok = await confirm({
    title: `¿Eliminar «${repository.name}»?`,
    description: count
      ? `Tiene ${count} ${count === 1 ? 'fuente' : 'fuentes'}. Las fuentes se conservan, pero quedarán sin archivo.`
      : 'Esta acción no se puede deshacer.'
  })
  if (!ok) return
  try {
    await api(`/api/repositories/${repository.id}`, { method: 'DELETE' })
    await refreshNuxtData(['repositories', 'sources'])
    notify.success('Archivo eliminado')
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
  }
}

function webLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
</script>

<template>
  <AppPage
    id="sources"
    title="Fuentes"
  >
    <template #actions>
      <UButton
        v-if="tab === 'fuentes'"
        icon="i-lucide-plus"
        label="Nueva fuente"
        @click="creatingSource = true"
      />
      <UButton
        v-else
        icon="i-lucide-plus"
        label="Nuevo archivo"
        @click="repositoryModal = { repository: null }"
      />
    </template>

    <div class="space-y-5">
      <UTabs
        v-model="tab"
        :items="tabs"
        :content="false"
        variant="link"
        class="w-full"
      />

      <!-- Sources -->
      <template v-if="tab === 'fuentes'">
        <div class="flex flex-col sm:flex-row gap-2">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            placeholder="Busca por título, archivo, signatura…"
            class="flex-1"
          />
          <USelect
            v-model="kindFilter"
            :items="kindItems"
            class="sm:w-56"
          />
        </div>

        <div
          v-if="sourcesPending && !sources.length"
          class="space-y-2"
        >
          <USkeleton
            v-for="i in 4"
            :key="i"
            class="h-16 w-full"
          />
        </div>

        <UEmpty
          v-else-if="!sources.length"
          icon="i-lucide-book-open"
          title="Aún no hay fuentes"
          description="Una fuente es cada documento de donde sacas datos: un libro parroquial, una inscripción del Registro Civil, el Catastro de Ensenada…"
        >
          <template #actions>
            <UButton
              icon="i-lucide-plus"
              label="Añadir la primera fuente"
              @click="creatingSource = true"
            />
          </template>
        </UEmpty>

        <p
          v-else-if="!filteredSources.length"
          class="text-sm text-muted py-6 text-center"
        >
          Ninguna fuente coincide con la búsqueda.
        </p>

        <ul
          v-else
          class="divide-y divide-default rounded-lg border border-default bg-elevated/40"
        >
          <li
            v-for="source in filteredSources"
            :key="source.id"
          >
            <NuxtLink
              :to="`/fuentes/${source.id}`"
              class="flex items-start gap-3 px-4 py-3 hover:bg-elevated transition-colors"
            >
              <UIcon
                name="i-lucide-book-open"
                class="size-5 mt-0.5 text-primary shrink-0"
              />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-medium text-highlighted">{{ source.title }}</span>
                  <UBadge
                    :label="SOURCE_KIND_LABELS[source.kind]"
                    color="neutral"
                    variant="subtle"
                    size="sm"
                  />
                </div>
                <p class="text-sm text-muted truncate">
                  {{ [source.repositoryName, source.callNumber && `Sig. ${source.callNumber}`, source.coverage].filter(Boolean).join(' · ') || 'Sin archivo' }}
                </p>
              </div>
              <span
                class="text-xs text-muted tabular-nums shrink-0 mt-1"
                :title="`${source.citationCount} citas`"
              >
                <UIcon
                  name="i-lucide-quote"
                  class="size-3.5 align-[-2px]"
                />
                {{ source.citationCount }}
              </span>
            </NuxtLink>
          </li>
        </ul>
      </template>

      <!-- Repositories -->
      <template v-else>
        <div
          v-if="repositoriesPending && !repositories.length"
          class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          <USkeleton
            v-for="i in 3"
            :key="i"
            class="h-40"
          />
        </div>

        <UEmpty
          v-else-if="!repositories.length"
          icon="i-lucide-landmark"
          title="Aún no hay archivos"
          description="Apunta aquí los archivos y registros donde se guardan los originales, con su dirección, teléfono y horario: el Archivo Histórico Diocesano de Astorga, el Registro Civil de Torre del Bierzo…"
        >
          <template #actions>
            <UButton
              icon="i-lucide-plus"
              label="Añadir un archivo"
              @click="repositoryModal = { repository: null }"
            />
          </template>
        </UEmpty>

        <div
          v-else
          class="grid sm:grid-cols-2 xl:grid-cols-3 gap-4"
        >
          <UCard
            v-for="repository in repositories"
            :key="repository.id"
            :ui="{ body: 'space-y-2 text-sm' }"
          >
            <template #header>
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <h3 class="font-semibold text-highlighted leading-snug">
                    {{ repository.name }}
                  </h3>
                  <p class="text-xs text-muted">
                    {{ sourcesIn(repository.id) }} {{ sourcesIn(repository.id) === 1 ? 'fuente' : 'fuentes' }}
                  </p>
                </div>
                <UDropdownMenu
                  :items="[[
                    { label: 'Editar', icon: 'i-lucide-pencil', onSelect: () => (repositoryModal = { repository }) },
                    { label: 'Eliminar', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => removeRepository(repository) }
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
              </div>
            </template>
            <p
              v-if="repository.address"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-map-pin"
                class="size-4 text-muted shrink-0 mt-0.5"
              />
              {{ repository.address }}
            </p>
            <p
              v-if="repository.phone"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-phone"
                class="size-4 text-muted shrink-0 mt-0.5"
              />
              <a
                :href="`tel:${repository.phone.replace(/\s+/g, '')}`"
                class="hover:text-primary"
              >{{ repository.phone }}</a>
            </p>
            <p
              v-if="repository.email"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-mail"
                class="size-4 text-muted shrink-0 mt-0.5"
              />
              <a
                :href="`mailto:${repository.email}`"
                class="hover:text-primary truncate"
              >{{ repository.email }}</a>
            </p>
            <p
              v-if="repository.url"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-globe"
                class="size-4 text-muted shrink-0 mt-0.5"
              />
              <a
                :href="repository.url"
                target="_blank"
                rel="noopener"
                class="hover:text-primary truncate"
              >{{ webLabel(repository.url) }}</a>
            </p>
            <p
              v-if="repository.notes"
              class="text-muted whitespace-pre-line pt-1"
            >
              {{ repository.notes }}
            </p>
          </UCard>
        </div>
      </template>
    </div>

    <UModal
      v-model:open="creatingSource"
      title="Nueva fuente"
    >
      <template #body>
        <SourceForm
          @saved="(source) => { creatingSource = false; navigateTo(`/fuentes/${source.id}`) }"
          @cancel="creatingSource = false"
        />
      </template>
    </UModal>

    <UModal
      :open="repositoryModal !== null"
      :title="repositoryModal?.repository ? 'Editar archivo' : 'Nuevo archivo'"
      @update:open="(open: boolean) => !open && (repositoryModal = null)"
    >
      <template #body>
        <SourceRepositoryForm
          :repository="repositoryModal?.repository"
          @saved="() => { notify.success('Archivo guardado'); repositoryModal = null }"
          @cancel="repositoryModal = null"
        />
      </template>
    </UModal>
  </AppPage>
</template>
