<script setup lang="ts">
/** Signs in with the server's password, on copies without Clerk. */
const { t } = useI18n()
const errorMessage = useErrorMessage()
const session = usePasswordSession()

const password = ref('')
const message = ref('')
const sending = ref(false)

async function signIn() {
  sending.value = true
  message.value = ''
  try {
    await $fetch('/api/session', { method: 'POST', body: { password: password.value } })
    session.value = true
    await navigateTo('/')
  } catch (error) {
    message.value = errorMessage(error)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <UCard>
    <form
      class="space-y-4"
      @submit.prevent="signIn"
    >
      <UFormField
        :label="t('auth.password')"
        :error="message || undefined"
      >
        <UInput
          v-model="password"
          type="password"
          name="password"
          autocomplete="current-password"
          size="lg"
          class="w-full"
          required
          autofocus
        />
      </UFormField>
      <UButton
        type="submit"
        size="lg"
        block
        :label="t('auth.signIn')"
        :loading="sending"
      />
    </form>
  </UCard>
</template>
