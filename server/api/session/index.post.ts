import { signInSchema } from '#shared/utils/schemas'
import { attemptSignIn } from '~~/server/services/sign-in'

/** Signs in with the password. Public. With Clerk there is no password, even if one is set. */
export default defineEventHandler(async (event) => {
  if (signInMode() !== 'password') throw appError(404, 'notAvailable')
  const settings = passwordSettings()
  if (!settings) throw appError(500, 'signInNotSetUp', { password: MIN_PASSWORD_LENGTH, secret: MIN_SECRET_LENGTH })
  const { password } = await readValidated(event, signInSchema)
  await attemptSignIn(await useDb(), clientAddress(event), isPassword(password, settings))
  await openSession(event, settings)
  return { signedIn: true }
})
