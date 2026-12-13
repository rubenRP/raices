<script setup lang="ts">
import type { Stats } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'

const { data: stats, pending } = useApiData<Stats | null>('stats', '/api/stats', () => null)
const { settings } = useAppSettings()
const { byId } = usePersons()

const home = computed(() => (settings.value.homePersonId ? byId.value.get(settings.value.homePersonId) ?? null : null))
const isEmpty = computed(() => stats.value !== null && stats.value.persons === 0)

const tiles = computed(() => stats.value
  ? [
      { label: 'Personas', value: stats.value.persons, icon: 'i-lucide-users', to: '/personas' },
      { label: 'Hechos', value: stats.value.events, icon: 'i-lucide-calendar-days', to: '/cronologia' },
      { label: 'Fuentes', value: stats.value.sources, icon: 'i-lucide-library', to: '/fuentes' },
      { label: 'Documentos y fotos', value: stats.value.media, icon: 'i-lucide-images', to: '/archivos' },
      { label: 'Tareas abiertas', value: stats.value.openTasks, icon: 'i-lucide-list-checks', to: '/tareas' }
    ]
  : [])

const maxSurname = computed(() => Math.max(1, ...(stats.value?.surnames.map(s => s.count) ?? [1])))
</script>

<template>
  <AppPage
    id="home"
    title="Inicio"
  >
    <div class="mx-auto w-full max-w-5xl space-y-8">
      <section class="pt-2">
        <h1 class="text-3xl sm:text-4xl font-semibold text-highlighted">
          Raíces
        </h1>
        <p
          v-if="stats?.earliestYear"
          class="mt-2 text-muted text-lg"
        >
          Tu árbol llega hasta <span class="font-semibold text-highlighted tabular-nums">{{ stats.earliestYear }}</span>.
        </p>
        <p
          v-else
          class="mt-2 text-muted text-lg"
        >
          Tu árbol genealógico, tus documentos y tu investigación, en un solo sitio.
        </p>
      </section>

      <div
        v-if="pending && !stats"
        class="grid grid-cols-2 sm:grid-cols-5 gap-3"
      >
        <USkeleton
          v-for="i in 5"
          :key="i"
          class="h-24"
        />
      </div>

      <UCard
        v-else-if="isEmpty"
        :ui="{ body: 'sm:p-8' }"
      >
        <h2 class="text-xl font-semibold text-highlighted">
          Empieza por ti
        </h2>
        <ol class="mt-4 space-y-3 text-toned list-decimal list-inside">
          <li>Añádete como primera persona del árbol.</li>
          <li>En tu ficha, pulsa «Definir como persona raíz»: los árboles empezarán desde ti.</li>
          <li>Añade a tus padres y abuelos con lo que sepas. Las fechas pueden ser aproximadas («hacia 1920»).</li>
          <li>Apunta en Tareas qué certificados quieres pedir al Registro Civil y qué libros consultar en el Archivo Diocesano de Astorga.</li>
        </ol>
        <UButton
          to="/personas"
          icon="i-lucide-user-plus"
          label="Añadir la primera persona"
          class="mt-6"
        />
      </UCard>

      <template v-else-if="stats">
        <section class="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <NuxtLink
            v-for="tile in tiles"
            :key="tile.label"
            :to="tile.to"
            class="rounded-lg border border-default bg-elevated p-4 transition hover:border-accented hover:shadow-sm"
          >
            <UIcon
              :name="tile.icon"
              class="size-5 text-primary"
            />
            <p class="mt-3 text-2xl font-semibold text-highlighted tabular-nums">
              {{ tile.value.toLocaleString('es-ES') }}
            </p>
            <p class="text-sm text-muted">
              {{ tile.label }}
            </p>
          </NuxtLink>
        </section>

        <div class="grid lg:grid-cols-3 gap-6">
          <UCard
            class="lg:col-span-2"
            :ui="{ body: 'space-y-4' }"
          >
            <template #header>
              <h2 class="text-lg font-semibold text-highlighted">
                Persona raíz
              </h2>
            </template>
            <div
              v-if="home"
              class="flex flex-wrap items-center justify-between gap-4"
            >
              <PersonChip
                :person="home"
                size="lg"
              />
              <div class="flex flex-wrap gap-2">
                <UButton
                  :to="`/arbol?persona=${home.id}`"
                  icon="i-lucide-network"
                  label="Árbol"
                  color="neutral"
                  variant="outline"
                />
                <UButton
                  :to="`/arbol/abanico?persona=${home.id}`"
                  icon="i-lucide-chart-pie"
                  label="Abanico"
                  color="neutral"
                  variant="outline"
                />
                <UButton
                  :to="`/cronologia?persona=${home.id}`"
                  icon="i-lucide-map"
                  label="Mapa"
                  color="neutral"
                  variant="outline"
                />
              </div>
            </div>
            <p
              v-else
              class="text-muted"
            >
              Aún no has elegido persona raíz. Abre tu ficha y pulsa «Definir como persona raíz».
            </p>
          </UCard>

          <UCard>
            <template #header>
              <h2 class="text-lg font-semibold text-highlighted">
                Apellidos
              </h2>
            </template>
            <ul
              v-if="stats.surnames.length"
              class="space-y-2"
            >
              <li
                v-for="s in stats.surnames"
                :key="s.surname"
              >
                <NuxtLink
                  :to="{ path: '/personas', query: { apellido: s.surname } }"
                  class="group block"
                >
                  <div class="flex justify-between text-sm">
                    <span class="text-default group-hover:text-primary">{{ s.surname }}</span>
                    <span class="text-muted tabular-nums">{{ s.count }}</span>
                  </div>
                  <div class="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      class="h-full rounded-full bg-primary/70"
                      :style="{ width: `${(s.count / maxSurname) * 100}%` }"
                    />
                  </div>
                </NuxtLink>
              </li>
            </ul>
            <p
              v-else
              class="text-sm text-muted"
            >
              Sin apellidos todavía.
            </p>
          </UCard>
        </div>

        <UCard>
          <template #header>
            <h2 class="text-lg font-semibold text-highlighted">
              Modificadas recientemente
            </h2>
          </template>
          <ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <li
              v-for="p in stats.recentPersons"
              :key="p.id"
            >
              <PersonChip
                :person="p"
                :detail="lifeSpan(p) || p.occupation || undefined"
              />
            </li>
          </ul>
          <p
            v-if="!stats.recentPersons.length"
            class="text-sm text-muted"
          >
            Nada todavía.
          </p>
        </UCard>
      </template>
    </div>
  </AppPage>
</template>
