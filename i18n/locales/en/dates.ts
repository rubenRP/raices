import type es from '../es/dates'

export default {
  placeholder: 'E.g. 12 Mar 1890, about 1750, before 1730',
  notUnderstood: 'I don’t understand that date. Try “1890”, “March 1890”, “abt. 1750” or “between 1715 and 1720”.',
  willSaveAs: 'It will be saved as: {date}',
  hint: 'Approximate dates work too: about, before, after, between… and…'
} satisfies typeof es
