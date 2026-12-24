<script setup lang="ts">
import type { ShareKind } from '#shared/constants/domain'
import type { PersonSummary } from '#shared/types/api'
import { countsAsLiving } from '#shared/utils/living'
import { displayName } from '#shared/utils/names'

/** Body of ShareModal, apart from it so that the links load only when the dialog opens. */
const props = defineProps<{ kind: ShareKind, person: PersonSummary, up?: number, down?: number }>()

const { links, createLink } = useShareLinks()
const notify = useNotify()
const { t } = useI18n()

const include = reactive({ living: false, media: false, notes: false })
const creating = ref(false)
const isTree = computed(() => props.kind === 'tree')
/** The page of a living person would show nothing. */
const blocked = computed(() => !isTree.value && !include.living && countsAsLiving(props.person))
const ownLinks = computed(() => links.value.filter(l => l.kind === props.kind && l.personId === props.person.id))

async function create() {
  creating.value = true
  try {
    await createLink({
      kind: props.kind,
      personId: props.person.id,
      up: props.up,
      down: props.down,
      includeLiving: include.living,
      includeMedia: include.media,
      includeNotes: !isTree.value && include.notes
    })
    notify.success(t('share.dialog.created'))
  } catch (error) {
    notify.error(error, t('share.dialog.createFailed'))
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="space-y-4">
      <p class="text-sm text-toned">
        {{ isTree ? t('share.dialog.treeScope', { up: props.up, down: props.down }) : t('share.dialog.personScope') }}
      </p>
      <USwitch
        v-model="include.living"
        :label="t('share.dialog.includeLiving')"
        :description="t('share.dialog.includeLivingHelp')"
      />
      <USwitch
        v-model="include.media"
        :label="t(isTree ? 'share.dialog.includePhotos' : 'share.dialog.includeMedia')"
        :description="include.living ? undefined : t('share.dialog.includeMediaHelp')"
      />
      <USwitch
        v-if="!isTree"
        v-model="include.notes"
        :label="t('share.dialog.includeNotes')"
      />
      <UAlert
        v-if="blocked"
        color="neutral"
        variant="subtle"
        icon="i-lucide-shield-alert"
        :description="t('share.dialog.livingBlocked', { name: displayName(props.person) })"
      />
      <UButton
        icon="i-lucide-link"
        :label="t('share.dialog.create')"
        :loading="creating"
        :disabled="blocked"
        @click="create"
      />
    </div>
    <div
      v-if="ownLinks.length"
      class="space-y-3 border-t border-default pt-4"
    >
      <h3 class="label-caps">
        {{ t('share.links.active') }}
      </h3>
      <ShareLinkList :links="ownLinks" />
    </div>
  </div>
</template>
