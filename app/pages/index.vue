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
    <div class="mx-auto w-full max-w-5xl space-y-10 pb-8">
      <section class="pt-2 border-b-[3px] border-double border-accented pb-6">
        <span class="label-caps text-primary!">Archivo familiar</span>
        <h1 class="mt-1 text-5xl sm:text-6xl italic font-medium tracking-tight text-highlighted">
          Raíces
        </h1>
        <p
          v-if="stats?.earliestYear"
          class="mt-3 text-muted text-lg"
        >
          Tu árbol llega hasta <span class="font-mono text-highlighted">{{ stats.earliestYear }}</span>.
        </p>
        <p
          v-else
          class="mt-3 text-muted text-lg"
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
        <h2 class="text-2xl font-medium text-highlighted">
          Empieza por ti
        </h2>
        <ol class="mt-4 space-y-3 text-toned list-decimal list-inside marker:font-mono marker:text-primary">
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
        <section class="grid grid-cols-2 sm:grid-cols-5 border-y border-default divide-default sm:divide-x">
          <NuxtLink
            v-for="tile in tiles"
            :key="tile.label"
            :to="tile.to"
            class="group px-4 py-4 sm:first:pl-0"
          >
            <p class="font-display text-4xl font-medium text-highlighted tabular-nums group-hover:text-primary">
              {{ tile.value.toLocaleString('es-ES') }}
            </p>
            <p class="label-caps mt-1">
              {{ tile.label }}
            </p>
          </NuxtLink>
        </section>

        <div class="grid lg:grid-cols-3 gap-x-12 gap-y-10">
          <PersonSection
            title="Persona raíz"
            class="lg:col-span-2"
          >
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
          </PersonSection>

          <PersonSection title="Apellidos">
            <ul
              v-if="stats.surnames.length"
              class="space-y-2.5"
            >
              <li
                v-for="s in stats.surnames"
                :key="s.surname"
              >
                <NuxtLink
                  :to="{ path: '/personas', query: { apellido: s.surname } }"
                  class="group block"
                >
                  <div class="flex justify-between">
                    <span class="font-display text-[1.05rem] text-default group-hover:text-primary">{{ s.surname }}</span>
                    <span class="font-mono text-sm text-muted">{{ s.count }}</span>
                  </div>
                  <div class="mt-1 h-px bg-accented">
                    <div
                      class="h-0.5 -mt-px bg-primary"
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
          </PersonSection>
        </div>

        <PersonSection title="Modificadas recientemente">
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
        </PersonSection>
      </template>
    </div>
  </AppPage>
</template>
