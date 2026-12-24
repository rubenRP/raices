<script setup lang="ts">
import { isLocale, LOCALE_NAMES, LOCALES } from '#shared/utils/locale'

const { settings, defaultCountry, saveSettings, setHomePerson } = useAppSettings()
const notify = useNotify()
const { t, locale } = useI18n()
const switchLocale = useSwitchLocale()
const devBypass = import.meta.dev && useRuntimeConfig().public.devAuthBypass

// Each language is named in itself, so it can be found whatever the current one.
const languageItems = LOCALES.map(value => ({ value, label: LOCALE_NAMES[value] }))
const language = computed({
  get: () => locale.value,
  set: (value: string) => {
    if (isLocale(value) && value !== locale.value) void switchLocale(value)
  }
})

const country = ref(defaultCountry.value)
watch(defaultCountry, (value) => {
  country.value = value
})
const savingCountry = ref(false)
async function saveCountry() {
  savingCountry.value = true
  try {
    await saveSettings({ defaultCountry: country.value.trim() })
    notify.success(t('settings.defaultCountry.updated'))
  } catch (error) {
    notify.error(error)
  } finally {
    savingCountry.value = false
  }
}

const { links: shareLinks, deleteAllLinks } = useShareLinks()
const confirm = useConfirm()
async function withdrawAllLinks() {
  if (!await confirm({
    title: t('share.links.withdrawAllTitle'),
    description: t('share.links.withdrawAllDescription', shareLinks.value.length),
    confirmLabel: t('share.links.withdrawAll')
  })) return
  try {
    await deleteAllLinks()
    notify.success(t('share.links.allWithdrawn'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

const includeLiving = ref(false)
const gedcomUrl = computed(() => `/api/gedcom/export${includeLiving.value ? '?living=1' : ''}`)
const importOpen = ref(false)

const homePersonId = computed({
  get: () => settings.value.homePersonId,
  set: (value: string | null | undefined) => {
    setHomePerson(value ?? null)
      .then(() => notify.success(t('settings.rootPerson.updated')))
      .catch(error => notify.error(error))
  }
})
</script>

<template>
  <AppPage
    id="settings"
    :title="t('nav.settings')"
  >
    <div class="mx-auto w-full max-w-2xl space-y-6">
      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.rootPerson.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('settings.rootPerson.description') }}
          </p>
        </template>
        <PersonPicker v-model="homePersonId" />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.language.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('settings.language.description') }}
          </p>
        </template>
        <URadioGroup
          v-model="language"
          :items="languageItems"
          orientation="horizontal"
          :aria-label="t('settings.language.title')"
        />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.defaultCountry.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('settings.defaultCountry.description') }}
          </p>
        </template>
        <form
          class="flex flex-wrap gap-2"
          @submit.prevent="saveCountry"
        >
          <UInput
            v-model="country"
            :placeholder="t('settings.defaultCountry.placeholder')"
            :aria-label="t('settings.defaultCountry.title')"
            class="min-w-48 flex-1"
          />
          <UButton
            type="submit"
            :label="t('common.save')"
            :loading="savingCountry"
            :disabled="country.trim() === defaultCountry"
            color="neutral"
            variant="outline"
          />
        </form>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-4">
            <h2 class="text-lg font-semibold text-highlighted">
              {{ t('share.links.title') }}
              <span
                v-if="shareLinks.length"
                class="font-mono text-sm font-normal text-muted"
              >· {{ shareLinks.length }}</span>
            </h2>
            <UButton
              v-if="shareLinks.length"
              size="sm"
              color="neutral"
              variant="outline"
              icon="i-lucide-trash-2"
              :label="t('share.links.withdrawAll')"
              @click="withdrawAllLinks"
            />
          </div>
          <p class="text-sm text-muted">
            {{ t('share.links.description') }}
          </p>
        </template>
        <ShareLinkList
          v-if="shareLinks.length"
          :links="shareLinks"
          named
        />
        <p
          v-else
          class="text-sm text-dimmed"
        >
          {{ t('share.links.empty') }}
        </p>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.backup.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('settings.backup.description') }}
          </p>
        </template>
        <UButton
          href="/api/export"
          external
          download
          icon="i-lucide-download"
          :label="t('settings.backup.download')"
          color="neutral"
          variant="outline"
        />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.gedcom.title') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('settings.gedcom.description') }}
          </p>
        </template>
        <div class="space-y-5">
          <div class="space-y-3">
            <USwitch
              v-model="includeLiving"
              :label="t('settings.gedcom.includeLiving')"
              :description="t('settings.gedcom.includeLivingHelp')"
            />
            <UButton
              :href="gedcomUrl"
              external
              download
              icon="i-lucide-download"
              :label="t('settings.gedcom.export')"
              color="neutral"
              variant="outline"
            />
          </div>
          <USeparator />
          <div class="flex flex-wrap items-center justify-between gap-4">
            <p class="text-sm text-muted">
              {{ t('settings.gedcom.importHelp') }}
            </p>
            <UButton
              icon="i-lucide-file-input"
              :label="t('settings.gedcom.import')"
              color="neutral"
              variant="outline"
              @click="importOpen = true"
            />
          </div>
        </div>
        <GedcomImportModal v-model:open="importOpen" />
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-lg font-semibold text-highlighted">
            {{ t('settings.account.title') }}
          </h2>
        </template>
        <div class="flex items-center justify-between gap-4">
          <p class="text-sm text-muted">
            {{ t('settings.account.description') }}
          </p>
          <ClientOnly>
            <SignOutButton
              v-if="!devBypass"
              redirect-url="/login"
            >
              <UButton
                icon="i-lucide-log-out"
                :label="t('settings.account.signOut')"
                color="neutral"
                variant="outline"
              />
            </SignOutButton>
          </ClientOnly>
        </div>
      </UCard>
    </div>
  </AppPage>
</template>
