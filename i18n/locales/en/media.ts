import type es from '../es/media'

export default {
  all: 'All',
  searchPlaceholder: 'Search by title, description, place or linked person…',
  emptyTitle: 'No documents or photos yet',
  emptyDescription: 'Upload family photos, scans of baptism records, civil registry certificates or any other document. You can then link them to each person.',
  uploadFirst: 'Upload the first one',
  noMatches: 'No files match.',
  upload: {
    heading: 'Upload documents or photos',
    dropLabel: 'Drop the files here',
    dropDescription: 'Photos, scans of records and certificates, PDFs…',
    kindHelp: 'Leave it empty and I’ll work it out from the file.',
    automatic: 'Automatic',
    titlePlaceholder: 'Automatic (“Photo of …”)',
    dateLabel: 'Date of the document or photo',
    progress: 'Uploading {current} of {total}…',
    submitMany: 'Upload {n} files',
    allDuplicates: 'That file was already uploaded: I’ve linked it | Those files were already uploaded: I’ve linked them',
    uploaded: 'File uploaded | {n} files uploaded',
    duplicatesLinked: '{n} was already uploaded and has been linked | {n} were already uploaded and have been linked',
    failed: 'Could not upload'
  },
  detail: {
    file: 'File',
    pdf: 'PDF',
    image: '{format} image',
    noPreview: 'There is no preview for this type of file.',
    saved: 'Changes saved',
    linkedWith: 'Linked to',
    noLinks: 'This file is not linked to any person or source.',
    useAsPortraitOf: 'Use as the photo of {name}',
    useAsPortrait: 'Use as profile photo',
    portraitSet: 'This is now the photo of {name}',
    removeLink: 'Remove link',
    removeLinkFailed: 'Could not remove the link',
    link: 'Link',
    linkFailed: 'Could not link',
    deleteTitle: 'Delete “{title}”?',
    deleteDescription: 'The file and its links will be deleted. This cannot be undone.',
    deleted: 'File deleted',
    deleteFile: 'Delete file'
  },
  tags: {
    start: 'Tag people',
    hint: 'Drag a square over someone’s face, or click a square to change it. If this is their profile photo, only that square will show.',
    surface: 'Photo to tag. Enter places a square, the arrows move it, and plus and minus change its size.',
    who: 'Who is it?',
    edit: 'Change the square of {name}',
    remove: 'Remove square',
    done: 'Done'
  }
} satisfies typeof es
