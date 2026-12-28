<script setup lang="ts">
import type { ConsistencyWarning, PersonSummary } from '#shared/types/api'

/**
 * Home page block with the facts of the tree that do not add up, person by person. It only shows
 * when there is one, or when some were dismissed and could be brought back.
 */
const PAGE = 4

const { t } = useI18n()
const { consistency, busy, dismiss, restore } = useConsistency()

const visible = ref(PAGE)
const showDismissed = ref(false)

const people = computed(() => {
  const groups = new Map<string, { person: PersonSummary, warnings: ConsistencyWarning[] }>()
  for (const warning of consistency.value.warnings) {
    const group = groups.get(warning.person.id) ?? { person: warning.person, warnings: [] }
    group.warnings.push(warning)
    groups.set(warning.person.id, group)
  }
  return [...groups.values()]
})
const shown = computed(() => people.value.slice(0, visible.value))
const hidden = computed(() => Math.max(0, people.value.length - visible.value))
const dismissed = computed(() => consistency.value.dismissed)
</script>

<template>
  <PersonSection
    v-if="people.length || dismissed.length"
    :title="t('consistency.title')"
    :count="consistency.warnings.length"
  >
    <template
      v-if="dismissed.length"
      #actions
    >
      <UButton
        size="sm"
        color="primary"
        variant="link"
        :icon="showDismissed ? 'i-lucide-eye' : 'i-lucide-eye-off'"
        :label="showDismissed ? t('consistency.hideDismissed') : t('consistency.showDismissed', { n: dismissed.length })"
        @click="showDismissed = !showDismissed"
      />
    </template>

    <ul
      v-if="shown.length"
      class="-mt-3 divide-y divide-default"
    >
      <li
        v-for="group in shown"
        :key="group.person.id"
        class="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-center"
      >
        <PersonChip
          :person="group.person"
          size="sm"
        />
        <ul class="space-y-1">
          <li
            v-for="warning in group.warnings"
            :key="consistencyKey(warning)"
          >
            <ConsistencyItem
              :warning="warning"
              :busy="busy.has(consistencyKey(warning))"
              @dismiss="dismiss(warning)"
            />
          </li>
        </ul>
      </li>
    </ul>
    <p
      v-else
      class="text-muted"
    >
      {{ t('consistency.allRight') }}
    </p>

    <UButton
      v-if="hidden"
      color="primary"
      variant="link"
      size="sm"
      icon="i-lucide-chevron-down"
      :label="t('consistency.showMore', hidden)"
      class="px-0"
      @click="visible += PAGE * 2"
    />

    <div
      v-if="showDismissed && dismissed.length"
      class="mt-4 border-t border-default pt-4"
    >
      <p class="label-caps">
        {{ t('consistency.dismissedHeading') }}
      </p>
      <ul class="mt-2 space-y-1">
        <li
          v-for="warning in dismissed"
          :key="consistencyKey(warning)"
        >
          <ConsistencyItem
            :warning="warning"
            :busy="busy.has(consistencyKey(warning))"
            named
            dismissed
            @restore="restore(warning)"
          />
        </li>
      </ul>
    </div>
  </PersonSection>
</template>
