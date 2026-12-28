<script setup lang="ts">
import type { EventType } from '#shared/constants/domain'
import type { ConsistencyWarning } from '#shared/types/api'
import { formatFuzzyDate, type FuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

/**
 * One warning in words, with a link that opens the event to correct it, and a button to say that
 * it is right after all (or, once dismissed, to be warned again).
 */
const props = defineProps<{
  warning: ConsistencyWarning
  /** Starts with the person's name, where the list does not already say whose it is. */
  named?: boolean
  dismissed?: boolean
  busy?: boolean
}>()
const emit = defineEmits<{ dismiss: [], restore: [] }>()
const { t } = useI18n()
const roleLabel = useRoleLabel()

const name = computed(() => displayName(props.warning.person))

const message = computed(() => {
  const { check, person } = props.warning
  return check === 'childAfterDeath' && person.sex !== 'female' ? 'childAfterFathersDeath' : check
})

function fact(label: string, date: FuzzyDate | null): string {
  return date ? t('consistency.fact', { event: label, date: formatFuzzyDate(date) }) : label
}
const eventName = (type: EventType) => enumLabel('eventType', type).toLowerCase()

/** «Matrimonio», or «Madrina · bautismo» for someone who only took part. */
const label = computed(() => {
  const { type, role } = props.warning.event
  if (role === 'principal') return enumLabel('eventType', type)
  return t('events.timeline.asParticipant', { role: roleLabel(role, props.warning.person.sex), event: eventName(type) })
})

const words = computed(() => {
  const { event, against, other, age } = props.warning
  return {
    Event: fact(label.value, event.date),
    event: fact(label.value.toLowerCase(), event.date),
    against: against ? fact(eventName(against.type), against.date) : '',
    child: other ? t(`consistency.child.${other.sex}`) : '',
    sibling: other ? t(`consistency.sibling.${other.sex}`) : '',
    n: String(age ?? '')
  }
})
</script>

<template>
  <div
    class="flex items-start gap-2"
    :class="{ 'opacity-50': props.busy }"
  >
    <p
      class="min-w-0 flex-1 py-0.5 text-sm"
      :class="props.dismissed ? 'text-muted' : 'text-default'"
    >
      <template v-if="props.named">
        <NuxtLink
          :to="`/people/${props.warning.person.id}`"
          class="font-display text-[0.95rem] text-highlighted hover:text-primary"
        >{{ name }}</NuxtLink>{{ ' · ' }}
      </template>
      <i18n-t
        :keypath="`consistency.messages.${message}`"
        :plural="props.warning.age ?? undefined"
        tag="span"
        scope="global"
      >
        <template
          v-for="(word, slot) in words"
          #[slot]
          :key="slot"
        >
          {{ word }}
        </template>
        <template #name>
          <NuxtLink
            v-if="props.warning.other"
            :to="`/people/${props.warning.other.id}`"
            class="font-display text-[0.95rem] text-highlighted hover:text-primary"
          >{{ displayName(props.warning.other) }}</NuxtLink>
        </template>
      </i18n-t>
    </p>
    <div class="flex shrink-0">
      <UTooltip :text="t('consistency.editHint')">
        <UButton
          :to="`/people/${props.warning.person.id}?event=${props.warning.event.id}`"
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-pencil"
          :aria-label="t('consistency.editItem', { event: eventName(props.warning.event.type), name })"
        />
      </UTooltip>
      <UTooltip :text="props.dismissed ? t('consistency.restoreHint') : t('consistency.dismissHint')">
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          :icon="props.dismissed ? 'i-lucide-undo-2' : 'i-lucide-check'"
          :aria-label="props.dismissed ? t('consistency.restoreItem', { name }) : t('consistency.dismissItem', { name })"
          :disabled="props.busy"
          @click="props.dismissed ? emit('restore') : emit('dismiss')"
        />
      </UTooltip>
    </div>
  </div>
</template>
