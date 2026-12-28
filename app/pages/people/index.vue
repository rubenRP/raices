<script setup lang="ts">
import type { Person, PersonListItem, PersonSummary } from '#shared/types/api'
import { fuzzyDateSortKey } from '#shared/utils/dates'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { compareByName, foldText } from '#shared/utils/names'
import { matchedOtherName, matchesPerson } from '#shared/utils/search'

const route = useRoute()
const router = useRouter()
const { persons, pending } = usePersons()
const { t } = useI18n()

const query = ref(String(route.query.q ?? ''))
const surname = ref<string | undefined>(route.query.surname ? String(route.query.surname) : undefined)
const sort = ref<'name' | 'birth'>(route.query.sort === 'birth' ? 'birth' : 'name')
const creating = ref(false)
const PAGE = 200
const limit = ref(PAGE)

// Keep filters in the URL so going back to the list restores them.
watch([query, surname, sort], () => {
  limit.value = PAGE
  void router.replace({
    query: {
      ...(query.value ? { q: query.value } : {}),
      ...(surname.value ? { surname: surname.value } : {}),
      ...(sort.value === 'birth' ? { sort: 'birth' } : {})
    }
  })
})

const surnameItems = computed(() => {
  const counts = new Map<string, number>()
  for (const p of persons.value) {
    for (const s of new Set([p.surname1, p.surname2].map(x => x.trim()).filter(Boolean))) {
      counts.set(s, (counts.get(s) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .map(([value, count]) => ({ value, label: value, suffix: String(count) }))
})

const topSurnames = computed(() => surnameItems.value.slice(0, 8))

function birthKey(p: PersonSummary): number {
  return fuzzyDateSortKey(p.birth?.date) ?? Number.MAX_SAFE_INTEGER
}

const filtered = computed(() => {
  const folded = surname.value ? foldText(surname.value) : null
  const list = persons.value.filter(p =>
    matchesPerson(p, query.value)
    && (!folded || foldText(p.surname1) === folded || foldText(p.surname2) === folded)
  )
  return sort.value === 'birth'
    ? [...list].sort((a, b) => birthKey(a) - birthKey(b) || compareByName(a, b))
    : list
})
const visible = computed(() => filtered.value.slice(0, limit.value))

/** Under the name: life span, and the other name that made the person match. */
function detail(p: PersonListItem): string {
  const otherName = matchedOtherName(p, query.value)
  return [lifeSpan(p) || (p.living && t('people.living')), otherName && t('people.alsoNamed', { name: otherName })].filter(Boolean).join(' · ')
}

function vitals(p: PersonSummary): string {
  const birth = vitalLine(p.birth)
  const death = vitalLine(p.death)
  return [
    birth && t(p.birth?.type === 'baptism' ? 'people.list.baptized' : 'people.list.born', { vital: birth }),
    death && t(p.death?.type === 'burial' ? 'people.list.buried' : 'people.list.died', { vital: death })
  ]
    .filter(Boolean)
    .join(' · ')
}

async function created(person: Person) {
  creating.value = false
  await invalidateTree()
  await navigateTo(`/people/${person.id}`)
}
</script>

<template>
  <AppPage
    id="persons"
    :title="t('nav.people')"
  >
    <template #actions>
      <UButton
        icon="i-lucide-user-plus"
        :label="t('people.list.newPerson')"
        @click="creating = true"
      />
    </template>

    <div class="mx-auto w-full max-w-4xl space-y-4">
      <div class="flex flex-col sm:flex-row gap-2">
        <UInput
          v-model="query"
          icon="i-lucide-search"
          :placeholder="t('people.list.searchPlaceholder')"
          class="flex-1"
          :ui="{ trailing: 'pe-1' }"
        >
          <template
            v-if="query"
            #trailing
          >
            <UButton
              color="neutral"
              variant="link"
              size="sm"
              icon="i-lucide-x"
              :aria-label="t('people.list.clearSearch')"
              @click="query = ''"
            />
          </template>
        </UInput>
        <USelectMenu
          v-model="surname"
          :items="surnameItems"
          value-key="value"
          clear
          :placeholder="t('people.list.surnameFilter')"
          :search-input="{ placeholder: t('people.list.surnameSearch') }"
          class="sm:w-52"
        >
          <template #item-trailing="{ item }">
            <span class="text-xs text-dimmed tabular-nums">{{ item.suffix }}</span>
          </template>
        </USelectMenu>
        <USelect
          v-model="sort"
          :items="[{ value: 'name', label: t('people.list.sortBySurname') }, { value: 'birth', label: t('people.list.sortByBirth') }]"
          class="sm:w-44"
        />
      </div>

      <div
        v-if="topSurnames.length > 1 && !surname"
        class="flex flex-wrap gap-1.5"
      >
        <UButton
          v-for="s in topSurnames"
          :key="s.value"
          size="xs"
          color="neutral"
          variant="soft"
          :label="`${s.label} · ${s.suffix}`"
          @click="surname = s.value"
        />
      </div>

      <div
        v-if="pending && !persons.length"
        class="space-y-3"
      >
        <USkeleton
          v-for="i in 6"
          :key="i"
          class="h-14 w-full"
        />
      </div>

      <AppEmpty
        v-else-if="!persons.length"
        :title="t('people.list.emptyTitle')"
        :description="t('people.list.emptyDescription')"
        :actions="[{ label: t('people.list.addFirst'), icon: 'i-lucide-user-plus', onClick: () => { creating = true } }]"
      />

      <template v-else>
        <p class="text-xs text-muted tabular-nums">
          {{ filtered.length === persons.length ? t('people.list.count', persons.length) : t('people.list.filteredCount', { shown: filtered.length, total: persons.length }) }}
        </p>
        <UEmpty
          v-if="!filtered.length"
          icon="i-lucide-search-x"
          :title="t('people.list.noMatchTitle')"
          :description="t('people.list.noMatchDescription')"
        />
        <ul
          v-else
          class="divide-y divide-default rounded-lg border border-default bg-elevated/60"
        >
          <li
            v-for="p in visible"
            :key="p.id"
          >
            <NuxtLink
              :to="`/people/${p.id}`"
              class="flex items-center gap-3 px-4 py-3 hover:bg-elevated transition-colors"
            >
              <PersonChip
                :person="p"
                :link="false"
                :detail="detail(p)"
                class="flex-1"
              />
              <div class="hidden md:block min-w-0 max-w-[45%] text-right">
                <p
                  v-if="vitals(p)"
                  class="truncate text-xs text-muted"
                >
                  {{ vitals(p) }}
                </p>
                <p
                  v-if="p.occupation"
                  class="truncate text-xs text-toned"
                >
                  <UIcon
                    name="i-lucide-hammer"
                    class="size-3 align-[-1px]"
                  /> {{ p.occupation }}
                </p>
              </div>
              <UIcon
                name="i-lucide-chevron-right"
                class="size-4 text-dimmed shrink-0"
              />
            </NuxtLink>
          </li>
        </ul>
        <div
          v-if="filtered.length > visible.length"
          class="flex justify-center"
        >
          <UButton
            color="neutral"
            variant="outline"
            :label="t('people.list.showMore', { n: filtered.length - visible.length })"
            @click="limit += PAGE"
          />
        </div>
      </template>
    </div>

    <UModal
      v-model:open="creating"
      :title="t('people.list.newPerson')"
    >
      <template #body>
        <PersonForm
          @saved="created"
          @cancel="creating = false"
        />
      </template>
    </UModal>
  </AppPage>
</template>
