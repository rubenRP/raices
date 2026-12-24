<script setup lang="ts">
import { NAME_KINDS, type NameKind } from '#shared/constants/domain'
import type { PersonName } from '#shared/types/api'
import { enumItems, enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

/**
 * Other names the person appears under: spellings that change between records ("Albarez",
 * "Albares"), the baptism name, a married name, nicknames.
 */
const props = defineProps<{
  personId: string
  names: PersonName[]
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { t } = useI18n()

const open = ref(false)
const editing = ref<PersonName | null>(null)
const saving = ref(false)
const form = reactive({ kind: 'variant' as NameKind, givenNames: '', surname1: '', surname2: '', note: '' })
const kindItems = enumItems('nameKind', NAME_KINDS)

function start(name: PersonName | null) {
  editing.value = name
  form.kind = name?.kind ?? 'variant'
  form.givenNames = name?.givenNames ?? ''
  form.surname1 = name?.surname1 ?? ''
  form.surname2 = name?.surname2 ?? ''
  form.note = name?.note ?? ''
  open.value = true
}

async function save() {
  saving.value = true
  try {
    if (editing.value) await api(`/api/person-names/${editing.value.id}`, { method: 'PATCH', body: form })
    else await api(`/api/persons/${props.personId}/names`, { method: 'POST', body: form })
    open.value = false
    emit('changed')
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

async function remove(name: PersonName) {
  if (!await confirm({ title: t('people.names.deleteTitle'), description: displayName(name) })) return
  try {
    await api(`/api/person-names/${name.id}`, { method: 'DELETE' })
    emit('changed')
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

defineExpose({ start })
</script>

<template>
  <div>
    <ul
      v-if="props.names.length"
      class="space-y-1.5"
    >
      <li
        v-for="name in props.names"
        :key="name.id"
        class="group flex items-center gap-2 text-sm"
      >
        <span class="min-w-0 flex-1">
          <span class="text-highlighted">{{ displayName(name) }}</span>
          <span class="text-dimmed"> · {{ enumLabel('nameKind', name.kind) }}</span>
          <span
            v-if="name.note"
            class="block text-xs text-muted"
          >{{ name.note }}</span>
        </span>
        <span
          v-if="!props.readonly"
          class="flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100"
        >
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-pencil"
            :aria-label="t('people.names.editTitle')"
            @click="start(name)"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-trash-2"
            :aria-label="t('people.names.deleteName')"
            @click="remove(name)"
          />
        </span>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-dimmed"
    >
      {{ t('people.names.empty') }}
    </p>

    <UModal
      v-model:open="open"
      :title="editing ? t('people.names.editTitle') : t('people.names.newTitle')"
    >
      <template #body>
        <form
          class="space-y-4"
          @submit.prevent="save"
        >
          <UFormField :label="t('common.type')">
            <USelect
              v-model="form.kind"
              :items="kindItems"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('common.givenNames')">
            <UInput
              v-model="form.givenNames"
              class="w-full"
              autofocus
            />
          </UFormField>
          <div class="grid sm:grid-cols-2 gap-4">
            <UFormField :label="t('common.surname1')">
              <UInput
                v-model="form.surname1"
                class="w-full"
              />
            </UFormField>
            <UFormField :label="t('common.surname2')">
              <UInput
                v-model="form.surname2"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField
            :label="t('people.names.note')"
            :help="t('people.names.noteHelp')"
          >
            <UInput
              v-model="form.note"
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              color="neutral"
              variant="ghost"
              :label="t('common.cancel')"
              @click="open = false"
            />
            <UButton
              type="submit"
              :loading="saving"
              :disabled="!(form.givenNames + form.surname1 + form.surname2).trim()"
              :label="t('common.save')"
            />
          </div>
        </form>
      </template>
    </UModal>
  </div>
</template>
