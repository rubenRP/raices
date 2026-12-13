<script setup lang="ts">
import type { Person, PersonSummary } from '#shared/types/api'
import { fuzzyDateSortKey } from '#shared/utils/dates'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { compareByName, foldText, matchesQuery } from '#shared/utils/names'

const route = useRoute()
const router = useRouter()
const { persons, pending } = usePersons()

const query = ref(String(route.query.q ?? ''))
const surname = ref<string | undefined>(route.query.apellido ? String(route.query.apellido) : undefined)
const sort = ref<'name' | 'birth'>(route.query.orden === 'nacimiento' ? 'birth' : 'name')
const creating = ref(false)
const PAGE = 200
const limit = ref(PAGE)

// Keep filters in the URL so going back to the list restores them.
watch([query, surname, sort], () => {
  limit.value = PAGE
  void router.replace({
    query: {
      ...(query.value ? { q: query.value } : {}),
      ...(surname.value ? { apellido: surname.value } : {}),
      ...(sort.value === 'birth' ? { orden: 'nacimiento' } : {})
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
    (!query.value || matchesQuery(p, query.value))
    && (!folded || foldText(p.surname1) === folded || foldText(p.surname2) === folded)
  )
  return sort.value === 'birth'
    ? [...list].sort((a, b) => birthKey(a) - birthKey(b) || compareByName(a, b))
    : list
})
const visible = computed(() => filtered.value.slice(0, limit.value))

function vitals(p: PersonSummary): string {
  const birth = vitalLine(p.birth)
  const death = vitalLine(p.death)
  return [birth && `${p.birth?.type === 'baptism' ? 'Baut.' : 'N.'} ${birth}`, death && `${p.death?.type === 'burial' ? 'Ent.' : 'D.'} ${death}`]
    .filter(Boolean)
    .join(' · ')
}

async function created(person: Person) {
  creating.value = false
  await invalidateTree()
  await navigateTo(`/personas/${person.id}`)
}
</script>

<template>
  <AppPage
    id="persons"
    title="Personas"
  >
    <template #actions>
      <UButton
        icon="i-lucide-user-plus"
        label="Nueva persona"
        @click="creating = true"
      />
    </template>

    <div class="mx-auto w-full max-w-4xl space-y-4">
      <div class="flex flex-col sm:flex-row gap-2">
        <UInput
          v-model="query"
          icon="i-lucide-search"
          placeholder="Busca por nombre, apellidos o apodo…"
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
              aria-label="Borrar búsqueda"
              @click="query = ''"
            />
          </template>
        </UInput>
        <USelectMenu
          v-model="surname"
          :items="surnameItems"
          value-key="value"
          clear
          placeholder="Apellido"
          :search-input="{ placeholder: 'Busca un apellido…' }"
          class="sm:w-52"
        >
          <template #item-trailing="{ item }">
            <span class="text-xs text-dimmed tabular-nums">{{ item.suffix }}</span>
          </template>
        </USelectMenu>
        <USelect
          v-model="sort"
          :items="[{ value: 'name', label: 'Por apellidos' }, { value: 'birth', label: 'Por nacimiento' }]"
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

      <UEmpty
        v-else-if="!persons.length"
        icon="i-lucide-users"
        title="Aún no hay nadie en el árbol"
        description="Empieza por ti o por la persona más antigua que conozcas, y ve añadiendo a sus padres."
        :actions="[{ label: 'Añadir la primera persona', icon: 'i-lucide-user-plus', onClick: () => { creating = true } }]"
      />

      <template v-else>
        <p class="text-xs text-muted tabular-nums">
          {{ filtered.length === persons.length ? `${persons.length} personas` : `${filtered.length} de ${persons.length} personas` }}
        </p>
        <UEmpty
          v-if="!filtered.length"
          icon="i-lucide-search-x"
          title="Nadie coincide con la búsqueda"
          description="Prueba con otra grafía: en los documentos antiguos los apellidos cambian mucho."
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
              :to="`/personas/${p.id}`"
              class="flex items-center gap-3 px-4 py-3 hover:bg-elevated transition-colors"
            >
              <PersonChip
                :person="p"
                :link="false"
                :detail="lifeSpan(p) || (p.living ? 'Vive' : '')"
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
            :label="`Mostrar más (${filtered.length - visible.length})`"
            @click="limit += PAGE"
          />
        </div>
      </template>
    </div>

    <UModal
      v-model:open="creating"
      title="Nueva persona"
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
