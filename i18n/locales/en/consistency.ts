import type es from '../es/consistency'

export default {
  title: 'Facts that don’t add up',
  allRight: 'No warnings left.',
  showDismissed: 'Dismissed · {n}',
  hideDismissed: 'Hide dismissed',
  dismissedHeading: 'Dismissed',
  showMore: 'Show more · {n} person | Show more · {n} people',
  dismissHint: 'It is right: don’t warn again',
  dismissItem: 'It is right: dismiss the warning about {name}',
  restoreHint: 'Warn again',
  restoreItem: 'Warn again about {name}',
  editHint: 'Edit the event',
  editItem: 'Edit {event} of {name}',
  dismissed: 'Warning dismissed',
  undo: 'Undo',
  dismissFailed: 'Could not dismiss',
  restoreFailed: 'Could not restore',
  fact: '{event} ({date})',
  child: { male: 'son', female: 'daughter', unknown: 'child' },
  sibling: { male: 'brother', female: 'sister', unknown: 'sibling' },
  messages: {
    beforeBirth: '{Event}, before their {against}',
    afterDeath: '{Event}, after their {against}',
    burialBeforeDeath: '{Event}, before their {against}',
    bornAfterChild: '{Event}, after the {against} of their {child} {name}',
    childAfterDeath: '{Event}, before the {against} of their {child} {name}',
    childAfterFathersDeath: '{Event}, more than nine months before the {against} of their {child} {name}',
    livingWithDeath: 'Marked as “Living”, but with a {event} on record',
    futureDate: '{Event}, in the future',
    parentTooYoung: 'At most {n} year old at the {against} of their {child} {name} | At most {n} years old at the {against} of their {child} {name}',
    parentTooOld: 'At least {n} year old at the {against} of their {child} {name} | At least {n} years old at the {against} of their {child} {name}',
    siblingsTooClose: '{Event}, less than eight months after the {against} of their {sibling} {name}',
    marriedTooYoung: 'At most {n} year old at their {event} | At most {n} years old at their {event}',
    diedTooOld: 'Would have lived at least {n} year, until their {event} | Would have lived at least {n} years, until their {event}',
    livingTooOld: 'Marked as “Living”, but would be at least {n} year old | Marked as “Living”, but would be at least {n} years old'
  }
} satisfies typeof es
