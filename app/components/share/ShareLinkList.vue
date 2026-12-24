<script setup lang="ts">
import type { ShareLink } from '#shared/types/api'

/** Share links with what each one shows, to copy, open or withdraw them. */
const props = defineProps<{
  links: ShareLink[]
  /** Say which tree or person each link is of. */
  named?: boolean
}>()

const { deleteLink } = useShareLinks()
const router = useRouter()
const notify = useNotify()
const confirm = useConfirm()
const { t, locale } = useI18n()

const items = computed(() => props.links.map(link => ({
  link,
  url: new URL(router.resolve({ path: `/share/${link.token}` }).href, window.location.href).href,
  name: t(link.kind === 'tree' ? 'share.links.treeOf' : 'share.links.personOf', { name: link.personName }),
  details: [
    new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(link.createdAt)),
    link.kind === 'tree' && t('share.links.generations', { up: link.up, down: link.down }),
    t(link.includeLiving ? 'share.links.withLiving' : 'share.links.withoutLiving'),
    link.includeMedia && t(link.kind === 'tree' ? 'share.links.withPhotos' : 'share.links.withMedia'),
    link.includeNotes && t('share.links.withNotes')
  ].filter(Boolean).join(' · ')
})))

async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    notify.success(t('share.links.copied'))
  } catch (error) {
    notify.error(error, t('share.links.copyFailed'))
  }
}

async function withdraw(id: string) {
  if (!await confirm({
    title: t('share.links.withdrawTitle'),
    description: t('share.links.withdrawDescription'),
    confirmLabel: t('share.links.withdraw')
  })) return
  try {
    await deleteLink(id)
    notify.success(t('share.links.withdrawn'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}
</script>

<template>
  <ul class="divide-y divide-default">
    <li
      v-for="item in items"
      :key="item.link.id"
      class="space-y-1.5 py-3 first:pt-0 last:pb-0"
    >
      <p
        v-if="props.named"
        class="font-display text-[1.05rem] text-highlighted"
      >
        {{ item.name }}
      </p>
      <div class="flex items-center gap-1">
        <UInput
          :model-value="item.url"
          readonly
          class="min-w-0 flex-1"
          :ui="{ base: 'font-mono text-xs' }"
          :aria-label="item.name"
          @focus="(event: FocusEvent) => (event.target as HTMLInputElement).select()"
        />
        <UButton
          icon="i-lucide-copy"
          color="neutral"
          variant="outline"
          :aria-label="t('share.links.copy')"
          @click="copy(item.url)"
        />
        <UButton
          :to="item.url"
          external
          target="_blank"
          icon="i-lucide-external-link"
          color="neutral"
          variant="ghost"
          :aria-label="t('common.open')"
        />
        <UButton
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          :aria-label="t('share.links.withdraw')"
          @click="withdraw(item.link.id)"
        />
      </div>
      <p class="text-xs text-muted">
        {{ item.details }}
      </p>
    </li>
  </ul>
</template>
