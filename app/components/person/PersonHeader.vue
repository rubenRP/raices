<script setup lang="ts">
import type { Sex } from '#shared/constants/domain'
import type { PersonSummary } from '#shared/types/api'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { enumLabel } from '#shared/utils/labels'
import { displayName, surnames } from '#shared/utils/names'

/** Heading of a person's page: photo, name, life span, and birth and death in words. */
const props = defineProps<{ person: PersonSummary, home?: boolean }>()
const { t } = useI18n()

/** The heading sets both surnames in italics, after the given names in roman. */
const nameParts = computed(() => {
  const p = props.person
  const main = p.givenNames.trim()
  const last = surnames(p)
  if (!main && !last) return { main: displayName(p), last: '' }
  return { main, last: main && last ? ` ${last}` : last }
})

/** «Bautizada 12 mar 1890, Astorga»: the verb agrees with the person's sex in Spanish. */
function vitalText(verb: 'baptized' | 'born' | 'buried' | 'died', sex: Sex, vital: string) {
  return t(`people.detail.${verb}.${sex}`, { vital }).trim()
}

const birthLine = computed(() => {
  const p = props.person
  return p.birth ? vitalText(p.birth.type === 'baptism' ? 'baptized' : 'born', p.sex, vitalLine(p.birth)) : ''
})
const deathLine = computed(() => {
  const p = props.person
  return p.death ? vitalText(p.death.type === 'burial' ? 'buried' : 'died', p.sex, vitalLine(p.death)) : ''
})
</script>

<template>
  <header class="flex flex-col sm:flex-row gap-6 sm:items-end border-b-[3px] border-double border-accented pb-6">
    <PersonAvatar
      v-if="props.person.photoMediaId"
      :person="props.person"
      size="3xl"
      class="shrink-0"
    />
    <div class="min-w-0 flex-1 space-y-2">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span class="label-caps text-primary!">{{ t('common.person') }}</span>
        <span
          v-if="props.home"
          class="label-caps inline-flex items-center gap-1.5"
        >
          <img
            src="/seal.svg"
            alt=""
            class="size-5"
          >{{ t('people.detail.homePerson') }}
        </span>
      </div>
      <h1 class="text-4xl sm:text-5xl font-medium leading-[1.05] tracking-tight text-highlighted">
        {{ nameParts.main }}<em
          v-if="nameParts.last"
          class="font-normal"
        >{{ nameParts.last }}</em>
      </h1>
      <p class="font-mono text-[0.9375rem] text-highlighted">
        {{ lifeSpan(props.person) || t('people.detail.unknownDates') }}
      </p>
      <p class="text-muted">
        <span
          v-if="props.person.nickname"
          class="italic"
        >{{ t('people.detail.quotedNickname', { nickname: props.person.nickname }) }} · </span>
        <span>{{ enumLabel('sex', props.person.sex) }}</span>
        <template v-if="props.person.occupation">
          · {{ props.person.occupation }}
        </template>
        <template v-if="props.person.living">
          · <span class="text-secondary font-medium">{{ t('people.living') }}</span>
        </template>
      </p>
      <p
        v-if="birthLine || deathLine"
        class="text-sm text-toned"
      >
        <span v-if="birthLine">{{ birthLine }}</span>
        <span v-if="birthLine && deathLine"> &nbsp;—&nbsp; </span>
        <span v-if="deathLine">{{ deathLine }}</span>
      </p>
    </div>
  </header>
</template>
