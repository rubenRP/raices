<script setup lang="ts">
import {
  EVENT_TYPES,
  EVENT_TYPE_ICONS,
  FAMILY_EVENT_TYPES,
  PARTICIPANT_ROLES,
  type EventType,
  type ParticipantRole
} from '#shared/constants/domain'
import type { EventView, FamilyView, Person } from '#shared/types/api'
import type { FuzzyDate } from '#shared/utils/dates'
import { enumItems, enumLabel, eventValueLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

/**
 * Create or edit an event (a fact in someone's life) with its participants: the protagonist plus
 * godparents, witnesses, officiant… Couple events (marriage, banns, divorce) belong to one of the
 * person's families instead of a protagonist.
 */
const props = withDefaults(defineProps<{
  event?: EventView | null
  personId: string
  families?: FamilyView[]
  presetType?: EventType
}>(), { event: null, families: () => [], presetType: 'birth' })
const emit = defineEmits<{ saved: [EventView], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()

interface ParticipantRow {
  key: number
  personId: string | null
  role: ParticipantRole
  note: string
}

let nextKey = 0
const type = ref<EventType>(props.event?.type ?? props.presetType)
const value = ref(props.event?.value ?? '')
const date = ref<FuzzyDate | null>(props.event?.date ?? null)
const dateValid = ref(true)
const placeId = ref<string | null>(props.event?.placeId ?? null)
const familyId = ref<string | undefined>(props.event?.familyId ?? props.families[0]?.id ?? undefined)
const description = ref(props.event?.description ?? '')
const notes = ref(props.event?.notes ?? '')
const participants = ref<ParticipantRow[]>(props.event
  ? props.event.participants.map(p => ({ key: nextKey++, personId: p.personId, role: p.role, note: p.note ?? '' }))
  : FAMILY_EVENT_TYPES.includes(props.presetType) ? [] : [{ key: nextKey++, personId: props.personId, role: 'principal', note: '' }])
const saving = ref(false)

const isFamilyEvent = computed(() => FAMILY_EVENT_TYPES.includes(type.value))
const valueLabel = computed(() => eventValueLabel(type.value))

// Switching between personal and couple events moves the person between "protagonist" and "family".
watch(type, (next, previous) => {
  const wasFamily = FAMILY_EVENT_TYPES.includes(previous)
  if (isFamilyEvent.value && !wasFamily) {
    participants.value = participants.value.filter(p => !(p.personId === props.personId && p.role === 'principal'))
  } else if (!isFamilyEvent.value && wasFamily && !participants.value.some(p => p.role === 'principal')) {
    participants.value.unshift({ key: nextKey++, personId: props.personId, role: 'principal', note: '' })
  }
})

const typeItems = EVENT_TYPES.map(value => ({ value, label: enumLabel('eventType', value), icon: EVENT_TYPE_ICONS[value] }))
const roleItems = enumItems('participantRole', PARTICIPANT_ROLES)
const familyItems = computed(() => props.families.map((f) => {
  const partner = [f.partner1, f.partner2].find(p => p && p.id !== props.personId)
  return { value: f.id, label: partner ? t('events.form.withPartner', { name: displayName(partner) }) : t('events.form.unknownPartner') }
}))

const hasPrincipal = computed(() => participants.value.some(p => p.role === 'principal' && p.personId))
const canSave = computed(() => dateValid.value && (isFamilyEvent.value ? !!familyId.value : hasPrincipal.value))

function addParticipant(role: ParticipantRole = 'godparent') {
  participants.value.push({ key: nextKey++, personId: null, role, note: '' })
}

function removeParticipant(key: number) {
  participants.value = participants.value.filter(p => p.key !== key)
}

const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'das', 'san', 'santa'])

/** Splits "María de la Fuente García" into given names and two surnames, taking surnames from the end. */
function splitName(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const takeSurname = (): string => {
    if (words.length <= 1) return ''
    const parts = [words.pop()!]
    while (words.length > 1 && PARTICLES.has(words[words.length - 1]!.toLowerCase())) parts.unshift(words.pop()!)
    return parts.join(' ')
  }
  const surname2 = words.length >= 3 ? takeSurname() : ''
  const surname1 = takeSurname()
  return { givenNames: words.join(' '), surname1, surname2 }
}

async function createParticipant(row: ParticipantRow, text: string) {
  try {
    const person = await api<Person>('/api/persons', { method: 'POST', body: splitName(text) })
    await refreshNuxtData('persons')
    row.personId = person.id
    notify.success(t('events.form.personAdded', { name: displayName(person) }))
  } catch (error) {
    notify.error(error, t('events.form.createPersonFailed'))
  }
}

async function save() {
  if (!canSave.value) return
  saving.value = true
  try {
    const body = {
      type: type.value,
      value: valueLabel.value ? value.value : null,
      date: date.value,
      placeId: placeId.value,
      familyId: isFamilyEvent.value ? familyId.value : null,
      description: description.value,
      notes: notes.value,
      participants: participants.value
        .filter(p => p.personId)
        .map(p => ({ personId: p.personId!, role: p.role, note: p.note }))
    }
    const saved = props.event
      ? await api<EventView>(`/api/events/${props.event.id}`, { method: 'PUT', body })
      : await api<EventView>('/api/events', { method: 'POST', body })
    emit('saved', saved)
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="space-y-4"
    @submit.prevent="save"
  >
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('events.form.type')">
        <USelect
          v-model="type"
          :items="typeItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="valueLabel"
        :label="valueLabel"
      >
        <UInput
          v-model="value"
          :placeholder="type === 'occupation' ? t('events.form.occupationPlaceholder') : undefined"
          class="w-full"
          autofocus
        />
      </UFormField>
      <UFormField
        v-else-if="isFamilyEvent"
        :label="t('events.form.partner')"
      >
        <USelect
          v-if="familyItems.length"
          v-model="familyId"
          :items="familyItems"
          class="w-full"
        />
        <p
          v-else
          class="text-sm text-warning"
        >
          {{ t('events.form.addPartnerFirst') }}
        </p>
      </UFormField>
    </div>
    <UFormField :label="t('common.date')">
      <FuzzyDateInput
        v-model="date"
        @update:valid="(valid: boolean) => (dateValid = valid)"
      />
    </UFormField>
    <UFormField :label="t('common.place')">
      <PlacePicker v-model="placeId" />
    </UFormField>

    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium text-default">{{ t('events.form.participants') }}</span>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-plus"
          :label="t('events.form.addPerson')"
          @click="addParticipant()"
        />
      </div>
      <p
        v-if="!participants.length"
        class="text-xs text-dimmed"
      >
        {{ t('events.form.participantsHint') }}
      </p>
      <div
        v-for="row in participants"
        :key="row.key"
        class="grid grid-cols-[minmax(0,1fr)_10rem_auto] gap-2 items-start"
      >
        <PersonPicker
          v-model="row.personId"
          allow-create
          @create="(text: string) => createParticipant(row, text)"
        />
        <USelect
          v-model="row.role"
          :items="roleItems"
          class="w-full"
        />
        <UButton
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          :aria-label="t('events.form.removePerson')"
          @click="removeParticipant(row.key)"
        />
      </div>
      <p
        v-if="!isFamilyEvent && !hasPrincipal"
        class="text-xs text-error"
      >
        {{ t('events.form.principalMissing') }}
      </p>
    </div>

    <UFormField
      :label="t('common.description')"
      :help="t('events.form.descriptionHelp')"
    >
      <UInput
        v-model="description"
        class="w-full"
      />
    </UFormField>
    <UFormField :label="t('common.notes')">
      <UTextarea
        v-model="notes"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>

    <div class="flex justify-end gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        :label="t('common.cancel')"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!canSave"
        :label="props.event ? t('common.saveChanges') : t('events.form.addEvent')"
      />
    </div>
  </form>
</template>
