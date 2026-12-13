declare module 'h3' {
  interface H3EventContext {
    /** Clerk user id of the allowed user, set by server/middleware/02.access.ts. */
    userId?: string
  }
}

export {}
