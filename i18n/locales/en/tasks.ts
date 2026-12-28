import type es from '../es/tasks'

export default {
  title: 'Research tasks',
  newTask: 'New task',
  editTask: 'Edit task',
  anyPerson: 'Any person',
  searchPlaceholder: 'Search the tasks…',
  clearFilters: 'Clear filters',
  important: 'Important',
  overdue: '1 overdue | {n} overdue',
  noMatches: 'No open task matches.',
  noneOpen: 'You have no open tasks.',
  groups: {
    todo: 'To do',
    waiting: 'Waiting for a reply',
    closed: 'Closed ({n})'
  },
  marked: {
    todo: 'Back in “To do”',
    waiting: 'Waiting for a reply',
    done: 'Task done',
    cancelled: 'Task dropped'
  },
  addResult: 'Add the result',
  undo: 'Undo',
  deleteTitle: 'Delete this task?',
  deleted: 'Task deleted',
  saved: 'Task saved',
  emptyTitle: 'You have no pending tasks',
  emptyDescription: 'Note here what you need to request, look up or check. Some ideas to get started:',
  addSuggested: 'Add these tasks',
  createAnother: 'Create another',
  suggestedAdded: 'Tasks added',
  suggested: {
    certificates: {
      title: 'Order the great-grandparents’ birth certificates',
      details: 'From the vital records office of the state or county where they were born. Late 19th-century records often name the parents as well.'
    },
    archive: {
      title: 'Call the diocesan archive',
      details: 'Confirm opening hours, appointments and fees, and whether they search the parish registers on request (baptisms, marriages and burials).'
    },
    survey: {
      title: 'Find the family in the census returns',
      details: 'Start with the most recent census they appear in and work backwards, one census at a time.'
    }
  },
  row: {
    markDone: 'Mark “{title}” as done',
    markTodo: 'Reopen “{title}”',
    backToTodo: 'Back to “To do”',
    waiting: 'Waiting for a reply',
    discard: 'Drop',
    discarded: 'Dropped',
    reopen: 'Reopen',
    overdueOn: 'Overdue: {date}'
  },
  form: {
    what: 'What needs doing',
    whatPlaceholder: 'Order the birth certificate of…',
    details: 'Details',
    dueDate: 'Due date',
    more: 'More options',
    noRepository: 'None',
    noRepositories: 'Add archives in Sources → Archives',
    result: 'Result',
    resultHelp: 'What you found, or why you dropped it.',
    save: 'Save task',
    create: 'Create task'
  }
} satisfies typeof es
