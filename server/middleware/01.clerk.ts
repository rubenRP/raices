import { clerkMiddleware } from '@clerk/nuxt/server'

// Registered here (with `skipServerMiddleware` in nuxt.config) so it runs before 02.access.ts.
export default clerkMiddleware()
