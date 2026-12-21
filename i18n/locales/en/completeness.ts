import type es from '../es/completeness'

export default {
  title: 'To fill in',
  hideSkipped: 'Hide skipped',
  showSkipped: 'Skipped · {n}',
  empty: 'Once you add people, you will see here which details they are missing.',
  overall: 'Tree completeness',
  percent: '{n}%',
  percentSign: '%',
  progress: '{done} of {total} details',
  skippedCount: '{n} skipped',
  addItem: 'Add {item} for {name}',
  skipItem: 'Skip {item} for {name}',
  restoreItem: 'Restore {item} for {name}',
  skipHint: 'Skip: I don’t know it or won’t research it',
  restoreHint: 'Suggest it again',
  skipped: 'Skipped: {item} for {name}',
  undo: 'Undo',
  restoreFailed: 'Could not restore',
  skipFailed: 'Could not skip',
  allDone: 'Nothing left to fill in.',
  showMore: 'Show more · {n} person | Show more · {n} people',
  skippedHeading: 'Skipped'
} satisfies typeof es
