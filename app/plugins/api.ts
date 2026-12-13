/**
 * `$api`: $fetch for our own /api routes. A 401 sends the user to /login and a 403 to /sin-acceso.
 */
export default defineNuxtPlugin(() => {
  const api = $fetch.create({
    onResponseError({ response }) {
      if (response.status === 401) void navigateTo('/login')
      else if (response.status === 403) void navigateTo('/sin-acceso')
    }
  })
  return { provide: { api } }
})
