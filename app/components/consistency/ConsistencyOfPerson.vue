<script setup lang="ts">
/**
 * What does not add up about a person, on their page: their own facts, and those of a parent or a
 * sibling that clash with their birth. Nothing at all when everything does.
 */
const props = defineProps<{ personId: string }>()
const { t } = useI18n()
const { consistency, busy, dismiss } = useConsistency()

const warnings = computed(() => consistency.value.warnings.filter(w => w.person.id === props.personId || w.other?.id === props.personId))
</script>

<template>
  <PersonSection
    v-if="warnings.length"
    :title="t('consistency.title')"
    :count="warnings.length"
  >
    <ul class="space-y-1">
      <li
        v-for="warning in warnings"
        :key="consistencyKey(warning)"
      >
        <ConsistencyItem
          :warning="warning"
          :named="warning.person.id !== props.personId"
          :busy="busy.has(consistencyKey(warning))"
          @dismiss="dismiss(warning)"
        />
      </li>
    </ul>
  </PersonSection>
</template>
