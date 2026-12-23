import { ref, shallowRef } from 'vue'

/** Stand-ins for what the app uses of Clerk: in the demo everyone is signed in. */
export const useAuth = () => ({ isLoaded: ref(true), isSignedIn: ref(true) })
export const useClerk = () => shallowRef(null)
export const updateClerkOptions = (_options: unknown) => {}
