<script setup lang="ts">
import {
  CHILD_RELATIONS,
  CHILD_RELATION_LABELS,
  FAMILY_KINDS,
  FAMILY_KIND_LABELS,
  SEXES,
  SEX_LABELS,
  type ChildRelation,
  type FamilyKind,
  type Sex
} from '#shared/constants/domain'
import type { Person } from '#shared/types/api'

type RelativeMode = 'father' | 'mother' | 'parent' | 'partner' | 'child' | 'setPartner'

/**
 * Adds a relative to `person`: an existing person or a new one. `setPartner` fills the empty
 * partner slot of `familyId`; the other modes go through POST /api/persons/:id/relatives, which
 * creates the family records needed.
 */
const open = defineModel<boolean>('open', { default: false })
const props = withDefaults(defineProps<{
  person: { id: string }
  mode: RelativeMode
  familyId?: string | null
  familySlot?: 'partner1Id' | 'partner2Id' | null
  childRelation?: ChildRelation
  prefill?: { givenNames?: string, surname1?: string, surname2?: string, sex?: Sex }
  exclude?: string[]
}>(), { familyId: null, familySlot: null, childRelation: 'biological', prefill: () => ({}), exclude: () => [] })
const emit = defineEmits<{ done: [relativeId: string] }>()

const api = useApi()
const notify = useNotify()

const TITLES: Record<RelativeMode, string> = {
  father: 'Añadir padre',
  mother: 'Añadir madre',
  parent: 'Añadir padre o madre',
  partner: 'Añadir pareja',
  child: 'Añadir hijo o hija',
  setPartner: 'Indicar la pareja'
}

const source = ref<'new' | 'existing'>('new')
const existingId = ref<string | null>(null)
const form = reactive({ givenNames: '', surname1: '', surname2: '', sex: 'unknown' as Sex })
const relation = ref<ChildRelation>('biological')
const familyKind = ref<FamilyKind>('marriage')
const saving = ref(false)

watch(open, (value) => {
  if (!value) return
  source.value = 'new'
  existingId.value = null
  form.givenNames = props.prefill.givenNames ?? ''
  form.surname1 = props.prefill.surname1 ?? ''
  form.surname2 = props.prefill.surname2 ?? ''
  form.sex = props.mode === 'father' ? 'male' : props.mode === 'mother' ? 'female' : props.prefill.sex ?? 'unknown'
  relation.value = props.childRelation
  familyKind.value = 'marriage'
}, { immediate: true })

const sourceItems = [
  { label: 'Persona nueva', value: 'new', icon: 'i-lucide-user-plus' },
  { label: 'Ya está en el árbol', value: 'existing', icon: 'i-lucide-search' }
]
const relationItems = CHILD_RELATIONS.map(r => ({ value: r, label: CHILD_RELATION_LABELS[r] }))
const kindItems = FAMILY_KINDS.map(k => ({ value: k, label: FAMILY_KIND_LABELS[k] }))
const sexItems = SEXES.map(s => ({ value: s, label: SEX_LABELS[s] }))

const showRelation = computed(() => ['father', 'mother', 'parent', 'child'].includes(props.mode))
const showSex = computed(() => props.mode !== 'father' && props.mode !== 'mother')
const canSave = computed(() => source.value === 'existing'
  ? !!existingId.value
  : (form.givenNames + form.surname1 + form.surname2).trim().length > 0)

async function submit() {
  if (!canSave.value) return
  saving.value = true
  try {
    let relativeId: string
    if (props.mode === 'setPartner') {
      relativeId = source.value === 'existing'
        ? existingId.value!
        : (await api<Person>('/api/persons', { method: 'POST', body: { ...form } })).id
      await api(`/api/families/${props.familyId}`, { method: 'PATCH', body: { [props.familySlot ?? 'partner2Id']: relativeId } })
    } else {
      const result = await api<{ relativeId: string, familyId: string }>(`/api/persons/${props.person.id}/relatives`, {
        method: 'POST',
        body: {
          kind: props.mode,
          existingPersonId: source.value === 'existing' ? existingId.value : undefined,
          newPerson: source.value === 'new' ? { ...form } : undefined,
          familyId: props.mode === 'child' ? props.familyId : undefined,
          childRelation: relation.value,
          familyKind: familyKind.value
        }
      })
      relativeId = result.relativeId
    }
    notify.success('Familiar añadido')
    open.value = false
    emit('done', relativeId)
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="TITLES[props.mode]"
  >
    <template #body>
      <form
        id="relative-form"
        class="space-y-4"
        @submit.prevent="submit"
      >
        <UTabs
          v-model="source"
          :items="sourceItems"
          :content="false"
          size="sm"
          class="w-full"
        />
        <UFormField
          v-if="source === 'existing'"
          label="Persona"
        >
          <PersonPicker
            v-model="existingId"
            :exclude="[props.person.id, ...props.exclude]"
          />
        </UFormField>
        <template v-else>
          <UFormField label="Nombre">
            <UInput
              v-model="form.givenNames"
              class="w-full"
              autofocus
            />
          </UFormField>
          <div class="grid sm:grid-cols-2 gap-4">
            <UFormField label="Primer apellido">
              <UInput
                v-model="form.surname1"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Segundo apellido">
              <UInput
                v-model="form.surname2"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField
            v-if="showSex"
            label="Sexo"
          >
            <USelect
              v-model="form.sex"
              :items="sexItems"
              class="w-full"
            />
          </UFormField>
          <p class="text-xs text-dimmed">
            Los apellidos vienen rellenados según la costumbre española; corrígelos si los documentos dicen otra cosa.
          </p>
        </template>
        <UFormField
          v-if="showRelation"
          label="Tipo de filiación"
        >
          <USelect
            v-model="relation"
            :items="relationItems"
            class="w-full"
          />
        </UFormField>
        <UFormField
          v-if="props.mode === 'partner'"
          label="Tipo de unión"
        >
          <USelect
            v-model="familyKind"
            :items="kindItems"
            class="w-full"
          />
        </UFormField>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          label="Cancelar"
          @click="open = false"
        />
        <UButton
          type="submit"
          form="relative-form"
          :loading="saving"
          :disabled="!canSave"
          label="Añadir"
        />
      </div>
    </template>
  </UModal>
</template>
