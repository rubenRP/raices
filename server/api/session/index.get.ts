/** Whether this browser is signed in with the password. Public: the sign-in page asks. */
export default defineEventHandler(async event => ({
  signedIn: signInMode() === 'password' && await hasSession(event, passwordSettings())
}))
