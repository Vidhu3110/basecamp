import {
  Sparkles, FileText, Layers, Boxes, Code2, Terminal, Briefcase, PenLine, Bookmark, UserCircle,
  Layers2, GitBranch,
} from 'lucide-react'

export const PAGE_META = {
  home:      { label: 'Home',              icon: Sparkles },
  notes:     { label: 'Notes',             icon: FileText },
  hld:       { label: 'HLD',               icon: Layers },
  lld:       { label: 'LLD',               icon: Boxes },
  leetcode:  { label: 'LeetCode',          icon: Code2 },
  patterns:  { label: 'Patterns',          icon: GitBranch },
  flashcards:{ label: 'Flashcards',        icon: Layers2 },
  editor:    { label: 'Code Editor',       icon: Terminal },
  bookmarks: { label: 'Bookmarks',         icon: Bookmark },
  jobs:      { label: 'Job Tracker',       icon: Briefcase },
  resume:    { label: 'Resumes',           icon: UserCircle },
  draw:      { label: 'Drawing',           icon: PenLine },
}

export const NAV_ITEMS = Object.entries(PAGE_META).map(([id, meta]) => ({ id, ...meta }))