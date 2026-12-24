import type es from '../es/share'

export default {
  action: 'Share',
  dialog: {
    treeTitle: 'Share the tree of {name}',
    personTitle: 'Share the page of {name}',
    description: 'Whoever has the link can see it without signing in, but cannot change anything. It always shows the current data, and you can withdraw it at any time.',
    treeScope: 'It shows the people in the tree as you have it now, with their dates and places. Generations: {up} up and {down} down.',
    personScope: 'It shows their details, events, family, other names and sources. Research tasks are not included.',
    includeLiving: 'Show living people',
    includeLivingHelp: 'Otherwise they appear as "Private". People count as living when marked "Living", or when born in the last hundred years with no death or burial on record.',
    includeMedia: 'Include photos and documents',
    includePhotos: 'Include photos',
    includeMediaHelp: 'Except those that have to do with a living person.',
    includeNotes: 'Include notes',
    livingBlocked: '{name} counts as a living person. To share their page, turn on "Show living people".',
    create: 'Create link',
    created: 'Link created',
    createFailed: 'Could not create the link'
  },
  links: {
    title: 'Shared links',
    description: 'What anyone with the link can see without signing in. Create them from the tree and from each person\'s page.',
    empty: 'Nothing is shared.',
    active: 'Active links',
    treeOf: 'Tree of {name}',
    personOf: 'Page of {name}',
    generations: '{up} ↑ {down} ↓',
    withLiving: 'with living people',
    withoutLiving: 'living people hidden',
    withMedia: 'with photos and documents',
    withPhotos: 'with photos',
    withNotes: 'with notes',
    copy: 'Copy link',
    copied: 'Link copied',
    copyFailed: 'Could not copy the link',
    withdraw: 'Withdraw link',
    withdrawTitle: 'Withdraw this link?',
    withdrawDescription: 'It will stop working for everyone who has it.',
    withdrawn: 'Link withdrawn',
    withdrawAll: 'Withdraw all',
    withdrawAllTitle: 'Withdraw all links?',
    withdrawAllDescription: 'There is {n} active link. It will stop working for everyone who has it. | There are {n} active links. They will stop working for everyone who has them.',
    allWithdrawn: 'Links withdrawn'
  },
  page: {
    tree: 'Family tree',
    readOnly: 'Shared with you · read-only',
    backToStart: 'Back to the start',
    goneTitle: 'This link no longer works',
    goneDescription: 'It may have been withdrawn. Ask whoever sent it to you for another one.'
  }
} satisfies typeof es
