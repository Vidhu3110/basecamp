export const SEARCH_TYPE_META = {
  note:     { label: 'Note',     page: 'notes' },
  hld:      { label: 'Design',   page: 'hld' },
  leetcode: { label: 'LeetCode', page: 'leetcode' },
  flashcard: { label: 'Flashcard', page: 'flashcards' },
  pattern: { label: 'Pattern', page: 'patterns' },
  bookmark: { label: 'Bookmark', page: 'bookmarks' },
  job:      { label: 'Job',      page: 'jobs' },
  resume:   { label: 'Resume',   page: 'resume' },
  editor:   { label: 'Code',     page: 'editor' },
  draw:     { label: 'Drawing',  page: 'draw' },
}

export function resolveSearchTarget(result) {
  const meta = SEARCH_TYPE_META[result.type]
  return { page: meta?.page || 'notes', itemId: result.id }
}