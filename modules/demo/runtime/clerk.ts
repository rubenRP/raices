import { ref, shallowRef } from 'vue'

/** Stand-ins for what the app names of Clerk, which the demo never calls. */
export const useAuth = () => ({ isLoaded: ref(true), isSignedIn: ref(true) })
export const useClerk = () => shallowRef(null)
export const updateClerkOptions = (_options: unknown) => {}
export default () => {}
