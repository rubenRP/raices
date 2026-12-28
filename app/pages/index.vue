<script setup lang="ts">
import type { Stats } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'

const { t, locale } = useI18n()
const { data: stats, pending } = useApiData<Stats | null>('stats', '/api/stats', () => null)
const { settings } = useAppSettings()
const { byId } = usePersons()

const home = computed(() => (settings.value.homePersonId ? byId.value.get(settings.value.homePersonId) ?? null : null))
const isEmpty = computed(() => stats.value !== null && stats.value.persons === 0)

const tiles = computed(() => stats.value
  ? [
      { label: t('nav.people'), value: stats.value.persons, icon: 'i-lucide-users', to: '/people' },
      { label: t('home.events'), value: stats.value.events, icon: 'i-lucide-calendar-days', to: '/timeline' },
      { label: t('nav.sources'), value: stats.value.sources, icon: 'i-lucide-library', to: '/sources' },
      { label: t('nav.media'), value: stats.value.media, icon: 'i-lucide-images', to: '/media' },
      { label: t('home.openTasks'), value: stats.value.openTasks, icon: 'i-lucide-list-checks', to: '/tasks' }
    ]
  : [])

const homeLinks = computed(() => home.value
  ? [
      { label: t('nav.tree'), icon: 'i-lucide-network', to: `/tree?person=${home.value.id}` },
      { label: t('home.fanChart'), icon: 'i-lucide-chart-pie', to: `/tree/fan?person=${home.value.id}` },
      { label: t('home.map'), icon: 'i-lucide-map', to: `/timeline?person=${home.value.id}` }
    ]
  : [])

const maxSurname = computed(() => Math.max(1, ...(stats.value?.surnames.map(s => s.count) ?? [1])))
</script>

<template>
  <AppPage
    id="home"
    :title="t('nav.home')"
  >
    <div class="mx-auto w-full max-w-5xl space-y-10 pb-8">
      <section class="pt-2 border-b-[3px] border-double border-accented pb-6">
        <span class="label-caps text-primary!">{{ t('home.eyebrow') }}</span>
        <!-- The logo stands for the R, as the initial that opens a chapter. -->
        <h1
          :aria-label="t('common.appName')"
          class="mt-2 flex items-end gap-2 text-5xl sm:text-6xl italic font-medium tracking-tight text-highlighted"
        >
          <AppLogo size="lg" />
          <span aria-hidden="true">{{ t('common.appName').slice(1) }}</span>
        </h1>
        <i18n-t
          v-if="stats?.earliestYear"
          keypath="home.reachesBack"
          tag="p"
          class="mt-3 text-muted text-lg"
        >
          <template #year>
            <span class="font-mono text-highlighted">{{ stats.earliestYear }}</span>
          </template>
        </i18n-t>
        <p
          v-else
          class="mt-3 text-muted text-lg"
        >
          {{ t('home.intro') }}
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
          {{ t('home.start.title') }}
        </h2>
        <ol class="mt-4 space-y-3 text-toned list-decimal list-inside marker:font-mono marker:text-primary">
          <li>{{ t('home.start.addYourself') }}</li>
          <li>{{ t('home.start.setRoot') }}</li>
          <li>{{ t('home.start.addParents') }}</li>
          <li>{{ t('home.start.planTasks') }}</li>
        </ol>
        <UButton
          to="/people"
          icon="i-lucide-user-plus"
          :label="t('home.start.addFirstPerson')"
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
              {{ tile.value.toLocaleString(locale) }}
            </p>
            <p class="label-caps mt-1">
              {{ tile.label }}
            </p>
          </NuxtLink>
        </section>

        <div class="grid lg:grid-cols-3 gap-x-12 gap-y-10">
          <PersonSection
            :title="t('home.rootPerson')"
            class="lg:col-span-2"
          >
            <template
              v-if="home"
              #actions
            >
              <UButton
                v-for="link in homeLinks"
                :key="link.label"
                :to="link.to"
                :icon="link.icon"
                :label="link.label"
                size="sm"
                color="primary"
                variant="link"
                :ui="{ leadingIcon: 'hidden sm:inline-flex' }"
              />
            </template>
            <TreeHomePedigree
              v-if="home"
              :person-id="home.id"
            />
            <p
              v-else
              class="text-muted"
            >
              {{ t('home.noRootPerson') }}
            </p>
          </PersonSection>

          <PersonSection :title="t('home.surnames')">
            <ul
              v-if="stats.surnames.length"
              class="space-y-2.5"
            >
              <li
                v-for="s in stats.surnames"
                :key="s.surname"
              >
                <NuxtLink
                  :to="{ path: '/people', query: { surname: s.surname } }"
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
              {{ t('home.noSurnames') }}
            </p>
          </PersonSection>
        </div>

        <ConsistencyPanel />

        <CompletenessPanel />

        <PersonSection :title="t('home.recentlyChanged')">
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
            {{ t('home.nothingYet') }}
          </p>
        </PersonSection>
      </template>
    </div>
  </AppPage>
</template>
