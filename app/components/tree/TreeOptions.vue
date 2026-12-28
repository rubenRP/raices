<script setup lang="ts">
import { KIN_SECTIONS, type KinGroup, type KinSection } from '#shared/constants/domain'
import { enumLabel } from '#shared/utils/labels'

/** Options of the interactive tree: what the cards show, and the relatives to pick out by degree of kinship. */
const props = defineProps<{
  /** How many people there are in each group. */
  counts: ReadonlyMap<KinGroup, number>
  /** People in the chosen groups: someone in two of them counts once. */
  total: number
  /** What choosing relatives does in this view. */
  hint: string
  /** The button is only its icon where the toolbar is short of room. */
  compact?: boolean
}>()
/** Photos and initials on the cards. */
const avatars = defineModel<boolean>('avatars', { required: true })
const groups = defineModel<KinGroup[]>('relatives', { required: true })

const { t } = useI18n()
const headingId = useId()

const sections = computed(() => (Object.keys(KIN_SECTIONS) as KinSection[]).map((section) => {
  const members: readonly KinGroup[] = KIN_SECTIONS[section]
  const chosen = members.filter(group => groups.value.includes(group)).length
  return {
    section,
    label: enumLabel('kinSection', section),
    state: chosen === members.length ? true : chosen ? 'indeterminate' as const : false,
    members: members.map(group => ({ group, label: enumLabel('kinGroup', group), count: props.counts.get(group) ?? 0 }))
  }
}))

function toggle(members: readonly KinGroup[], on: boolean) {
  const rest = groups.value.filter(group => !members.includes(group))
  groups.value = on ? [...rest, ...members] : rest
}
</script>

<template>
  <UPopover :content="{ align: 'end' }">
    <UButton
      icon="i-lucide-sliders-horizontal"
      :color="groups.length ? 'primary' : 'neutral'"
      :variant="groups.length ? 'subtle' : 'outline'"
      :label="groups.length ? t('tree.kin.actionCount', { n: props.total }) : t('tree.options')"
      :aria-label="props.compact ? t('tree.options') : undefined"
      :title="props.compact ? t('tree.options') : undefined"
      class="shrink-0"
      :ui="props.compact ? { label: 'hidden min-[90rem]:inline' } : undefined"
    />
    <template #content>
      <div class="w-120 max-w-[calc(100vw-2rem)] max-h-[min(38rem,calc(100dvh-10rem))] overflow-y-auto">
        <div class="px-4 py-3 border-b border-default">
          <USwitch
            v-model="avatars"
            :label="t('tree.avatars')"
          />
        </div>
        <div class="px-4 pt-3">
          <h2
            :id="headingId"
            class="text-sm font-semibold"
          >
            {{ t('tree.kin.title') }}
          </h2>
          <p class="mt-0.5 text-xs text-muted">
            {{ props.hint }}
          </p>
        </div>
        <div
          role="group"
          :aria-labelledby="headingId"
          class="px-4 py-3 space-y-3"
        >
          <div
            v-for="{ section, label, state, members } in sections"
            :key="section"
            role="group"
            :aria-label="label"
          >
            <UCheckbox
              :model-value="state"
              :label="label"
              :ui="{ label: 'font-semibold' }"
              @update:model-value="value => toggle(KIN_SECTIONS[section], value === true)"
            />
            <div class="mt-1.5 ps-6 grid grid-cols-2 gap-x-3 gap-y-1.5">
              <UCheckbox
                v-for="{ group, label: name, count } in members"
                :key="group"
                :model-value="groups.includes(group)"
                @update:model-value="value => toggle([group], value === true)"
              >
                <template #label>
                  <span :class="count ? undefined : 'text-dimmed'">{{ name }}</span>{{ ' ' }}
                  <span class="ms-0.5 text-xs text-dimmed tabular-nums">{{ count }}</span>
                </template>
              </UCheckbox>
            </div>
          </div>
        </div>
        <div class="sticky bottom-0 border-t border-default bg-default px-4 py-2">
          <UButton
            :label="t('tree.kin.clear')"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="sm"
            class="-mx-2"
            :disabled="!groups.length"
            @click="groups = []"
          />
        </div>
      </div>
    </template>
  </UPopover>
</template>
