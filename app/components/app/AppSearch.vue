<script setup lang="ts">
import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui'
import type { SearchHits } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'
import { enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'
import { isDefaultCountry } from '#shared/utils/places'
import { markMatches, matchedOtherName, matchesPerson, matchesText, SEARCH_LIMIT, sortByWordStart } from '#shared/utils/search'

/**
 * The search palette (⌘K). People and screens are found in what is already loaded, so they show as
 * you type; places, sources and citations, transcriptions included, come from the server. All of
 * them match every word, in any order and with or without accents, unlike the palette's own filter,
 * which is off (`ignoreFilter`).
 */
const props = defineProps<{ pages: Array<{ label: string, icon: string, to: string }> }>()

const { t } = useI18n()
const { persons } = usePersons()
const { defaultCountry } = useAppSettings()
const term = ref('')
const { results, searching, failed } = useSearch(term)

const join = (parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' · ')

/** The palette shows the `…Html` texts, where the words found are marked. */
function item({ label, suffix, description, ...rest }: CommandPaletteItem & { label: string, to: string }): CommandPaletteItem {
  const html = (text?: string) => (text && term.value.trim() ? markMatches(text, term.value) : undefined)
  return { ...rest, label, suffix, description, labelHtml: html(label), suffixHtml: html(suffix), descriptionHtml: html(description) }
}

function group<T>(id: string, label: string, hits: SearchHits<T>, toItem: (hit: T) => CommandPaletteItem): CommandPaletteGroup {
  const { items, total } = hits
  const partial = !!term.value.trim() && total > items.length
  return {
    id,
    label: partial ? t('nav.search.groupCount', { label, shown: items.length, total }) : label,
    ignoreFilter: true,
    items: items.map(toItem)
  }
}

const people = computed(() => {
  const found = persons.value.filter(p => matchesPerson(p, term.value, [lifeSpan(p)]))
  return { items: sortByWordStart(found, displayName, term.value).slice(0, SEARCH_LIMIT), total: found.length }
})
const screens = computed(() => {
  const items = props.pages.filter(page => matchesText([page.label], term.value))
  return { items, total: items.length }
})

const groups = computed<CommandPaletteGroup[]>(() => [
  group('persons', t('nav.people'), people.value, (p) => {
    const otherName = matchedOtherName(p, term.value)
    return item({
      id: p.id,
      label: displayName(p),
      suffix: lifeSpan(p),
      description: otherName ? t('people.alsoNamed', { name: otherName }) : undefined,
      icon: p.sex === 'female' ? 'i-lucide-user-round' : 'i-lucide-user',
      to: `/people/${p.id}`
    })
  }),
  group('places', t('nav.places'), results.value.places, place => item({
    id: place.id,
    label: place.name,
    suffix: [place.municipality, place.province, isDefaultCountry(place.country, defaultCountry.value) ? null : place.country]
      .filter(part => part && part !== place.name).join(', '),
    description: place.excerpt ?? undefined,
    icon: 'i-lucide-map-pin',
    to: `/places/${place.id}`
  })),
  group('sources', t('nav.sources'), results.value.sources, source => item({
    id: source.id,
    label: source.title,
    suffix: join([source.repositoryName, source.callNumber]) || enumLabel('sourceKind', source.kind),
    description: source.excerpt ?? undefined,
    icon: 'i-lucide-book-open',
    to: `/sources/${source.id}`
  })),
  group('citations', t('nav.search.citations'), results.value.citations, citation => item({
    id: citation.id,
    label: citation.targetLabel,
    suffix: join([citation.sourceTitle, citation.detail]),
    description: citation.excerpt ?? undefined,
    icon: 'i-lucide-quote',
    to: `/sources/${citation.sourceId}?citation=${citation.id}`
  })),
  group('pages', t('nav.goTo'), screens.value, page => item({ ...page, id: page.to }))
])
</script>

<template>
  <UDashboardSearch
    v-model:search-term="term"
    :groups="groups"
    :loading="searching"
    :search-delay="0"
    :placeholder="t('nav.search.placeholder')"
    :color-mode="false"
    :ui="{ itemDescription: 'whitespace-normal line-clamp-2' }"
  >
    <template #empty>
      {{ searching ? t('nav.search.searching') : failed ? t('nav.search.failed') : t('nav.search.noMatches', { query: term.trim() }) }}
    </template>
    <template
      v-if="failed && groups.some(g => g.items?.length)"
      #footer
    >
      <p class="flex items-center gap-1.5 px-1.5 py-1 text-sm text-toned">
        <UIcon
          name="i-lucide-triangle-alert"
          class="size-4 shrink-0 text-warning"
        />
        {{ t('nav.search.failed') }}
      </p>
    </template>
  </UDashboardSearch>
</template>
