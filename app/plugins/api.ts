/**
 * `$api`: $fetch for our own /api routes. A 401 sends the user to /login and a 403 to /no-access.
 */
export default defineNuxtPlugin(() => {
  const session = usePasswordSession()
  const api = $fetch.create({
    onResponseError({ response }) {
      if (response.status === 401) {
        // It has expired, or the password has changed: /login would send them back otherwise.
        session.value = false
        void navigateTo('/login')
      } else if (response.status === 403) void navigateTo('/no-access')
    }
  })
  return { provide: { api } }
})
