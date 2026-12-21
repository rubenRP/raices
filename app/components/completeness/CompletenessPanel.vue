<script setup lang="ts">
import type { CompletenessCheck } from '#shared/constants/domain'
import type { Completeness, PersonSummary } from '#shared/types/api'
import { completenessPercent } from '#shared/utils/completeness'
import { enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

/**
 * Home page block: how complete the tree is and what to fill in next, person by person (the home
 * person and their ancestors first). Each gap links to the form that fills it, or can be skipped
 * when the data is unknown or not worth researching; skipped gaps can be brought back.
 */
const PAGE = 4

const { t } = useI18n()
const api = useApi()
const toast = useToast()
const notify = useNotify()
const { data, pending, refresh } = useApiData<Completeness | null>('completeness', '/api/completeness', () => null)

const visible = ref(PAGE)
const showSkipped = ref(false)
/** "personId:check" of the gaps being skipped or restored, to disable their buttons meanwhile. */
const busy = ref(new Set<string>())

const percent = computed(() => (data.value ? completenessPercent(data.value.done, data.value.total) : 0))
const left = computed(() => (data.value ? data.value.total - data.value.done : 0))
const shown = computed(() => data.value?.persons.slice(0, visible.value) ?? [])
const hidden = computed(() => Math.max(0, (data.value?.persons.length ?? 0) - visible.value))

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const label = (check: CompletenessCheck) => enumLabel('completenessCheck', check)
/** Params of the "{item} de {name}" messages: the gap in lower case and the person's name. */
const gap = (person: PersonSummary, check: CompletenessCheck) => ({ item: label(check).toLowerCase(), name: displayName(person) })
const keyOf = (person: PersonSummary, check: CompletenessCheck) => `${person.id}:${check}`

function detail(entry: Completeness['persons'][number]): string {
  const share = t('completeness.percent', { n: completenessPercent(entry.done, entry.total) })
  return entry.relation ? `${capitalize(entry.relation)} · ${share}` : share
}

async function withBusy(key: string, action: () => Promise<unknown>) {
  busy.value = new Set(busy.value).add(key)
  try {
    await action()
    await refresh()
  } finally {
    const next = new Set(busy.value)
    next.delete(key)
    busy.value = next
  }
}

async function restore(person: PersonSummary, check: CompletenessCheck) {
  try {
    await withBusy(keyOf(person, check), () => api(`/api/completeness/skips/${person.id}/${check}`, { method: 'DELETE' }))
  } catch (error) {
    notify.error(error, t('completeness.restoreFailed'))
  }
}

async function skip(person: PersonSummary, check: CompletenessCheck) {
  try {
    await withBusy(keyOf(person, check), () => api('/api/completeness/skips', { method: 'POST', body: { personId: person.id, check } }))
    toast.add({
      title: t('completeness.skipped', gap(person, check)),
      icon: 'i-lucide-eye-off',
      actions: [{ label: t('completeness.undo'), color: 'neutral', variant: 'outline', onClick: () => restore(person, check) }]
    })
  } catch (error) {
    notify.error(error, t('completeness.skipFailed'))
  }
}
</script>

<template>
  <PersonSection
    :title="t('completeness.title')"
    :count="left"
  >
    <template
      v-if="data?.skipped.length"
      #actions
    >
      <UButton
        size="sm"
        color="primary"
        variant="link"
        :icon="showSkipped ? 'i-lucide-eye' : 'i-lucide-eye-off'"
        :label="showSkipped ? t('completeness.hideSkipped') : t('completeness.showSkipped', { n: data.skipped.length })"
        @click="showSkipped = !showSkipped"
      />
    </template>

    <USkeleton
      v-if="pending && !data"
      class="h-40"
    />

    <p
      v-else-if="!data?.total"
      class="text-muted"
    >
      {{ t('completeness.empty') }}
    </p>

    <div
      v-else
      class="space-y-5"
    >
      <!-- Overall -->
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <p class="font-display text-5xl font-medium leading-none tabular-nums text-highlighted">
          {{ percent }}<span class="text-2xl text-muted">{{ t('completeness.percentSign') }}</span>
        </p>
        <div class="min-w-48 flex-1 pb-1">
          <div class="flex flex-wrap items-baseline justify-between gap-x-3">
            <span class="label-caps">{{ t('completeness.overall') }}</span>
            <span class="font-mono text-xs text-muted">
              {{ t('completeness.progress', { done: data.done, total: data.total }) }}<template v-if="data.skipped.length"> · {{ t('completeness.skippedCount', data.skipped.length) }}</template>
            </span>
          </div>
          <div class="mt-1.5 h-1 bg-accented">
            <div
              class="h-1 bg-primary transition-[width]"
              :style="{ width: `${percent}%` }"
            />
          </div>
        </div>
      </div>

      <!-- Next gaps, person by person -->
      <ul
        v-if="shown.length"
        class="divide-y divide-default border-t border-default"
      >
        <li
          v-for="entry in shown"
          :key="entry.person.id"
          class="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-center"
        >
          <PersonChip
            :person="entry.person"
            size="sm"
            :detail="detail(entry)"
          />
          <div class="flex flex-wrap gap-2">
            <span
              v-for="check in entry.pending"
              :key="check"
              class="inline-flex items-stretch rounded-xs bg-elevated ring-1 ring-default"
              :class="{ 'opacity-50': busy.has(keyOf(entry.person, check)) }"
            >
              <NuxtLink
                :to="`/people/${entry.person.id}?complete=${check}`"
                class="inline-flex items-center gap-1 py-1 pl-2 pr-2.5 text-sm text-default hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                :aria-label="t('completeness.addItem', gap(entry.person, check))"
              >
                <UIcon
                  name="i-lucide-plus"
                  class="size-3.5 text-dimmed"
                />
                {{ label(check) }}
              </NuxtLink>
              <UTooltip :text="t('completeness.skipHint')">
                <button
                  type="button"
                  class="inline-flex items-center border-l border-default px-1.5 text-dimmed hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-wait"
                  :aria-label="t('completeness.skipItem', gap(entry.person, check))"
                  :disabled="busy.has(keyOf(entry.person, check))"
                  @click="skip(entry.person, check)"
                >
                  <UIcon
                    name="i-lucide-x"
                    class="size-3.5"
                  />
                </button>
              </UTooltip>
            </span>
          </div>
        </li>
      </ul>
      <p
        v-else
        class="border-t border-default pt-4 text-muted"
      >
        {{ t('completeness.allDone') }}
      </p>

      <UButton
        v-if="hidden"
        color="primary"
        variant="link"
        size="sm"
        icon="i-lucide-chevron-down"
        :label="t('completeness.showMore', hidden)"
        class="-mt-2 px-0"
        @click="visible += PAGE * 2"
      />

      <!-- Skipped gaps -->
      <div
        v-if="showSkipped && data.skipped.length"
        class="border-t border-default pt-4"
      >
        <p class="label-caps">
          {{ t('completeness.skippedHeading') }}
        </p>
        <ul class="mt-2 flex flex-wrap gap-2">
          <li
            v-for="s in data.skipped"
            :key="keyOf(s.person, s.check)"
            class="inline-flex items-stretch rounded-xs border border-dashed border-accented text-muted"
            :class="{ 'opacity-50': busy.has(keyOf(s.person, s.check)) }"
          >
            <span class="py-1 pl-2 pr-2.5 text-sm">
              {{ label(s.check) }} · <span class="font-display text-default">{{ displayName(s.person) }}</span>
            </span>
            <UTooltip :text="t('completeness.restoreHint')">
              <button
                type="button"
                class="inline-flex items-center border-l border-dashed border-accented px-1.5 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-wait"
                :aria-label="t('completeness.restoreItem', gap(s.person, s.check))"
                :disabled="busy.has(keyOf(s.person, s.check))"
                @click="restore(s.person, s.check)"
              >
                <UIcon
                  name="i-lucide-undo-2"
                  class="size-3.5"
                />
              </button>
            </UTooltip>
          </li>
        </ul>
      </div>
    </div>
  </PersonSection>
</template>
