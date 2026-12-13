/** Tells the client how to upload: straight to Vercel Blob, or to the local development endpoint. */
export default defineEventHandler(() => ({ mode: storageMode() }))
