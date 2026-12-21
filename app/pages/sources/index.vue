<script setup lang="ts">
import { SOURCE_KINDS, type SourceKind } from '#shared/constants/domain'
import type { Repository } from '#shared/types/api'
import { enumItems, enumLabel } from '#shared/utils/labels'
import { foldText } from '#shared/utils/names'

const route = useRoute()
const router = useRouter()
const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { t } = useI18n()

const { sources, pending: sourcesPending } = useSources()
const { repositories, pending: repositoriesPending } = useRepositories()

/** The active tab lives in the query string so links like /sources?tab=repositories work. */
const tab = computed({
  get: () => (route.query.tab === 'repositories' ? 'repositories' : 'sources'),
  set: (value: string) => { void router.replace({ query: { ...route.query, tab: value === 'repositories' ? 'repositories' : undefined } }) }
})
const tabs = computed(() => [
  { value: 'sources', label: t('nav.sources'), icon: 'i-lucide-book-open', badge: sources.value.length || undefined },
  { value: 'repositories', label: t('sources.list.repositories'), icon: 'i-lucide-landmark', badge: repositories.value.length || undefined }
])

/* --------------------------------- sources -------------------------------- */

const search = ref('')
const kindFilter = ref<SourceKind | 'all'>('all')
const kindItems = [
  { value: 'all', label: t('sources.list.allKinds') },
  ...enumItems('sourceKind', SOURCE_KINDS)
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
    title: t('sources.list.deleteRepositoryTitle', { name: repository.name }),
    description: count
      ? t('sources.list.deleteRepositoryWithSources', count)
      : t('common.cannotUndo')
  })
  if (!ok) return
  try {
    await api(`/api/repositories/${repository.id}`, { method: 'DELETE' })
    await refreshNuxtData(['repositories', 'sources'])
    notify.success(t('sources.list.repositoryDeleted'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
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
    :title="t('nav.sources')"
  >
    <template #actions>
      <UButton
        v-if="tab === 'sources'"
        icon="i-lucide-plus"
        :label="t('sources.list.newSource')"
        @click="creatingSource = true"
      />
      <UButton
        v-else
        icon="i-lucide-plus"
        :label="t('sources.list.newRepository')"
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
      <template v-if="tab === 'sources'">
        <div class="flex flex-col sm:flex-row gap-2">
          <UInput
            v-model="search"
            icon="i-lucide-search"
            :placeholder="t('sources.list.searchPlaceholder')"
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
          :title="t('sources.list.emptyTitle')"
          :description="t('sources.list.emptyDescription')"
        >
          <template #actions>
            <UButton
              icon="i-lucide-plus"
              :label="t('sources.list.addFirstSource')"
              @click="creatingSource = true"
            />
          </template>
        </UEmpty>

        <p
          v-else-if="!filteredSources.length"
          class="text-sm text-muted py-6 text-center"
        >
          {{ t('sources.list.noMatches') }}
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
              :to="`/sources/${source.id}`"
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
                    :label="enumLabel('sourceKind', source.kind)"
                    color="neutral"
                    variant="subtle"
                    size="sm"
                  />
                </div>
                <p class="text-sm text-muted truncate">
                  {{ [source.repositoryName, source.callNumber && t('sources.list.callNumberShort', { callNumber: source.callNumber }), source.coverage].filter(Boolean).join(' · ') || t('sources.list.noRepository') }}
                </p>
              </div>
              <span
                class="text-xs text-muted tabular-nums shrink-0 mt-1"
                :title="t('sources.list.citationCount', source.citationCount)"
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
          :title="t('sources.list.repositoriesEmptyTitle')"
          :description="t('sources.list.repositoriesEmptyDescription')"
        >
          <template #actions>
            <UButton
              icon="i-lucide-plus"
              :label="t('sources.list.addRepository')"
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
                    {{ t('sources.list.sourceCount', sourcesIn(repository.id)) }}
                  </p>
                </div>
                <UDropdownMenu
                  :items="[[
                    { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => (repositoryModal = { repository }) },
                    { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => removeRepository(repository) }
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
      :title="t('sources.list.newSource')"
    >
      <template #body>
        <SourceForm
          @saved="(source) => { creatingSource = false; navigateTo(`/sources/${source.id}`) }"
          @cancel="creatingSource = false"
        />
      </template>
    </UModal>

    <UModal
      :open="repositoryModal !== null"
      :title="repositoryModal?.repository ? t('sources.list.editRepository') : t('sources.list.newRepository')"
      @update:open="(open: boolean) => !open && (repositoryModal = null)"
    >
      <template #body>
        <SourceRepositoryForm
          :repository="repositoryModal?.repository"
          @saved="() => { notify.success(t('sources.list.repositorySaved')); repositoryModal = null }"
          @cancel="repositoryModal = null"
        />
      </template>
    </UModal>
  </AppPage>
</template>
