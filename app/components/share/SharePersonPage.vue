<script setup lang="ts">
import type { SharedPerson } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { numberCitations } from '#shared/utils/footnotes'

/** A person's page as a share link shows it: the sections with something in them, to read only. */
const props = defineProps<{ view: SharedPerson }>()
const { t } = useI18n()

const person = computed(() => props.view.person)
const footnotes = computed(() => numberCitations(props.view.citations, props.view.events))
const occupations = computed(() => props.view.events.filter(e =>
  e.type === 'occupation' && e.value && e.participants.some(p => p.personId === person.value.id && p.role === 'principal')
))
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
    <PersonHeader :person="person" />

    <div class="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-x-12 gap-y-10 items-start">
      <div class="space-y-10 min-w-0">
        <PersonSection
          v-if="props.view.events.length"
          :title="t('people.detail.events')"
          :count="props.view.events.length"
        >
          <EventTimeline
            :events="props.view.events"
            :person="person"
            :families="props.view.families"
            :footnotes="footnotes.byEvent"
            readonly
          />
        </PersonSection>

        <PersonSection
          v-if="props.view.families.length"
          :title="t('people.detail.partnersAndChildren')"
          :count="props.view.families.length"
        >
          <div class="divide-y divide-default">
            <FamilyCard
              v-for="family in props.view.families"
              :key="family.id"
              :family="family"
              :person-id="person.id"
              :events="props.view.events"
              readonly
            />
          </div>
        </PersonSection>

        <PersonSection
          v-if="footnotes.ordered.length"
          :title="t('people.detail.sourcesAndCitations')"
          :count="footnotes.ordered.length"
        >
          <div class="-mt-2.5 divide-y divide-default">
            <SourceCitationCard
              v-for="citation in footnotes.ordered"
              :key="citation.id"
              :citation="citation"
              :number="footnotes.byCitation[citation.id]"
              show-source
              readonly
            />
          </div>
        </PersonSection>

        <PersonSection
          v-if="person.notes"
          :title="t('common.notes')"
        >
          <p class="text-sm text-default whitespace-pre-line leading-relaxed">
            {{ person.notes }}
          </p>
        </PersonSection>
      </div>

      <aside class="space-y-10 min-w-0">
        <PersonSection
          v-if="props.view.parentFamilies.some(f => f.partner1 || f.partner2 || f.children.length > 1)"
          :title="t('people.detail.parents')"
        >
          <FamilyParents
            :person-id="person.id"
            :families="props.view.parentFamilies"
            readonly
          />
        </PersonSection>

        <PersonSection
          v-if="occupations.length"
          :title="t('people.detail.occupations')"
          :count="occupations.length"
        >
          <ul class="space-y-1.5 text-sm">
            <li
              v-for="o in occupations"
              :key="o.id"
            >
              <span class="font-medium text-highlighted">{{ o.value }}</span>
              <span
                v-if="o.date || o.place"
                class="block text-xs text-muted"
              >{{ [formatFuzzyDate(o.date, 'long'), o.place?.name].filter(Boolean).join(' · ') }}</span>
            </li>
          </ul>
        </PersonSection>

        <PersonSection
          v-if="props.view.names.length"
          :title="t('people.detail.otherNames')"
          :count="props.view.names.length"
        >
          <PersonNames
            :person-id="person.id"
            :names="props.view.names"
            readonly
          />
        </PersonSection>

        <PersonSection
          v-if="props.view.media.length"
          :title="t('nav.media')"
          :count="props.view.media.length"
        >
          <PersonMediaGallery
            :person-id="person.id"
            :media="props.view.media"
            :photo-media-id="person.photoMediaId"
            readonly
          />
        </PersonSection>
      </aside>
    </div>
  </div>
</template>
