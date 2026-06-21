import {
  LayoutDashboard, Code2, BookMarked, Layers, Mic, Flag, NotebookText, ClipboardList,
} from 'lucide-react'

export const HUB_TABS = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'leetcode', label: 'LeetCode', shortLabel: 'LC', icon: Code2 },
  { id: 'flashcards', label: 'Flashcards', shortLabel: 'Cards', icon: BookMarked },
  { id: 'hld', label: 'System Design', shortLabel: 'Design', icon: Layers },
  { id: 'interview', label: 'Mock Interview', shortLabel: 'Mock', icon: Mic },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', icon: Flag },
  { id: 'dsa-topics', label: 'DSA Topics', shortLabel: 'DSA', icon: NotebookText },
  { id: 'checklist', label: 'Checklist', shortLabel: 'List', icon: ClipboardList },
]

export const PREP_PAGE_TO_TAB = {
  leetcode: 'leetcode',
  flashcards: 'flashcards',
  hld: 'hld',
  interview: 'interview',
  goals: 'goals',
  'dsa-topics': 'dsa-topics',
  prep: 'checklist',
  'prep-hub': 'overview',
}

export const PREP_PAGE_IDS = new Set(Object.keys(PREP_PAGE_TO_TAB).filter(k => k !== 'prep-hub'))

export function getHubTabLabel(tabId) {
  return HUB_TABS.find(t => t.id === tabId)?.label || 'Interview Hub'
}