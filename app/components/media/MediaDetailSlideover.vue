<script setup lang="ts">
import { MEDIA_KINDS, MEDIA_KIND_LABELS, type MediaKind } from '#shared/constants/domain'
import type { MediaItem, MediaLink } from '#shared/types/api'
import type { FuzzyDate } from '#shared/utils/dates'
import { formatBytes, isBrowserImage } from '#shared/utils/format'
import { mediaFileName, mediaTitle } from '#shared/utils/media'

/**
 * Side panel for one stored file: large preview, editable metadata, what it is linked to, and
 * delete. Emits `changed` with the fresh item after any edit and `deleted` after removal.
 */
const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ item: MediaItem | null }>()
const emit = defineEmits<{ changed: [MediaItem], deleted: [string] }>()

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()

const current = ref<MediaItem | null>(null)
const form = reactive({
  kind: 'photo' as MediaKind,
  title: '',
  description: '',
  date: null as FuzzyDate | null,
  placeId: null as string | null
})
const dateValid = ref(true)
const saving = ref(false)

function load(item: MediaItem | null) {
  current.value = item
  if (!item) return
  form.kind = item.kind
  form.title = item.title
  form.description = item.description ?? ''
  form.date = item.date
  form.placeId = item.placeId
  dateValid.value = true
}

watch(() => props.item, load, { immediate: true })
watch(open, (value) => {
  if (value) load(props.item)
})

const kindItems = MEDIA_KINDS.map(k => ({ value: k, label: MEDIA_KIND_LABELS[k] }))
const isImage = computed(() => (current.value ? isBrowserImage(current.value.contentType) : false))
const isPdf = computed(() => current.value?.contentType === 'application/pdf')
const fileName = computed(() => (current.value ? mediaFileName(current.value) : ''))
const displayTitle = computed(() => (current.value ? mediaTitle(current.value) : 'Archivo'))
/** What the title becomes if the field is left empty. */
const autoTitle = computed(() => (current.value ? mediaTitle({ ...current.value, kind: form.kind, title: '' }) : ''))
const typeLabel = computed(() => {
  const type = current.value?.contentType ?? ''
  if (type === 'application/pdf') return 'PDF'
  if (type.startsWith('image/')) return `Imagen ${type.slice(6).toUpperCase()}`
  return type || 'Archivo'
})
const dirty = computed(() => {
  const c = current.value
  if (!c) return false
  return form.kind !== c.kind
    || form.title !== c.title
    || (form.description || null) !== (c.description || null)
    || JSON.stringify(form.date) !== JSON.stringify(c.date)
    || (form.placeId ?? null) !== (c.placeId ?? null)
})

async function reload() {
  if (!current.value) return
  const fresh = await api<MediaItem>(`/api/media/${current.value.id}`)
  current.value = fresh
  emit('changed', fresh)
}

async function save() {
  if (!current.value || !dateValid.value) return
  saving.value = true
  try {
    const fresh = await api<MediaItem>(`/api/media/${current.value.id}`, {
      method: 'PATCH',
      body: { kind: form.kind, title: form.title, description: form.description, date: form.date, placeId: form.placeId }
    })
    load(fresh)
    emit('changed', fresh)
    notify.success('Cambios guardados')
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

/* ---------------------------------- links --------------------------------- */

const linkKind = ref<'person' | 'source'>('person')
const linkPersonId = ref<string | null>(null)
const linkSourceId = ref<string | null>(null)
const linking = ref(false)
const linkKindItems = [
  { value: 'person', label: 'Persona' },
  { value: 'source', label: 'Fuente' }
]

function linkTarget(link: MediaLink): { to?: string, icon: string } {
  if (link.personId) return { to: `/personas/${link.personId}`, icon: 'i-lucide-user' }
  if (link.sourceId) return { to: `/fuentes/${link.sourceId}`, icon: 'i-lucide-book-open' }
  if (link.eventId) return { icon: 'i-lucide-calendar' }
  if (link.familyId) return { icon: 'i-lucide-heart-handshake' }
  return { icon: 'i-lucide-quote' }
}

async function addLink() {
  if (!current.value) return
  const body = linkKind.value === 'person' ? { personId: linkPersonId.value } : { sourceId: linkSourceId.value }
  if (!body.personId && !body.sourceId) return
  linking.value = true
  try {
    await api(`/api/media/${current.value.id}/links`, { method: 'POST', body })
    linkPersonId.value = null
    linkSourceId.value = null
    await reload()
  } catch (error) {
    notify.error(error, 'No se ha podido enlazar')
  } finally {
    linking.value = false
  }
}

async function removeLink(link: MediaLink) {
  try {
    await api(`/api/media-links/${link.id}`, { method: 'DELETE' })
    await reload()
  } catch (error) {
    notify.error(error, 'No se ha podido quitar el enlace')
  }
}

/** Sets this photo as the portrait of a linked person. */
async function setAsPortrait(link: MediaLink) {
  if (!current.value || !link.personId) return
  try {
    await api(`/api/persons/${link.personId}`, { method: 'PATCH', body: { photoMediaId: current.value.id } })
    await invalidateTree()
    notify.success(`Ahora es la foto de ${link.label}`)
  } catch (error) {
    notify.error(error)
  }
}

async function remove() {
  if (!current.value) return
  const ok = await confirm({
    title: `¿Eliminar «${displayTitle.value}»?`,
    description: 'Se borrará el archivo y sus enlaces. Esta acción no se puede deshacer.'
  })
  if (!ok) return
  try {
    const id = current.value.id
    await api(`/api/media/${id}`, { method: 'DELETE' })
    await Promise.all([refreshNuxtData('media'), invalidateTree()])
    notify.success('Archivo eliminado')
    open.value = false
    emit('deleted', id)
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="displayTitle"
    :description="current ? `${MEDIA_KIND_LABELS[current.kind]} · ${typeLabel} · ${formatBytes(current.size)}` : undefined"
    :ui="{ content: 'sm:max-w-2xl', body: 'space-y-6' }"
  >
    <template #body>
      <template v-if="current">
        <!-- Preview -->
        <div class="rounded-lg overflow-hidden bg-muted ring-1 ring-default">
          <a
            v-if="isImage"
            :href="current.url"
            target="_blank"
            rel="noopener"
            title="Abrir a tamaño completo"
          >
            <img
              :src="current.url"
              :alt="displayTitle"
              class="w-full max-h-[60vh] object-contain"
            >
          </a>
          <iframe
            v-else-if="isPdf"
            :src="current.url"
            :title="displayTitle"
            class="w-full h-[60vh] bg-white"
          />
          <div
            v-else
            class="grid place-items-center gap-2 py-12 text-muted"
          >
            <UIcon
              name="i-lucide-file"
              class="size-12"
            />
            <span class="text-sm">No hay vista previa para este tipo de archivo.</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 -mt-3">
          <UButton
            :to="`${current.url}?download=1`"
            external
            icon="i-lucide-download"
            label="Descargar"
            color="neutral"
            variant="outline"
            size="sm"
          />
          <UButton
            :to="current.url"
            external
            target="_blank"
            icon="i-lucide-external-link"
            label="Abrir"
            color="neutral"
            variant="ghost"
            size="sm"
          />
          <span class="text-xs text-dimmed truncate ml-auto">{{ fileName }}</span>
        </div>

        <!-- Metadata -->
        <form
          class="space-y-4"
          @submit.prevent="save"
        >
          <div class="grid sm:grid-cols-2 gap-4">
            <UFormField label="Tipo">
              <USelect
                v-model="form.kind"
                :items="kindItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Título">
              <UInput
                v-model="form.title"
                :placeholder="autoTitle"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField label="Fecha">
            <FuzzyDateInput
              v-model="form.date"
              @update:valid="(valid: boolean) => (dateValid = valid)"
            />
          </UFormField>
          <UFormField label="Lugar">
            <PlacePicker v-model="form.placeId" />
          </UFormField>
          <UFormField label="Descripción">
            <UTextarea
              v-model="form.description"
              :rows="3"
              autoresize
              class="w-full"
            />
          </UFormField>
          <div class="flex justify-end">
            <UButton
              type="submit"
              label="Guardar cambios"
              :loading="saving"
              :disabled="!dirty || !dateValid"
            />
          </div>
        </form>

        <USeparator />

        <!-- Links -->
        <section class="space-y-3">
          <h3 class="font-semibold text-highlighted">
            Enlazado con
          </h3>
          <p
            v-if="!current.links.length"
            class="text-sm text-dimmed italic"
          >
            Este archivo no está enlazado con ninguna persona ni fuente.
          </p>
          <ul
            v-else
            class="divide-y divide-default rounded-md border border-default"
          >
            <li
              v-for="link in current.links"
              :key="link.id"
              class="flex items-center gap-2 px-3 py-2 text-sm"
            >
              <UIcon
                :name="linkTarget(link).icon"
                class="size-4 text-muted shrink-0"
              />
              <NuxtLink
                v-if="linkTarget(link).to"
                :to="linkTarget(link).to"
                class="truncate hover:text-primary"
              >
                {{ link.label }}
              </NuxtLink>
              <span
                v-else
                class="truncate"
              >{{ link.label }}</span>
              <UButton
                v-if="link.personId && isImage"
                icon="i-lucide-image-up"
                color="neutral"
                variant="ghost"
                size="xs"
                class="ml-auto"
                :aria-label="`Usar como foto de ${link.label}`"
                title="Usar como foto de la ficha"
                @click="setAsPortrait(link)"
              />
              <UButton
                icon="i-lucide-unlink"
                color="neutral"
                variant="ghost"
                size="xs"
                :class="link.personId && isImage ? '' : 'ml-auto'"
                aria-label="Quitar enlace"
                @click="removeLink(link)"
              />
            </li>
          </ul>
          <div class="flex flex-col sm:flex-row gap-2">
            <USelect
              v-model="linkKind"
              :items="linkKindItems"
              class="sm:w-32"
            />
            <div class="flex-1 min-w-0">
              <PersonPicker
                v-if="linkKind === 'person'"
                v-model="linkPersonId"
                :exclude="current.links.map(l => l.personId).filter((v): v is string => !!v)"
              />
              <SourcePicker
                v-else
                v-model="linkSourceId"
              />
            </div>
            <UButton
              icon="i-lucide-link"
              label="Enlazar"
              color="neutral"
              variant="outline"
              :loading="linking"
              :disabled="linkKind === 'person' ? !linkPersonId : !linkSourceId"
              @click="addLink"
            />
          </div>
        </section>
      </template>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          icon="i-lucide-trash-2"
          label="Eliminar archivo"
          color="error"
          variant="ghost"
          :disabled="!current"
          @click="remove"
        />
        <UButton
          label="Cerrar"
          color="neutral"
          variant="outline"
          @click="open = false"
        />
      </div>
    </template>
  </USlideover>
</template>
