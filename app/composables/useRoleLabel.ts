import type { ParticipantRole, Sex } from '#shared/constants/domain'
import { enumLabel } from '#shared/utils/labels'

/** Returns a function that names the role someone had in an event: «Madrina» when the sex is known. */
export function useRoleLabel() {
  const { t } = useI18n()
  return (role: ParticipantRole, sex: Sex): string => {
    if (role === 'godparent' && sex === 'female') return t('events.timeline.godmother')
    if (role === 'godparent' && sex === 'male') return t('events.timeline.godfather')
    return enumLabel('participantRole', role)
  }
}
