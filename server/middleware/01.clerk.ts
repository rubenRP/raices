import { clerkMiddleware } from '@clerk/nuxt/server'

const clerk = clerkMiddleware()

// Registered here (with `skipServerMiddleware` in modules/clerk.ts) so it runs before 02.access.ts,
// and only when people sign in with Clerk.
export default defineEventHandler((event) => {
  // @clerk/nuxt bundles its own h3 types; the event is the same object at runtime.
  if (signInMode() === 'clerk') return clerk(event as never)
})
