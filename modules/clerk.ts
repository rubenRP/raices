import { defineNuxtModule, installModule } from '@nuxt/kit'

/**
 * Clerk, for the copies that sign in with it. Which ones do is only known when the app starts, by
 * its publishable key, and its plugin complains without one: app/plugins/clerk.ts runs it instead.
 */
export default defineNuxtModule({
  meta: { name: 'raices-clerk' },
  async setup(_options, nuxt) {
    // The public demo has no sign-in: modules/demo has stand-ins for what the app uses of Clerk.
    if (process.env.RAICES_DEMO === 'true') return

    await installModule('@clerk/nuxt', {
      signInUrl: '/login',
      signUpUrl: '/login',
      signInFallbackRedirectUrl: '/',
      signUpFallbackRedirectUrl: '/',
      skipServerMiddleware: true
    })

    const sources = nuxt.options.plugins.map(plugin => typeof plugin === 'string' ? plugin : plugin.src)
    const index = sources.findIndex(src => src.includes('@clerk/nuxt'))
    if (index < 0) throw new Error('@clerk/nuxt no longer adds the plugin that modules/clerk.ts takes over')
    nuxt.options.plugins.splice(index, 1)
    nuxt.options.alias['#clerk-plugin'] = sources[index]!
  }
})
