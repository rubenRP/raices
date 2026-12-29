declare module 'h3' {
  interface H3EventContext {
    /** Who is signed in, set by server/middleware/02.access.ts: a Clerk user id, or `owner` with the password. */
    userId?: string
  }
}

export {}
