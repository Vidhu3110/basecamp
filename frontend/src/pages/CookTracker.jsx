import { useState, useEffect, useRef, useMemo } from 'react'
import { useToast } from '../components/Toast'
import { api } from '../utils/api'
import { 
  Users, Copy, Share2, Plus, Edit2, Check, X, Sparkles, CookingPot,
  ArrowRight, Calendar, AlertTriangle, Info, ListFilter,
  DollarSign, Landmark, UserCheck, Flame, ArrowUpRight, ArrowDownRight,
  TrendingDown, TrendingUp, CheckCircle, ChevronDown, ChevronRight, HelpCircle,
  ShoppingCart, MessageSquare, Trash2, Send
} from 'lucide-react'

// Obsidian Kitchen Design Palette Style Injector
const ObsidianStyle = () => (
  <style>{`
    .cook-tracker-wrapper {
      --bg-base: transparent;
      --bg-surface: var(--card);
      --bg-elevated: var(--glass-hover);
      --border: var(--border);
      --text-primary: var(--text);
      --text-muted: var(--text-muted);

      --accent-gold: #b58920;
      --accent-gold-rgb: 181, 137, 32;
      --accent-red: #d32f2f;
      --accent-red-rgb: 211, 47, 47;
      --accent-green: #2e7d32;
      --accent-green-rgb: 46, 125, 50;
      --accent-blue: #1976d2;
      --accent-blue-rgb: 25, 118, 210;
      --accent-purple: #7b1fa2;
      --accent-purple-rgb: 123, 31, 162;
    }

    /* Scope for dark themes */
    .dark .cook-tracker-wrapper,
    .black-cat-theme .cook-tracker-wrapper,
    .theme-cyberpunk .cook-tracker-wrapper,
    .theme-sunset .cook-tracker-wrapper,
    .theme-forest .cook-tracker-wrapper,
    .theme-sage-dark .cook-tracker-wrapper,
    .theme-frost-dark .cook-tracker-wrapper,
    .theme-lavender-dark .cook-tracker-wrapper,
    .theme-sakura-dark .cook-tracker-wrapper {
      --bg-base: #0A0A0F;
      --bg-surface: #111118;
      --bg-elevated: #1A1A24;
      --accent-gold: #E8B84B;
      --accent-gold-rgb: 232, 184, 75;
      --accent-red: #E85454;
      --accent-red-rgb: 232, 84, 84;
      --accent-green: #4BE8A0;
      --accent-green-rgb: 75, 232, 160;
      --accent-blue: #4B9EE8;
      --accent-blue-rgb: 75, 158, 232;
      --accent-purple: #9B4BE8;
      --accent-purple-rgb: 155, 75, 232;
      --text-primary: #F0EEE8;
      --text-muted: #6B6B7A;
      --border: #1E1E2E;
    }

    .obsidian-font-display {
      font-family: 'Playfair Display', serif;
    }
    .obsidian-font-mono {
      font-family: 'DM Mono', monospace;
    }
    .obsidian-font-sans {
      font-family: 'Outfit', sans-serif;
    }

    .obsidian-glass-card {
      backdrop-filter: blur(12px);
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .obsidian-glass-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
      border-color: var(--accent-gold);
    }

    .dark .obsidian-glass-card,
    .black-cat-theme .obsidian-glass-card,
    .theme-cyberpunk .obsidian-glass-card,
    .theme-sunset .obsidian-glass-card,
    .theme-forest .obsidian-glass-card,
    .theme-sage-dark .obsidian-glass-card,
    .theme-frost-dark .obsidian-glass-card,
    .theme-lavender-dark .obsidian-glass-card,
    .theme-sakura-dark .obsidian-glass-card {
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.35);
    }
    .dark .obsidian-glass-card:hover,
    .black-cat-theme .obsidian-glass-card:hover,
    .theme-cyberpunk .obsidian-glass-card:hover,
    .theme-sunset .obsidian-glass-card:hover,
    .theme-forest .obsidian-glass-card:hover,
    .theme-sage-dark .obsidian-glass-card:hover,
    .theme-frost-dark .obsidian-glass-card:hover,
    .theme-lavender-dark .obsidian-glass-card:hover,
    .theme-sakura-dark .obsidian-glass-card:hover {
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
    }

    /* Dynamic Badges & Buttons */
    .ct-badge-gold {
      background-color: rgba(var(--accent-gold-rgb), 0.12);
      border: 1px solid rgba(var(--accent-gold-rgb), 0.25);
      color: var(--accent-gold);
    }
    .ct-badge-green {
      background-color: rgba(var(--accent-green-rgb), 0.12);
      border: 1px solid rgba(var(--accent-green-rgb), 0.25);
      color: var(--accent-green);
    }
    .ct-badge-red {
      background-color: rgba(var(--accent-red-rgb), 0.12);
      border: 1px solid rgba(var(--accent-red-rgb), 0.25);
      color: var(--accent-red);
    }
    .ct-badge-blue {
      background-color: rgba(var(--accent-blue-rgb), 0.12);
      border: 1px solid rgba(var(--accent-blue-rgb), 0.25);
      color: var(--accent-blue);
    }
    .ct-badge-purple {
      background-color: rgba(var(--accent-purple-rgb), 0.12);
      border: 1px solid rgba(var(--accent-purple-rgb), 0.25);
      color: var(--accent-purple);
    }

    .ct-btn-gold {
      background-color: rgba(var(--accent-gold-rgb), 0.12);
      border: 1px solid rgba(var(--accent-gold-rgb), 0.25);
      color: var(--accent-gold);
      transition: all 0.2s;
    }
    .ct-btn-gold:hover:not(:disabled) {
      background-color: rgba(var(--accent-gold-rgb), 0.22);
    }
    .ct-btn-green {
      background-color: rgba(var(--accent-green-rgb), 0.12);
      border: 1px solid rgba(var(--accent-green-rgb), 0.25);
      color: var(--accent-green);
      transition: all 0.2s;
    }
    .ct-btn-green:hover:not(:disabled) {
      background-color: rgba(var(--accent-green-rgb), 0.22);
    }
    .ct-btn-red {
      background-color: rgba(var(--accent-red-rgb), 0.12);
      border: 1px solid rgba(var(--accent-red-rgb), 0.25);
      color: var(--accent-red);
      transition: all 0.2s;
    }
    .ct-btn-red:hover:not(:disabled) {
      background-color: rgba(var(--accent-red-rgb), 0.22);
    }
    .ct-btn-blue {
      background-color: rgba(var(--accent-blue-rgb), 0.12);
      border: 1px solid rgba(var(--accent-blue-rgb), 0.25);
      color: var(--accent-blue);
      transition: all 0.2s;
    }
    .ct-btn-blue:hover:not(:disabled) {
      background-color: rgba(var(--accent-blue-rgb), 0.22);
    }

    /* Attendance grid classes */
    .ct-attendance-present {
      background-color: rgba(var(--accent-green-rgb), 0.12);
      border-color: rgba(var(--accent-green-rgb), 0.25);
      color: var(--accent-green);
    }
    .ct-attendance-absent {
      background-color: rgba(var(--accent-red-rgb), 0.12);
      border-color: rgba(var(--accent-red-rgb), 0.25);
      color: var(--accent-red);
    }
    .ct-attendance-holiday {
      background-color: rgba(var(--accent-gold-rgb), 0.12);
      border-color: rgba(var(--accent-gold-rgb), 0.25);
      color: var(--accent-gold);
    }
    .ct-attendance-off {
      background-color: var(--bg-elevated);
      border-color: var(--border);
      color: var(--text-muted);
    }

    /* List row, hovers and other overlays */
    .ct-row-item {
      background-color: rgba(var(--accent-blue-rgb), 0.02);
      border: 1px solid var(--border);
      transition: background-color 0.2s;
    }
    .ct-row-item:hover {
      background-color: rgba(var(--accent-blue-rgb), 0.05);
    }
    .ct-progress-track {
      background-color: rgba(var(--accent-blue-rgb), 0.06);
    }

    .ct-input {
      width: 100%;
      background-color: var(--bg-elevated);
      border: 1px solid var(--border);
      color: var(--text-primary);
      border-radius: 12px;
      padding: 10px 16px;
      font-size: 14px;
      transition: all 0.2s;
      outline: none;
    }
    .ct-input:focus {
      border-color: var(--accent-gold);
      box-shadow: 0 0 0 3px rgba(var(--accent-gold-rgb), 0.15);
    }

    .ct-select {
      width: 100%;
      background-color: var(--bg-elevated);
      border: 1px solid var(--border);
      color: var(--text-primary);
      border-radius: 12px;
      padding: 10px 16px;
      font-size: 14px;
      outline: none;
      cursor: pointer;
      transition: all 0.2s;
    }
    .ct-select:focus {
      border-color: var(--accent-gold);
    }

    .pulse-green {
      box-shadow: 0 0 0 0 rgba(var(--accent-green-rgb), 0.7);
      animation: pulseGreenAnim 2s infinite;
    }
    @keyframes pulseGreenAnim {
      0% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-green-rgb), 0.7);
      }
      70% {
        transform: scale(1);
        box-shadow: 0 0 0 6px rgba(var(--accent-green-rgb), 0);
      }
      100% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-green-rgb), 0);
      }
    }

    .pulse-blue {
      box-shadow: 0 0 0 0 rgba(var(--accent-blue-rgb), 0.7);
      animation: pulseBlueAnim 2s infinite;
    }
    @keyframes pulseBlueAnim {
      0% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-blue-rgb), 0.7);
      }
      70% {
        transform: scale(1);
        box-shadow: 0 0 0 6px rgba(var(--accent-blue-rgb), 0);
      }
      100% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-blue-rgb), 0);
      }
    }

    .pulse-red {
      box-shadow: 0 0 0 0 rgba(var(--accent-red-rgb), 0.7);
      animation: pulseRedAnim 2s infinite;
    }
    @keyframes pulseRedAnim {
      0% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-red-rgb), 0.7);
      }
      70% {
        transform: scale(1);
        box-shadow: 0 0 0 6px rgba(var(--accent-red-rgb), 0);
      }
      100% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(var(--accent-red-rgb), 0);
      }
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(16px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    .fade-slide-up {
      animation: fadeInUp 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    /* Scrollbar */
    .custom-scroll::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    .custom-scroll::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-scroll::-webkit-scrollbar-thumb {
      background: rgba(var(--accent-blue-rgb), 0.12);
      border-radius: 4px;
    }
    .custom-scroll::-webkit-scrollbar-thumb:hover {
      background: rgba(var(--accent-blue-rgb), 0.24);
    }
  `}</style>
)

const GrainOverlay = () => (
  <svg className="fixed inset-0 w-full h-full pointer-events-none opacity-[0.015] z-50">
    <filter id="grainy">
      <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="0 0 0 0 0   0 0 0 0 0   0 0 0 0 0  0 0 0 0.07 0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#grainy)" />
  </svg>
)

// Helper to format date relative
const getRelativeTimeLabel = (dateString) => {
  if (!dateString) return ''
  try {
    const diffMs = Date.now() - new Date(dateString).getTime()
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1) return 'just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return new Date(dateString).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch (_) {
    return dateString
  }
}

export default function CookTracker() {
  const toast = useToast()

  // --- Household Identity & Device token ---
  const [householdId, setHouseholdId] = useState(() => parseInt(localStorage.getItem('cook_tracker_household_id')) || null)
  const [householdCode, setHouseholdCode] = useState(() => localStorage.getItem('cook_tracker_household_code') || '')
  const [memberName, setMemberName] = useState(() => localStorage.getItem('cook_tracker_member_name') || '')
  const [deviceToken] = useState(() => {
    let tok = localStorage.getItem('cook_tracker_device_token')
    if (!tok) {
      tok = 'dev_' + Math.random().toString(36).substring(2, 11) + Date.now().toString(36)
      localStorage.setItem('cook_tracker_device_token', tok)
    }
    return tok
  })

  // Modals / Registration flows
  const [showSetupModal, setShowSetupModal] = useState(!householdId)
  const [setupMode, setSetupMode] = useState('create') // 'create' | 'join'
  const [formName, setFormName] = useState(memberName)
  const [formCode, setFormCode] = useState('')

  // State data fetched from backend
  const [members, setMembers] = useState([])
  const [profile, setProfile] = useState({ name: '', monthly_salary: 0, join_date: '' })
  const [payments, setPayments] = useState([])
  const [loans, setLoans] = useState([])
  const [attendance, setAttendance] = useState([])
  const [inventory, setInventory] = useState([])
  const [weightLogs, setWeightLogs] = useState([])

  // UI Interactions
  const [activeSection, setActiveSection] = useState('overview')
  const [editSalaryMode, setEditSalaryMode] = useState(false)
  const [editSalaryVal, setEditSalaryVal] = useState('')
  const [editNameVal, setEditNameVal] = useState('')
  const [editJoinDateVal, setEditJoinDateVal] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('PENDING') // PAID | PENDING | OVERDUE

  // New Modals/Forms
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0])
  const [paymentStatusSelect, setPaymentStatusSelect] = useState('PAID')

  const [showLoanModal, setShowLoanModal] = useState(false)
  const [loanAmountTaken, setLoanAmountTaken] = useState('')
  const [loanAmountRepaid, setLoanAmountRepaid] = useState('')
  const [loanDate, setLoanDate] = useState(new Date().toISOString().split('T')[0])

  const [showInvModal, setShowInvModal] = useState(false)
  const [invItemName, setInvItemName] = useState('')
  const [invQtyBought, setInvQtyBought] = useState('')
  const [invUnit, setInvUnit] = useState('kg')
  const [invDateAdded, setInvDateAdded] = useState(new Date().toISOString().split('T')[0])

  const [showWeightModal, setShowWeightModal] = useState(false)
  const [weightItemName, setWeightItemName] = useState('')
  const [weightOpening, setWeightOpening] = useState('')
  const [weightClosing, setWeightClosing] = useState('')
  const [weightUnit, setWeightUnit] = useState('kg')
  const [weightDate, setWeightDate] = useState(new Date().toISOString().split('T')[0])

  // Log usage inline form state
  const [logUsageItemId, setLogUsageItemId] = useState(null)
  const [logUsageQty, setLogUsageQty] = useState('')

  // WebSocket / Sync States
  const wsRef = useRef(null)
  const [wsStatus, setWsStatus] = useState('offline') // 'connecting' | 'online' | 'offline'

  // Shopping List States
  const [shoppingList, setShoppingList] = useState([])
  const [manualItemName, setManualItemName] = useState('')
  const [manualQty, setManualQty] = useState('')
  const [manualUnit, setManualUnit] = useState('kg')
  const [manualNote, setManualNote] = useState('')

  // Unified Check-in / Inventory states
  const [expandedCardId, setExpandedCardId] = useState(null)
  const [lastClosings, setLastClosings] = useState({})
  const [closingInputVal, setClosingInputVal] = useState('')

  // Quick Log FAB states
  const [showQuickLog, setShowQuickLog] = useState(false)
  const [quickLogItemId, setQuickLogItemId] = useState('')
  const [quickLogClosing, setQuickLogClosing] = useState('')
  const [quickLogOpening, setQuickLogOpening] = useState(0)

  // Conversational AI messages
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'assistant',
      content: "What are you in the mood for today?\n(e.g. something light, dal-chawal, spicy, quick 15-min meal...)"
    }
  ])
  const [chatInput, setChatInput] = useState('')

  // AI Panels
  const [aiQuestion, setAiQuestion] = useState('')
  const [aiResponseText, setAiResponseText] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiMode, setAiMode] = useState(null) // 'chat' | 'emi' | 'recipe'

  // Recipes
  const [excludedIngredients, setExcludedIngredients] = useState(new Set())
  const [suggestedRecipes, setSuggestedRecipes] = useState([])
  const [suggestedRecipesRawText, setSuggestedRecipesRawText] = useState('')
  const [expandedRecipeIdx, setExpandedRecipeIdx] = useState(null)
  const [showDidYouCookConfirm, setShowDidYouCookConfirm] = useState(null) // Recipe object

  // --- Fetching Core API data ---
  const fetchData = async (hid) => {
    if (!hid) return
    try {
      const p = await api.getCookProfile(hid)
      const hasProfile = p && Object.keys(p).length > 0
      setProfile(hasProfile ? p : { name: '', monthly_salary: 0, join_date: '' })
      if (hasProfile) {
        setEditNameVal(p.name || '')
        setEditSalaryVal(String(p.monthly_salary || 0))
        setEditJoinDateVal(p.join_date || '')
      } else {
        setEditNameVal('')
        setEditSalaryVal('0')
        setEditJoinDateVal(new Date().toISOString().split('T')[0])
      }

      const pay = await api.getPayments(hid)
      setPayments(pay || [])
      if (pay?.length > 0) {
        setPaymentStatus(pay[0].status)
      } else {
        setPaymentStatus('PENDING')
      }

      const l = await api.getLoans(hid)
      setLoans(l || [])

      const att = await api.getAttendance(hid)
      setAttendance(att || [])

      const inv = await api.getInventory(hid)
      setInventory(inv || [])

      const shop = await api.getShoppingList(hid)
      setShoppingList(shop || [])

      const wt = await api.getWeightLog(hid)
      setWeightLogs(wt || [])

      const mems = await api.getHouseholdMembers(hid)
      setMembers(mems || [])
    } catch (e) {
      console.error('API Load error', e)
    }
  }

  // --- Real-time sync WebSocket ---
  useEffect(() => {
    if (!householdId) return

    fetchData(householdId)

    // Setup polling fallback (every 10s)
    const pollId = setInterval(() => {
      fetchData(householdId)
    }, 10000)

    // Setup WS
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const wsUrl = `${protocol}//${host}/ws/cook-tracker/${householdId}`

    const connectWS = () => {
      setWsStatus('connecting')
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setWsStatus('online')
        // Send heartbeat/presence registration immediately
        ws.send(JSON.stringify({
          type: 'presence',
          member_name: memberName,
          device_token: deviceToken
        }))
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          // Refetch fresh data on triggers
          if (['refresh', 'profile_update', 'payments_update', 'loans_update', 'attendance_update', 'inventory_update', 'weight_update'].includes(data.type)) {
            fetchData(householdId)
            if (data.sender && data.sender !== memberName) {
              toast.info(`Roommate ${data.sender} updated the kitchen logs!`)
            }
          } else if (data.type === 'presence') {
            // Update roommate lists
            api.getHouseholdMembers(householdId).then(setMembers).catch(() => {})
          }
        } catch (_) {}
      }

      ws.onclose = () => {
        setWsStatus('offline')
        // Try reconnect in 5s
        setTimeout(() => {
          if (wsRef.current === ws) connectWS()
        }, 5000)
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connectWS()

    // Send periodic presence heartbeats every 8s
    const heartbeatId = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          type: 'presence',
          member_name: memberName,
          device_token: deviceToken
        }))
      }
    }, 8000)

    return () => {
      clearInterval(pollId)
      clearInterval(heartbeatId)
      if (wsRef.current) wsRef.current.close()
    }
  }, [householdId, memberName, deviceToken])

  // --- Hooks & Handlers for Unified Check-in, Shopping, and Chat ---
  useEffect(() => {
    if (expandedCardId && lastClosings[expandedCardId] === undefined) {
      api.getInventoryLastClosing(householdId, expandedCardId).then(res => {
        setLastClosings(prev => ({ ...prev, [expandedCardId]: res.last_closing }))
      }).catch(() => {})
    }
  }, [expandedCardId, householdId, lastClosings])

  useEffect(() => {
    if (quickLogItemId) {
      api.getInventoryLastClosing(householdId, quickLogItemId).then(res => {
        setQuickLogOpening(res.last_closing)
      }).catch(() => {})
    } else {
      setQuickLogOpening(0)
    }
  }, [quickLogItemId, householdId])

  const timeAgo = (dateStr) => {
    if (!dateStr) return 'never logged'
    try {
      const diffTime = Math.abs(new Date() - new Date(dateStr))
      const msPerDay = 86400000
      const diffDays = Math.ceil(diffTime / msPerDay)
      if (diffDays <= 0 || isNaN(diffDays)) return 'today'
      if (diffDays === 1) return 'yesterday'
      return `${diffDays} days ago`
    } catch (_) {
      return 'never logged'
    }
  }

  const handleLogUnified = async (item) => {
    const opening = lastClosings[item.id] !== undefined ? lastClosings[item.id] : item.qty_bought
    const closingNum = parseFloat(closingInputVal)
    if (isNaN(closingNum) || closingNum < 0) {
      toast.warning("Specify a valid closing value.")
      return
    }
    const used = opening - closingNum
    try {
      await api.addUsageLog(householdId, {
        inventory_id: item.id,
        qty_used: used,
        date: new Date().toISOString().split('T')[0],
        added_by: memberName,
        log_type: ['kg', 'g', 'L', 'ml'].includes(item.unit) ? 'WEIGHT' : 'COUNT',
        opening_wt: opening,
        closing_wt: closingNum
      })
      toast.success("Usage logged successfully!")
      setClosingInputVal('')
      setLastClosings(prev => ({ ...prev, [item.id]: closingNum }))
      setExpandedCardId(null)
      fetchData(householdId)
    } catch (e) {
      toast.error("Failed to log usage.")
    }
  }

  const handleQuickLogSubmit = async (e) => {
    e.preventDefault()
    const item = inventory.find(i => String(i.id) === String(quickLogItemId))
    if (!item) return
    const closingNum = parseFloat(quickLogClosing)
    if (isNaN(closingNum) || closingNum < 0) return toast.warning("Specify valid closing amount.")
    const used = quickLogOpening - closingNum
    try {
      await api.addUsageLog(householdId, {
        inventory_id: item.id,
        qty_used: used,
        date: new Date().toISOString().split('T')[0],
        added_by: memberName,
        log_type: ['kg', 'g', 'L', 'ml'].includes(item.unit) ? 'WEIGHT' : 'COUNT',
        opening_wt: quickLogOpening,
        closing_wt: closingNum
      })
      toast.success("Usage logged successfully!")
      setQuickLogItemId('')
      setQuickLogClosing('')
      setShowQuickLog(false)
      fetchData(householdId)
    } catch (err) {
      toast.error("Failed to log usage.")
    }
  }

  const handleToggleShoppingBought = async (item) => {
    const nextStatus = !item.is_bought
    try {
      await api.toggleShoppingItemBought(item.id, nextStatus, householdId)
      if (nextStatus) {
        const updateInv = window.confirm("Update inventory with this purchase?")
        if (updateInv) {
          setInvItemName(item.item_name)
          setInvQtyBought(String(item.qty_needed))
          setInvUnit(item.unit)
          setShowInvModal(true)
          await api.deleteShoppingItem(item.id, householdId)
        }
      }
      fetchData(householdId)
    } catch (e) {
      toast.error("Failed to update item status.")
    }
  }

  const handleShareList = () => {
    const pending = shoppingList.filter(i => !i.is_bought)
    if (pending.length === 0) {
      toast.info("No items on shopping list to share.")
      return
    }
    let text = "🛒 Shopping List:\n"
    pending.forEach(item => {
      let note = ""
      if (item.tag === 'LOW_STOCK') note = " (running low)"
      else if (item.tag === 'FOR_RECIPE') note = ` (for ${item.recipe_name || 'Recipe'})`
      text += `- ${item.item_name} ${item.qty_needed} ${item.unit}${note}\n`
    })
    navigator.clipboard.writeText(text)
    toast.success("Shopping list copied to clipboard (WhatsApp-ready)!")
  }

  const handleClearBought = async () => {
    const bought = shoppingList.filter(i => i.is_bought)
    if (bought.length === 0) return
    try {
      for (const item of bought) {
        await api.deleteShoppingItem(item.id, householdId)
      }
      toast.success("Cleared bought items.")
      fetchData(householdId)
    } catch (e) {
      toast.error("Failed to clear bought items.")
    }
  }

  const handleEstimateCost = async () => {
    const pending = shoppingList.filter(i => !i.is_bought)
    if (pending.length === 0) {
      toast.warning("No items on the shopping list to estimate.")
      return
    }
    const itemsStr = pending.map(i => `${i.item_name} (${i.qty_needed} ${i.unit})`).join(", ")
    const prompt = `Can you estimate the total grocery bill for the following items based on typical local market prices: ${itemsStr}? Provide a breakdown and a final estimated range in INR.`
    handleSendChat(prompt)
  }

  const handleSendChat = async (textToSend) => {
    const q = textToSend || chatInput.trim()
    if (!q) return
    setChatInput('')
    setActiveSection('ai')
    setAiLoading(true)
    
    // Add user message
    const userMsg = { role: 'user', content: q }
    setAiMessages(prev => {
      const nextMessages = [...prev.filter(m => m.content !== ""), userMsg]
      // Start async call with history
      const historyPayload = nextMessages.slice(-10).map(m => ({
        role: m.role,
        content: m.content
      }))
      
      fetch('/api/ai/cook-query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('dashboard_token')}`
        },
        body: JSON.stringify({
          household_id: householdId,
          question: q,
          member_name: memberName,
          history: historyPayload
        })
      }).then(async response => {
        if (!response.ok) throw new Error('AI Query stream failed')
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        let assistantContent = ''
        
        // Add temporary empty assistant message
        setAiMessages(prev2 => [...prev2, { role: 'assistant', content: '' }])

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop()

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue
            const raw = line.slice(6).trim()
            if (raw === '[DONE]') {
              setAiLoading(false)
              fetchData(householdId)
              return
            }
            try {
              const data = JSON.parse(raw)
              if (data.error) {
                setAiMessages(prev3 => {
                  const updated = [...prev3]
                  const last = updated[updated.length - 1]
                  if (last && last.role === 'assistant') {
                    last.content += `\nError: ${data.error}`
                  }
                  return updated
                })
                setAiLoading(false)
                return
              }
              if (data.delta) {
                assistantContent += data.delta
                setAiMessages(prev3 => {
                  const updated = [...prev3]
                  const last = updated[updated.length - 1]
                  if (last && last.role === 'assistant') {
                    last.content = assistantContent
                  }
                  return updated
                })
              }
              if (data.missing_items || data.used_items) {
                setAiMessages(prev3 => {
                  const updated = [...prev3]
                  const last = updated[updated.length - 1]
                  if (last && last.role === 'assistant') {
                    last.missing_items = data.missing_items || []
                    last.used_items = data.used_items || []
                  }
                  return updated
                })
              }
            } catch (_) {}
          }
        }
      }).catch(e => {
        setAiMessages(prev2 => [...prev2, { role: 'assistant', content: `AI Assistant unavailable: ${e.message}` }])
        setAiLoading(false)
      })

      return nextMessages
    })
  }

  const handleMakeRecipe = async (usedItems) => {
    if (!usedItems || usedItems.length === 0) {
      toast.warning("No ingredients to deduct.")
      return
    }
    try {
      for (const item of usedItems) {
        const matched = inventory.find(i => i.item_name.toLowerCase().includes(item.name.toLowerCase()))
        if (matched) {
          await api.addUsageLog(householdId, {
            inventory_id: matched.id,
            qty_used: item.qty,
            date: new Date().toISOString().split('T')[0],
            added_by: memberName,
            log_type: ['kg', 'g', 'L', 'ml'].includes(matched.unit) ? 'WEIGHT' : 'COUNT',
            opening_wt: matched.remaining,
            closing_wt: Math.max(0, matched.remaining - item.qty)
          })
        }
      }
      toast.success("Successfully logged ingredient usage from inventory!")
      fetchData(householdId)
    } catch (e) {
      toast.error("Failed to log ingredient usage.")
    }
  }

  const handleAddMissingToCart = async (missingItems, recipeName) => {
    if (!missingItems || missingItems.length === 0) {
      toast.warning("No missing items to add.")
      return
    }
    try {
      for (const item of missingItems) {
        await api.addShoppingItem(householdId, {
          item_name: item.name,
          qty_needed: item.qty,
          unit: item.unit,
          tag: 'FOR_RECIPE',
          recipe_name: recipeName,
          added_by: memberName
        })
      }
      toast.success("Added missing items to Shopping List!")
      fetchData(householdId)
    } catch (e) {
      toast.error("Failed to add items to cart.")
    }
  }

  const handleAddManualShopping = async (e) => {
    e.preventDefault()
    if (!manualItemName.trim()) return toast.warning("Item name is required.")
    const qty = parseFloat(manualQty)
    if (isNaN(qty) || qty <= 0) return toast.warning("Specify positive quantity.")
    
    try {
      await api.addShoppingItem(householdId, {
        item_name: manualItemName.trim(),
        qty_needed: qty,
        unit: manualUnit,
        tag: 'MANUAL',
        recipe_name: manualNote.trim() || null,
        added_by: memberName
      })
      toast.success("Shopping item added!")
      setManualItemName('')
      setManualQty('')
      setManualNote('')
      fetchData(householdId)
    } catch (err) {
      toast.error("Failed to add shopping item.")
    }
  }

  // --- Calculations derived from states ---
  const stats = useMemo(() => {
    // Current month calculations
    const now = new Date()
    const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    // Total Salary This Month
    const baseSalary = profile?.monthly_salary || 0.0

    // Deductions
    const absentDays = attendance.filter(a => a.status === 'ABSENT' && a.date.startsWith(currentMonthPrefix)).length
    const dailyRate = baseSalary / 30.0
    const deductions = absentDays * dailyRate

    // Borrowed Loans sums
    const totalTaken = loans.reduce((acc, curr) => acc + (curr.amount_taken || 0.0), 0.0)
    const totalRepaid = loans.reduce((acc, curr) => acc + (curr.amount_repaid || 0.0), 0.0)
    const outstanding = Math.max(0.0, totalTaken - totalRepaid)

    // Present Days count
    const presentDays = attendance.filter(a => a.status === 'PRESENT' && a.date.startsWith(currentMonthPrefix)).length

    // Low stock items count
    const lowStockCount = inventory.filter(i => i.remaining_pct < 20).length

    // Suspicious weight logs count (last 7 days)
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const suspiciousCount = weightLogs.filter(w => w.flag && new Date(w.date).getTime() >= oneWeekAgo).length

    return {
      netSalary: Math.max(0.0, baseSalary - deductions),
      absentDays,
      deductions,
      outstanding,
      presentDays,
      lowStockCount,
      suspiciousCount
    }
  }, [profile, attendance, loans, inventory, weightLogs])

  // --- Handlers ---
  const handleSetupHousehold = async (e) => {
    e.preventDefault()
    if (!formName.trim()) return toast.warning('Please specify your name.')

    try {
      let res
      if (setupMode === 'create') {
        res = await api.createHousehold({ member_name: formName.trim(), device_token: deviceToken })
        toast.success('Household created successfully!')
      } else {
        if (!formCode.trim()) return toast.warning('Please enter a 6-digit household code.')
        res = await api.joinHousehold({ household_code: formCode.trim().toUpperCase(), member_name: formName.trim(), device_token: deviceToken })
        toast.success('Successfully joined the household!')
      }

      setHouseholdId(res.household_id)
      setHouseholdCode(res.household_code)
      setMemberName(formName.trim())

      localStorage.setItem('cook_tracker_household_id', String(res.household_id))
      localStorage.setItem('cook_tracker_household_code', res.household_code)
      localStorage.setItem('cook_tracker_member_name', formName.trim())

      setShowSetupModal(false)
      fetchData(res.household_id)
    } catch (err) {
      toast.error(err.message || 'Verification failed. Please try again.')
    }
  }

  const handleShareCode = () => {
    navigator.clipboard.writeText(householdCode)
    toast.success(`Household code ${householdCode} copied to clipboard!`)
  }

  const handleSaveSalary = async () => {
    if (!editNameVal.trim()) return toast.warning('Cook must have a name.')
    const salary = parseFloat(editSalaryVal)
    if (isNaN(salary) || salary < 0) return toast.warning('Please input a valid salary figure.')

    try {
      await api.updateCookProfile(householdId, {
        name: editNameVal.trim(),
        monthly_salary: salary,
        join_date: editJoinDateVal || new Date().toISOString().split('T')[0]
      }, memberName)
      toast.success('Cook profile updated!')
      setEditSalaryMode(false)
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to save cook profile.')
    }
  }

  const handleTogglePaymentStatus = async (statusOption) => {
    if (!profile.name) return toast.warning('Please configure the cook profile first.')
    try {
      await api.addPayment(householdId, {
        amount: profile.monthly_salary,
        date: new Date().toISOString().split('T')[0],
        status: statusOption,
        added_by: memberName
      })
      setPaymentStatus(statusOption)
      toast.success(`Payment status toggled to: ${statusOption}`)
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to log payment status update.')
    }
  }

  const handleAddPayment = async (e) => {
    e.preventDefault()
    const amt = parseFloat(paymentAmount)
    if (isNaN(amt) || amt <= 0) return toast.warning('Enter a positive amount.')

    try {
      await api.addPayment(householdId, {
        amount: amt,
        date: paymentDate,
        status: paymentStatusSelect,
        added_by: memberName
      })
      toast.success('Payment logged!')
      setShowPaymentModal(false)
      setPaymentAmount('')
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to log payment.')
    }
  }

  const handleAddLoanTransaction = async (e) => {
    e.preventDefault()
    const taken = parseFloat(loanAmountTaken) || 0.0
    const repaid = parseFloat(loanAmountRepaid) || 0.0
    if (taken <= 0 && repaid <= 0) return toast.warning('Enter a positive amount.')

    try {
      await api.addLoan(householdId, {
        amount_taken: taken,
        amount_repaid: repaid,
        date: loanDate,
        added_by: memberName
      })
      toast.success('Loan transaction added!')
      setShowLoanModal(false)
      setLoanAmountTaken('')
      setLoanAmountRepaid('')
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to log loan entry.')
    }
  }

  const handleToggleAttendance = async (dateStr, currentStatus) => {
    const cycle = { PRESENT: 'ABSENT', ABSENT: 'HOLIDAY', HOLIDAY: 'OFF', OFF: 'PRESENT' }
    const nextStatus = cycle[currentStatus] || 'PRESENT'

    try {
      await api.addAttendance(householdId, {
        date: dateStr,
        status: nextStatus,
        added_by: memberName
      })
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to update attendance.')
    }
  }

  const handleAddInventory = async (e) => {
    e.preventDefault()
    const qty = parseFloat(invQtyBought)
    if (!invItemName.trim()) return toast.warning('Item name is required.')
    if (isNaN(qty) || qty <= 0) return toast.warning('Quantity must be positive.')

    try {
      await api.addInventory(householdId, {
        item_name: invItemName.trim(),
        qty_bought: qty,
        unit: invUnit,
        date_added: invDateAdded,
        added_by: memberName
      })
      toast.success('Item added to inventory!')
      setShowInvModal(false)
      setInvItemName('')
      setInvQtyBought('')
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to add item.')
    }
  }

  const handleLogUsage = async (e, itemId) => {
    e.preventDefault()
    const usage = parseFloat(logUsageQty)
    if (isNaN(usage) || usage <= 0) return toast.warning('Specify positive usage quantity.')

    try {
      await api.logUsage(itemId, {
        qty_used: usage,
        date: new Date().toISOString().split('T')[0],
        added_by: memberName
      }, householdId)
      toast.success('Usage logged successfully!')
      setLogUsageItemId(null)
      setLogUsageQty('')
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to log usage.')
    }
  }

  const handleAddWeight = async (e) => {
    e.preventDefault()
    const openWt = parseFloat(weightOpening)
    const closeWt = parseFloat(weightClosing)
    if (!weightItemName.trim()) return toast.warning('Select or enter an item name.')
    if (isNaN(openWt) || isNaN(closeWt) || openWt < 0 || closeWt < 0) return toast.warning('Enter valid weights.')

    try {
      await api.addWeightLog(householdId, {
        item_name: weightItemName.trim(),
        date: weightDate,
        opening_wt: openWt,
        closing_wt: closeWt,
        unit: weightUnit,
        added_by: memberName
      })
      toast.success('Weight entry added!')
      setShowWeightModal(false)
      setWeightOpening('')
      setWeightClosing('')
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to add weight log.')
    }
  }

  // --- AI Queries (Streaming Client) ---
  const handleAIQuery = async (predefinedQuestion = '') => {
    const q = (predefinedQuestion || aiQuestion).trim()
    if (!q) return
    setAiQuestion('')
    setAiLoading(true)
    setAiResponseText('')
    setAiMode('chat')
    setActiveSection('ai')

    try {
      const token = localStorage.getItem('dashboard_token')
      const response = await fetch('/api/ai/cook-query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ household_id: householdId, question: q, member_name: memberName })
      })

      if (!response.ok) throw new Error('AI Query stream connection failed')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullText = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') {
            setAiLoading(false)
            fetchData(householdId)
            return
          }
          try {
            const data = JSON.parse(raw)
            if (data.error) {
              setAiResponseText(prev => prev + `\nError: ${data.error}`)
              setAiLoading(false)
              return
            }
            if (data.delta) {
              fullText += data.delta
              setAiResponseText(fullText)
            }
          } catch (_) {}
        }
      }
    } catch (e) {
      setAiResponseText(`AI Assistant unavailable: ${e.message}`)
      setAiLoading(false)
    }
  }

  // --- AI Recipe Suggester (Streaming Client) ---
  const handleSuggestRecipes = async () => {
    // Get ingredients with stock > 0
    const available = inventory.filter(i => i.remaining > 0 && !excludedIngredients.has(i.item_name))
    if (available.length === 0) return toast.warning('You do not have any items left in your inventory!')

    setAiLoading(true)
    setSuggestedRecipesRawText('')
    setSuggestedRecipes([])
    setAiMode('recipe')
    setExpandedRecipeIdx(null)

    try {
      const token = localStorage.getItem('dashboard_token')
      const response = await fetch('/api/cook/suggest-recipes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          household_id: householdId,
          ingredients: available.map(a => ({
            item_name: a.item_name,
            remaining_qty: a.remaining,
            unit: a.unit
          }))
        })
      })

      if (!response.ok) throw new Error('Recipe Suggest stream connection failed')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullText = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') {
            setAiLoading(false)
            // Parse full text
            const parsed = parseRecipesFromResponse(fullText)
            setSuggestedRecipes(parsed)
            return
          }
          try {
            const data = JSON.parse(raw)
            if (data.error) {
              toast.error(`AI Error: ${data.error}`)
              setAiLoading(false)
              return
            }
            if (data.delta) {
              fullText += data.delta
              setSuggestedRecipesRawText(fullText)
            }
          } catch (_) {}
        }
      }
      const parsed = parseRecipesFromResponse(fullText)
      setSuggestedRecipes(parsed)
    } catch (e) {
      toast.error('Failed to get recipe suggestions: ' + e.message)
      setAiLoading(false)
    }
  }

  // Recipe regex parsing
  const parseRecipesFromResponse = (text) => {
    const recipeRegex = /===RECIPE===([\s\S]*?)===END===/g
    const matches = [...text.matchAll(recipeRegex)]
    const parsed = []

    for (const match of matches) {
      const content = match[1]
      const nameMatch = content.match(/Name:\s*(.*)/i)
      const timeMatch = content.match(/Cook Time:\s*(.*)/i)
      const matchMatch = content.match(/Match:\s*(.*)/i)
      const missingMatch = content.match(/Missing:\s*(.*)/i)

      // Ingredients list parse
      const ingredientsUsed = []
      const ingBlockMatch = content.match(/Ingredients Used:([\s\S]*?)(?:Steps:|$)/i)
      if (ingBlockMatch) {
        const ingLines = ingBlockMatch[1].trim().split('\n')
        for (const line of ingLines) {
          const lineMatch = line.match(/-\s*([^:]+):\s*(.*)/)
          if (lineMatch) {
            ingredientsUsed.push({
              name: lineMatch[1].trim(),
              qtyStr: lineMatch[2].trim()
            })
          }
        }
      }

      // Steps list parse
      const steps = []
      const stepsBlockMatch = content.match(/Steps:([\s\S]*)/i)
      if (stepsBlockMatch) {
        const stepLines = stepsBlockMatch[1].trim().split('\n')
        for (const line of stepLines) {
          const cleaned = line.replace(/^-\s*/, '').trim()
          if (cleaned) steps.push(cleaned)
        }
      }

      parsed.push({
        name: nameMatch ? nameMatch[1].trim() : 'Suggested Recipe',
        cookTime: timeMatch ? timeMatch[1].trim() : '30 mins',
        matchStr: matchMatch ? matchMatch[1].trim() : 'Uses ingredients',
        missing: missingMatch ? missingMatch[1].trim() : 'None',
        ingredientsUsed,
        steps
      })
    }

    return parsed
  }

  const handleConfirmCooked = async (recipe) => {
    try {
      // Auto deduct all ingredient quantities used
      for (const ing of recipe.ingredientsUsed) {
        const numQty = parseFloat(ing.qtyStr)
        if (isNaN(numQty)) continue

        // Look up item in inventory
        const invItem = inventory.find(i => i.item_name.toLowerCase().includes(ing.name.toLowerCase()))
        if (invItem) {
          await api.logUsage(invItem.id, {
            qty_used: numQty,
            date: new Date().toISOString().split('T')[0],
            added_by: memberName
          }, householdId)
        }
      }
      toast.success('Deducted cooking ingredients from stock!')
      setShowDidYouCookConfirm(null)
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to log ingredient usage.')
    }
  }

  // --- Attendance Grid Helpers (Current Month days list) ---
  const currentMonthDays = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() // 0-indexed
    const totalDays = new Date(year, month + 1, 0).getDate()

    const list = []
    const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

    for (let day = 1; day <= totalDays; day++) {
      const dateObj = new Date(year, month, day)
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const weekdayIdx = dateObj.getDay()
      const logEntry = attendance.find(a => a.date === dateStr)

      list.push({
        day,
        dateStr,
        weekday: weekdayLabels[weekdayIdx],
        status: logEntry ? logEntry.status : 'OFF' // Default is OFF/Not Logged
      })
    }
    return list
  }, [attendance])

  // --- Render Functions ---
  const pendingItems = shoppingList.filter(item => !item.is_bought)
  const lowStockPending = pendingItems.filter(item => item.tag === 'LOW_STOCK')
  const badgeCount = pendingItems.length

  const drawSparkline = (history) => {
    if (!history || history.length === 0) return null
    const width = 200
    const height = 35
    const padding = 3
    const maxVal = Math.max(...history.map(h => h.qty_used), 0.1)
    const points = history.map((h, i) => {
      const denom = history.length - 1 || 1
      const x = (i / denom) * (width - 2 * padding) + padding
      const fraction = h.qty_used / maxVal
      const y = height - (fraction * (height - 2 * padding) + padding)
      return `${x},${y}`
    }).join(' ')
    
    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        <polyline
          fill="none"
          stroke="var(--accent-gold)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        {history.map((h, i) => {
          const denom = history.length - 1 || 1
          const x = (i / denom) * (width - 2 * padding) + padding
          const fraction = h.qty_used / maxVal
          const y = height - (fraction * (height - 2 * padding) + padding)
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.5"
              className="fill-[var(--bg-surface)] stroke-[var(--accent-gold)] stroke-2 cursor-pointer hover:r-5 transition-all"
              title={`${h.date}: ${h.qty_used}`}
            />
          )
        })}
      </svg>
    )
  }

  const renderShoppingRow = (item) => {
    const isLow = item.tag === 'LOW_STOCK'
    const isRecipe = item.tag === 'FOR_RECIPE'
    const tagColorClass = isLow 
      ? 'bg-[rgba(var(--accent-red-rgb),0.1)] text-[var(--accent-red)] border-[var(--accent-red)]/20' 
      : isRecipe 
        ? 'bg-[rgba(var(--accent-blue-rgb),0.1)] text-[var(--accent-blue)] border-[var(--accent-blue)]/20' 
        : 'bg-[var(--bg-base)] text-[var(--text-muted)] border-[var(--border)]'
        
    return (
      <div key={item.id} className="flex items-center justify-between py-3">
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={!!item.is_bought}
            onChange={() => handleToggleShoppingBought(item)}
            className="h-4.5 w-4.5 rounded border-[var(--border)] text-[var(--accent-gold)] bg-[var(--bg-base)] focus:ring-[var(--accent-gold)] focus:ring-offset-0 cursor-pointer animate-none"
          />
          <div className="flex flex-col">
            <span className={`text-sm font-semibold text-[var(--text-primary)] outfit-bold ${item.is_bought ? 'line-through opacity-50 font-normal text-[var(--text-muted)]' : ''}`}>
              {item.item_name}
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-[10px] border px-1.5 py-0.5 rounded uppercase font-bold tracking-wider ${tagColorClass}`}>
                {item.tag === 'LOW_STOCK' ? 'Low Stock' : item.tag === 'FOR_RECIPE' ? 'Recipe' : 'Manual'}
              </span>
              {item.recipe_name && (
                <span className="text-[10px] text-[var(--text-muted)] italic">
                  ({item.recipe_name})
                </span>
              )}
              <span className="text-[9px] text-[var(--text-muted)]">
                Added by: {item.added_by}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          <span className="text-sm font-mono font-bold text-[var(--accent-gold)]">
            {item.qty_needed} {item.unit}
          </span>
          <button
            onClick={() => {
              if (window.confirm("Remove item from shopping list?")) {
                api.deleteShoppingItem(item.id, householdId).then(() => fetchData(householdId))
              }
            }}
            className="text-[var(--text-muted)] hover:text-[var(--accent-red)] transition-colors p-1"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="cook-tracker-wrapper text-foreground obsidian-font-sans bg-transparent min-h-[calc(100vh-140px)] w-full py-2 relative">
      <ObsidianStyle />
      <GrainOverlay />

      {/* --- Header Bar --- */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-6 border-b border-[var(--border)] mb-8 fade-slide-up">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 ct-badge-purple rounded-full text-xs font-mono font-bold tracking-wider uppercase">
            🏠 {householdCode || 'Setup Code'}
          </span>
          <button 
            onClick={handleShareCode}
            disabled={!householdCode}
            title="Copy household code"
            className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] transition-colors text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Copy size={13} />
          </button>
        </div>

        <h1 className="text-3xl font-extrabold text-[var(--text-primary)] obsidian-font-display flex items-center gap-2">
          🍳 Cook Tracker
        </h1>

        <div className="flex items-center gap-4">
          {/* WS Connection Indicator */}
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg border border-[var(--border)]">
            <span className={`h-2 w-2 rounded-full ${wsStatus === 'online' ? 'bg-[var(--accent-green)] pulse-green' : 'bg-red-400'}`} />
            <span className="capitalize">{wsStatus === 'online' ? 'Live' : 'Offline sync'}</span>
          </div>

          {/* Members Presence Icons */}
          <div className="flex -space-x-2 overflow-hidden">
            {members.map((mem, idx) => {
              const secondsSinceSeen = (Date.now() - new Date(mem.last_seen).getTime()) / 1000
              const isOnline = secondsSinceSeen < 30
              return (
                <div 
                  key={idx}
                  title={`${mem.member_name} (${isOnline ? 'Online' : 'Offline'})`}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-[var(--bg-surface)] text-white shadow-md relative`}
                  style={{ background: `linear-gradient(135deg, var(--accent-purple), var(--accent-blue))` }}
                >
                  {mem.member_name[0]?.toUpperCase()}
                  <span className={`absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full border border-[var(--bg-surface)] ${isOnline ? 'bg-[var(--accent-green)]' : 'bg-gray-400'}`} />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* --- Main Dashboard Container --- */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 items-start fade-slide-up">
        {/* Left Sticky Sidebar Section Navigation */}
        <aside className="lg:sticky lg:top-[100px] flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible gap-1.5 p-1 border-b lg:border-b-0 lg:border-r border-[var(--border)] pb-4 lg:pb-0 scrollbar-hide shrink-0 z-30 bg-transparent">
          {[
            { id: 'overview', label: 'Overview', icon: Users },
            { id: 'profile', label: 'Profile & Salary', icon: DollarSign },
            { id: 'loan', label: 'Loan Tracker', icon: Landmark },
            { id: 'attendance', label: 'Attendance', icon: Calendar },
            { id: 'inventory', label: 'Inventory', icon: CookingPot },
            { id: 'ai', label: 'AI Assistant', icon: Sparkles },
            { id: 'shopping', label: 'Shopping List', icon: ShoppingCart },
          ].map(sect => {
            const isActive = activeSection === sect.id
            return (
              <button
                key={sect.id}
                onClick={() => setActiveSection(sect.id)}
                className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-sm font-medium tracking-wide transition-all text-left whitespace-nowrap w-full
                  ${isActive 
                    ? 'ct-nav-active text-white' 
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'}`}
              >
                <div className="flex items-center gap-3">
                  <sect.icon size={16} />
                  <span>{sect.label}</span>
                </div>
                {sect.id === 'shopping' && badgeCount > 0 && (
                  <span className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-full ${lowStockPending.length > 0 ? 'bg-[var(--accent-red)] text-white pulse-red' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border)]'}`}>
                    {badgeCount}
                  </span>
                )}
              </button>
            )
          })}
        </aside>

        {/* Right Content Area */}
        <div className="space-y-8 min-w-0">

          {/* 1. Overview Dashboard */}
          {activeSection === 'overview' && (
            <div className="space-y-8 fade-slide-up">
              {/* Stat Cards Grid (2x2) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Total Salary Card */}
                <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-gold)] flex flex-col justify-between h-32">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Salary This Month</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-bold font-mono text-[var(--accent-gold)] obsidian-font-mono">
                      ₹{stats.netSalary.toFixed(0)}
                    </span>
                    <TrendingUp size={20} className="text-[var(--accent-gold)] opacity-70" />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">Deductions: ₹{stats.deductions.toFixed(0)}</span>
                </div>

                {/* Loan Card */}
                <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-red)] flex flex-col justify-between h-32">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Loan Outstanding</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-bold font-mono text-[var(--accent-red)] obsidian-font-mono">
                      ₹{stats.outstanding.toFixed(0)}
                    </span>
                    <TrendingDown size={20} className="text-[var(--accent-red)] opacity-70" />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">Owes to household</span>
                </div>

                {/* Days Present Card */}
                <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-green)] flex flex-col justify-between h-32">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Days Present (Month)</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-bold font-mono text-[var(--accent-green)] obsidian-font-mono">
                      {stats.presentDays} <span className="text-sm font-sans text-[var(--text-muted)]">/ 30</span>
                    </span>
                    <UserCheck size={20} className="text-[var(--accent-green)] opacity-70" />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">Unauthorized absences: {stats.absentDays} days</span>
                </div>

                {/* Stock Warning Card */}
                <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-gold)] flex flex-col justify-between h-32" style={{ borderColor: stats.lowStockCount > 0 ? 'var(--accent-red)' : 'var(--accent-gold)' }}>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Items Low on Stock</span>
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-bold font-mono obsidian-font-mono" style={{ color: stats.lowStockCount > 0 ? 'var(--accent-red)' : 'var(--accent-gold)' }}>
                      {stats.lowStockCount}
                    </span>
                    <AlertTriangle size={20} className="opacity-70" style={{ color: stats.lowStockCount > 0 ? 'var(--accent-red)' : 'var(--accent-gold)' }} />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] font-mono">Suspicious Logs: {stats.suspiciousCount}</span>
                </div>
              </div>

              {/* Shared Feed Audit Trail */}
              <div className="obsidian-glass-card p-6">
                <h3 className="text-lg font-bold mb-4 obsidian-font-display">Kitchen Activity Log</h3>
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scroll">
                  {attendance.length === 0 && inventory.length === 0 && loans.length === 0 && (
                    <div className="text-center py-8 text-xs text-[var(--text-muted)] italic">No actions logged yet.</div>
                  )}
                  {/* Let's construct a unified audit log timeline representation */}
                  {inventory.slice(0, 5).map((inv, i) => (
                    <div key={`inv-${i}`} className="flex justify-between text-xs py-2 border-b border-[var(--border)] border-dashed">
                      <span className="text-[var(--text-primary)]">📦 Stock added: <span className="font-semibold text-[var(--accent-gold)]">{inv.item_name}</span> ({inv.qty_bought} {inv.unit})</span>
                      <span className="text-[var(--text-muted)] text-[10px]">Added by {inv.added_by}</span>
                    </div>
                  ))}
                  {loans.slice(0, 5).map((ln, i) => (
                    <div key={`ln-${i}`} className="flex justify-between text-xs py-2 border-b border-[var(--border)] border-dashed">
                      <span className="text-[var(--text-primary)]">
                        {ln.amount_taken > 0 ? (
                          <span>💸 Borrowed Loan: <span className="text-[var(--accent-red)]">₹{ln.amount_taken}</span></span>
                        ) : (
                          <span>💰 Repaid Loan: <span className="text-[var(--accent-green)]">₹{ln.amount_repaid}</span></span>
                        )}
                      </span>
                      <span className="text-[var(--text-muted)] text-[10px]">{getRelativeTimeLabel(ln.date)} · by {ln.added_by}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Profile & Salary */}
          {activeSection === 'profile' && (
            <div className="space-y-6 fade-slide-up">
              <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-gold)]">
                {editSalaryMode ? (
                  <div className="w-full space-y-4">
                    <h4 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">Edit Cook Profile</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs text-[var(--text-muted)] mb-1.5 font-semibold">Cook Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Laxmi Di"
                          value={editNameVal}
                          onChange={e => setEditNameVal(e.target.value)}
                          className="ct-input"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--text-muted)] mb-1.5 font-semibold">Monthly Salary (₹)</label>
                        <input
                          type="number"
                          placeholder="e.g. 5000"
                          value={editSalaryVal}
                          onChange={e => setEditSalaryVal(e.target.value)}
                          className="ct-input"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[var(--text-muted)] mb-1.5 font-semibold">Join Date</label>
                        <input
                          type="date"
                          value={editJoinDateVal}
                          onChange={e => setEditJoinDateVal(e.target.value)}
                          className="ct-input"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button 
                        onClick={() => setEditSalaryMode(false)}
                        className="px-4 py-2 border border-[var(--border)] hover:bg-[var(--bg-elevated)] rounded-xl text-sm font-medium text-[var(--text-primary)] transition-colors"
                      >
                        Cancel
                      </button>
                      <button 
                        onClick={handleSaveSalary}
                        className="px-4 py-2 ct-btn-green rounded-xl text-sm font-medium transition-colors"
                      >
                        Save Profile
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    {/* Avatar Initials Circle and Name */}
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold ct-badge-gold">
                        {profile.name ? profile.name.slice(0, 2).toUpperCase() : 'CK'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-bold obsidian-font-display text-[var(--text-primary)]">
                            {profile.name || 'Set Cook Name'}
                          </h3>
                          <button 
                            onClick={() => {
                              setEditNameVal(profile.name || '')
                              setEditSalaryVal(String(profile.monthly_salary || 0))
                              setEditJoinDateVal(profile.join_date || '')
                              setEditSalaryMode(true)
                            }}
                            className="p-1 border border-[var(--border)] hover:bg-[var(--bg-elevated)] rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                            title="Edit Profile"
                          >
                            <Edit2 size={11} />
                          </button>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          Joined: {profile.join_date || 'No date set'}
                        </p>
                      </div>
                    </div>

                    {/* Inline Salary Edit */}
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-mono text-[var(--accent-gold)] font-bold obsidian-font-mono">
                          ₹{profile.monthly_salary} <span className="text-xs text-[var(--text-muted)]">/ month</span>
                        </span>
                        <button 
                          onClick={() => {
                            setEditNameVal(profile.name || '')
                            setEditSalaryVal(String(profile.monthly_salary || 0))
                            setEditJoinDateVal(profile.join_date || '')
                            setEditSalaryMode(true)
                          }}
                          className="p-1.5 border border-[var(--border)] hover:bg-[var(--bg-elevated)] rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                          <Edit2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Payment status pills */}
                <div className="mt-8 flex items-center justify-between border-t border-[var(--border)] pt-6">
                  <span className="text-xs text-[var(--text-muted)] font-semibold tracking-wider uppercase">Payment Status</span>
                  <div className="flex items-center gap-2">
                    {[
                      { key: 'PAID', color: 'var(--accent-green)', bg: 'rgba(var(--accent-green-rgb), 0.12)', border: 'rgba(var(--accent-green-rgb), 0.25)' },
                      { key: 'PENDING', color: 'var(--accent-gold)', bg: 'rgba(var(--accent-gold-rgb), 0.12)', border: 'rgba(var(--accent-gold-rgb), 0.25)' },
                      { key: 'OVERDUE', color: 'var(--accent-red)', bg: 'rgba(var(--accent-red-rgb), 0.12)', border: 'rgba(var(--accent-red-rgb), 0.25)' }
                    ].map(opt => {
                      const selected = paymentStatus === opt.key
                      return (
                        <button
                          key={opt.key}
                          onClick={() => handleTogglePaymentStatus(opt.key)}
                          className="px-3 py-1 rounded-full text-xs font-semibold tracking-wide border transition-all"
                          style={{
                            color: opt.color,
                            backgroundColor: selected ? opt.bg : 'transparent',
                            borderColor: selected ? opt.color : opt.border,
                            opacity: selected ? 1 : 0.4
                          }}
                        >
                          {opt.key}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Payment History timeline */}
              <div className="obsidian-glass-card p-6">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold obsidian-font-display">Payment Log</h3>
                  <button 
                    onClick={() => setShowPaymentModal(true)}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg ct-btn-gold"
                  >
                    <Plus size={13} /> Log Payment
                  </button>
                </div>

                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 custom-scroll">
                  {payments.length === 0 ? (
                    <div className="text-center py-10 text-xs text-[var(--text-muted)] italic">No payments recorded.</div>
                  ) : (
                    payments.map(pay => {
                      return (
                        <div key={pay.id} className="flex justify-between items-center p-3 rounded-xl ct-row-item">
                          <div className="space-y-1">
                            <span className="text-sm font-bold font-mono text-[var(--accent-gold)] obsidian-font-mono">₹{pay.amount}</span>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              Paid by <span className="font-semibold text-[var(--text-primary)]">{pay.added_by}</span> on {pay.date}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${pay.status === 'PAID' ? 'ct-badge-green' : pay.status === 'OVERDUE' ? 'ct-badge-red' : 'ct-badge-gold'}`}>
                              {pay.status}
                            </span>
                            <button 
                              onClick={() => {
                                if (window.confirm('Delete this payment record?')) {
                                  api.deletePayment(pay.id, householdId, memberName).then(() => fetchData(householdId))
                                }
                              }}
                              className="text-red-400 hover:text-red-300 p-1 rounded transition-colors"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. Loan Tracker */}
          {activeSection === 'loan' && (
            <div className="space-y-6 fade-slide-up">
              {/* Repayment Progress ring */}
              <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-red)] flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="space-y-2">
                  <h3 className="text-lg font-bold obsidian-font-display text-[var(--text-primary)]">Repayment Analysis</h3>
                  <p className="text-xs text-[var(--text-muted)] max-w-sm">
                    Monitors outstanding loan balances advanced to the cook, auto-calculated on repayments.
                  </p>
                  
                  <div className="grid grid-cols-3 gap-6 pt-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Total Borrowed</span>
                      <span className="text-sm font-bold font-mono text-[var(--text-primary)] obsidian-font-mono">
                        ₹{loans.reduce((acc, curr) => acc + (curr.amount_taken || 0), 0)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Total Repaid</span>
                      <span className="text-sm font-bold font-mono text-[var(--accent-green)] obsidian-font-mono">
                        ₹{loans.reduce((acc, curr) => acc + (curr.amount_repaid || 0), 0)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Outstanding</span>
                      <span className="text-sm font-bold font-mono text-[var(--accent-red)] obsidian-font-mono">
                        ₹{stats.outstanding}
                      </span>
                    </div>
                  </div>
                </div>

                {/* SVG Progress Ring */}
                {(() => {
                  const taken = loans.reduce((acc, curr) => acc + (curr.amount_taken || 0), 0)
                  const repaid = loans.reduce((acc, curr) => acc + (curr.amount_repaid || 0), 0)
                  const pct = taken > 0 ? Math.min(100, Math.round((repaid / taken) * 100)) : 0

                  const radius = 50
                  const circumference = 2 * Math.PI * radius
                  const offset = circumference - (pct / 100) * circumference

                  return (
                    <div className="relative flex flex-col items-center shrink-0">
                      <svg className="w-32 h-32 transform -rotate-90">
                        {/* Track ring */}
                        <circle cx="64" cy="64" r={radius} stroke="var(--bg-elevated)" strokeWidth="8" fill="transparent" />
                        {/* Progress gold ring */}
                        <circle 
                          cx="64" cy="64" r={radius} 
                          stroke="var(--accent-gold)" strokeWidth="8" fill="transparent" 
                          strokeDasharray={circumference}
                          strokeDashoffset={offset}
                          strokeLinecap="round"
                          className="transition-all duration-500 ease-out"
                        />
                      </svg>
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center mt-[-3px]">
                        <span className="text-xl font-bold font-mono text-[var(--accent-gold)] obsidian-font-mono">{pct}%</span>
                        <span className="text-[8px] uppercase tracking-wider text-[var(--text-muted)]">Repaid</span>
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Transactions Log */}
              <div className="obsidian-glass-card p-6">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                  <h3 className="text-lg font-bold obsidian-font-display">Transaction History</h3>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleAIQuery('EMI Breakdown suggested plan for loan')}
                      className="text-xs px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-elevated)] text-[var(--accent-blue)] transition-colors"
                    >
                      🤖 EMI Breakdown
                    </button>
                    <button 
                      onClick={() => setShowLoanModal(true)}
                      className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg ct-btn-gold"
                    >
                      <Plus size={13} /> Add Record
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scroll">
                  {loans.length === 0 ? (
                    <div className="text-center py-10 text-xs text-[var(--text-muted)] italic">No transactions advanced.</div>
                  ) : (
                    loans.map(ln => {
                      const isRepayment = ln.amount_repaid > 0
                      return (
                        <div key={ln.id} className="flex justify-between items-center p-3 rounded-xl ct-row-item">
                          <div className="flex items-center gap-3">
                            <div className={`p-1.5 rounded-lg ${isRepayment ? 'text-[var(--accent-green)] bg-[rgba(var(--accent-green-rgb),0.1)]' : 'text-[var(--accent-red)] bg-[rgba(var(--accent-red-rgb),0.1)]'}`}>
                              {isRepayment ? <ArrowDownRight size={15} /> : <ArrowUpRight size={15} />}
                            </div>
                            <div className="space-y-0.5">
                              <span className={`text-sm font-bold font-mono obsidian-font-mono ${isRepayment ? 'text-[var(--accent-green)]' : 'text-[var(--accent-red)]'}`}>
                                ₹{isRepayment ? ln.amount_repaid : ln.amount_taken}
                              </span>
                              <div className="text-[9px] text-[var(--text-muted)]">
                                {isRepayment ? 'Repayment logged' : 'Loan advanced'} · by {ln.added_by}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] text-[var(--text-muted)] font-mono">{ln.date}</span>
                            <button 
                              onClick={() => {
                                if (window.confirm('Delete this loan transaction?')) {
                                  api.deleteLoan(ln.id, householdId, memberName).then(() => fetchData(householdId))
                                }
                              }}
                              className="text-red-400 hover:text-red-300 p-1 rounded"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. Attendance Calendar */}
          {activeSection === 'attendance' && (
            <div className="space-y-6 fade-slide-up">
              <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-green)]">
                <div className="flex justify-between items-center mb-6">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold obsidian-font-display text-[var(--text-primary)]">Attendance Sheet</h3>
                    <p className="text-xs text-[var(--text-muted)]">Click day cell to cycle state.</p>
                  </div>
                  <div className="flex gap-4 text-xs font-semibold text-[var(--text-muted)] font-mono">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" /> Present</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--accent-red)]" /> Absent</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--accent-gold)]" /> Holiday</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gray-600" /> Off</span>
                  </div>
                </div>

                {/* Calendar mon-sun grid */}
                <div className="grid grid-cols-7 gap-3 text-center mb-6">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                    <span key={day} className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{day}</span>
                  ))}
                  {currentMonthDays.map(item => {
                    const statusColors = {
                      PRESENT: 'ct-attendance-present',
                      ABSENT: 'ct-attendance-absent',
                      HOLIDAY: 'ct-attendance-holiday',
                      OFF: 'ct-attendance-off'
                    }

                    return (
                      <button
                        key={item.day}
                        onClick={() => handleToggleAttendance(item.dateStr, item.status)}
                        className={`h-12 border rounded-xl flex flex-col items-center justify-between p-1 text-xs hover:border-[var(--accent-gold)] transition-colors
                          ${statusColors[item.status]}`}
                      >
                        <span className="font-semibold">{item.day}</span>
                        <span className="h-1.5 w-1.5 rounded-full" style={{
                          backgroundColor: item.status === 'PRESENT' ? 'var(--accent-green)' :
                                           item.status === 'ABSENT' ? 'var(--accent-red)' :
                                           item.status === 'HOLIDAY' ? 'var(--accent-gold)' : 'transparent'
                        }} />
                      </button>
                    )
                  })}
                </div>

                {/* Deductions footer */}
                <div className="border-t border-[var(--border)] pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Info size={14} className="text-[var(--accent-red)]" />
                    <span>Unauthorized absences this month: <strong className="text-[var(--text-primary)] font-mono">{stats.absentDays} days</strong></span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Deduction amount:</span>
                    <span className="text-xl font-mono text-[var(--accent-red)] font-bold obsidian-font-mono">
                      -₹{stats.deductions.toFixed(0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. Inventory Tracker */}
          {activeSection === 'inventory' && (
            <div className="space-y-6 fade-slide-up">
              {/* Form trigger bar */}
              <div className="flex justify-between items-center border-b border-[var(--border)] pb-4">
                <h3 className="text-lg font-bold obsidian-font-display">Kitchen Stock Inventory</h3>
                <button 
                  onClick={() => {
                    setInvItemName('')
                    setInvQtyBought('')
                    setShowInvModal(true)
                  }}
                  className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg ct-btn-gold"
                >
                  <Plus size={13} /> Add Stock Item
                </button>
              </div>

              {/* Stock items grid */}
              {inventory.length === 0 ? (
                <div className="obsidian-glass-card p-10 text-center text-xs text-[var(--text-muted)] italic">No inventory tracked yet. Add items to begin.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {inventory.map(item => {
                    const isLow = item.remaining_pct < 20
                    const isAmber = item.remaining_pct >= 20 && item.remaining_pct <= 50
                    const barColor = isLow ? 'bg-[var(--accent-red)]' : isAmber ? 'bg-[var(--accent-gold)]' : 'bg-[var(--accent-green)]'
                    const isExpanded = expandedCardId === item.id

                    const latestLog = item.usage_history && item.usage_history.length > 0 
                      ? item.usage_history[item.usage_history.length - 1] 
                      : null

                    return (
                      <div 
                        key={item.id} 
                        className={`obsidian-glass-card p-5 border-l-2 flex flex-col justify-between transition-all cursor-pointer ${isExpanded ? 'ring-1 ring-[var(--accent-gold)]' : ''}`}
                        style={{ borderLeftColor: isLow ? 'var(--accent-red)' : isAmber ? 'var(--accent-gold)' : 'var(--accent-green)' }}
                        onClick={(e) => {
                          if (e.target.closest('form') || e.target.closest('button') || e.target.closest('input')) return
                          setExpandedCardId(isExpanded ? null : item.id)
                        }}
                      >
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-[var(--text-primary)]">{item.item_name}</span>
                                {latestLog?.suspicious === 1 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[var(--accent-red)] text-white text-[9px] font-bold tracking-wider uppercase animate-pulse">
                                    ⚠ Spike
                                  </span>
                                )}
                              </div>
                              {item.category && (
                                <span className="text-[9px] text-[var(--text-muted)] bg-[var(--bg-base)] px-1.5 py-0.5 rounded border border-[var(--border)] w-max mt-1">
                                  {item.category}
                                </span>
                              )}
                            </div>
                            <div className="flex gap-1.5">
                              <button 
                                onClick={() => setExpandedCardId(isExpanded ? null : item.id)}
                                className="text-[10px] px-2 py-0.5 border border-[var(--border)] hover:bg-[var(--bg-elevated)] rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors font-semibold"
                              >
                                {isExpanded ? 'Collapse' : 'Log Usage'}
                              </button>
                              <button 
                                onClick={() => {
                                  if (window.confirm(`Delete ${item.item_name} from inventory?`)) {
                                    api.deleteInventory(item.id, householdId, memberName).then(() => fetchData(householdId))
                                  }
                                }}
                                className="text-red-400 hover:text-red-300 p-1"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full ct-progress-track h-2 rounded-full overflow-hidden mb-3">
                            <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${item.remaining_pct}%` }} />
                          </div>

                          <div className="flex justify-between text-[10px] font-mono text-[var(--text-muted)] mb-1">
                            <span>Remaining: <strong className="text-[var(--text-primary)]">{item.remaining} {item.unit}</strong> ({item.remaining_pct.toFixed(0)}%)</span>
                            <span>Bought: {item.qty_bought} {item.unit}</span>
                          </div>
                          
                          <div className="text-[9px] text-[var(--text-muted)] mt-1 italic">
                            Last logged: {latestLog ? `${timeAgo(latestLog.date)} by ${latestLog.added_by}` : 'never logged'}
                          </div>
                        </div>

                        {/* Expanded Sparkline & Logging Form */}
                        {isExpanded && (
                          <div className="mt-4 pt-4 border-t border-[var(--border)] border-dashed space-y-4">
                            {item.usage_history && item.usage_history.length > 0 && (
                              <div className="flex flex-col gap-1.5">
                                <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] font-semibold">Usage Trend (Last 7 Logs)</span>
                                <div className="bg-[var(--bg-base)] p-2 rounded-lg border border-[var(--border)] flex justify-center items-center h-[50px]">
                                  {drawSparkline(item.usage_history)}
                                </div>
                              </div>
                            )}

                            <form 
                              onSubmit={(e) => {
                                e.preventDefault()
                                handleLogUnified(item)
                              }} 
                              className="space-y-3 bg-[var(--bg-elevated)] p-3 rounded-lg border border-[var(--border)]"
                            >
                              <div className="flex items-center justify-between text-xs font-mono">
                                <span>Opening: <strong className="text-[var(--text-primary)]">{lastClosings[item.id] !== undefined ? lastClosings[item.id] : item.remaining} {item.unit}</strong></span>
                                <span>
                                  Used: <strong className="text-[var(--accent-gold)] font-mono">
                                    {Math.max(0, (lastClosings[item.id] !== undefined ? lastClosings[item.id] : item.remaining) - (parseFloat(closingInputVal) || 0)).toFixed(2)} {item.unit}
                                  </strong>
                                </span>
                              </div>
                              
                              <div className="flex gap-2">
                                <input
                                  type="number"
                                  step="any"
                                  required
                                  placeholder={`Enter current amount (${item.unit})`}
                                  value={closingInputVal}
                                  onChange={e => setClosingInputVal(e.target.value)}
                                  className="flex-1 bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg px-2.5 py-1 text-xs focus:outline-none text-[var(--text-primary)] font-mono"
                                />
                                <button type="submit" className="px-4 py-1 ct-btn-gold rounded-lg text-xs font-bold">
                                  Log
                                </button>
                              </div>
                            </form>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* 6. AI Assistant Panel */}
          {activeSection === 'ai' && (
            <div className="space-y-6 fade-slide-up">
              <div className="obsidian-glass-card p-6 border-l-2 border-[var(--accent-blue)] flex flex-col min-h-[500px]">
                {/* Header */}
                <div className="flex items-center gap-2.5 mb-6 border-b border-[var(--border)] pb-4">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-blue)] pulse-blue" />
                  <h3 className="text-lg font-bold obsidian-font-display text-[var(--text-primary)]">AI Cooking Assistant</h3>
                </div>

                {/* Chat History Panel */}
                <div className="flex-1 overflow-y-auto custom-scroll mb-6 space-y-4 max-h-[450px] pr-2">
                  {aiMessages.map((msg, idx) => (
                    <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`p-4 rounded-xl max-w-[85%] text-xs shadow-sm leading-relaxed ${
                        msg.role === 'user' 
                          ? 'bg-[var(--accent-blue)] text-white font-medium' 
                          : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border)]'
                      }`}>
                        <span className="font-mono block text-[9px] uppercase tracking-wider mb-1.5 opacity-70">
                          {msg.role === 'user' ? 'You' : 'AI Chef'}
                        </span>
                        <p className="whitespace-pre-wrap leading-relaxed font-sans">{msg.content}</p>
                        
                        {/* Recipe Confirmation and Ingredients Add-to-cart buttons */}
                        {msg.role === 'assistant' && (msg.missing_items?.length > 0 || msg.used_items?.length > 0) && (
                          <div className="mt-4 pt-4 border-t border-[var(--border)] border-dashed flex flex-wrap gap-2">
                            {msg.used_items?.length > 0 && (
                              <button
                                onClick={() => handleMakeRecipe(msg.used_items)}
                                className="flex items-center gap-1 text-[10px] px-2.5 py-1.5 rounded-lg bg-[var(--accent-green)] text-white hover:opacity-90 transition-opacity font-bold"
                              >
                                {"✓ We're making this"}
                              </button>
                            )}
                            {msg.missing_items?.length > 0 && (
                              <button
                                onClick={() => handleAddMissingToCart(msg.missing_items, msg.content.split('\n')[0] || 'Recipe')}
                                className="flex items-center gap-1 text-[10px] px-2.5 py-1.5 rounded-lg bg-[var(--accent-blue)] text-white hover:opacity-90 transition-opacity font-bold"
                              >
                                + Add missing to cart
                              </button>
                            )}
                            <button
                              onClick={() => handleSendChat("Suggest another recipe alternative.")}
                              className="flex items-center gap-1 text-[10px] px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-all font-semibold"
                            >
                              Try another recipe
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {aiLoading && (
                    <div className="flex flex-col items-start">
                      <div className="p-4 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border)] text-xs">
                        <span className="font-mono block text-[9px] uppercase tracking-wider mb-1 opacity-70">AI Chef</span>
                        <div className="flex items-center gap-1.5 py-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-blue)] animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-blue)] animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-blue)] animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Suggestion Chips */}
                <div className="flex flex-wrap gap-2 mb-4">
                  <button
                    onClick={() => handleSendChat("Cook something with what we have")}
                    className="text-[10px] px-2.5 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer font-medium"
                  >
                    🍳 Cook something with what we have
                  </button>
                  <button
                    onClick={() => handleSendChat("Suggest a meal under 20 mins")}
                    className="text-[10px] px-2.5 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer font-medium"
                  >
                    ⏱️ Suggest a meal under 20 mins
                  </button>
                  <button
                    onClick={() => {
                      const item = prompt("Enter ingredient name:")
                      if (item) handleSendChat(`What can I make with ${item}?`)
                    }}
                    className="text-[10px] px-2.5 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer font-medium"
                  >
                    🔍 What can I make with [item]?
                  </button>
                  <button
                    onClick={() => handleSendChat("Plan meals for this week")}
                    className="text-[10px] px-2.5 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer font-medium"
                  >
                    📅 Plan meals for this week
                  </button>
                </div>

                {/* Input area */}
                <div className="flex gap-2 border-t border-[var(--border)] pt-4">
                  <input
                    type="text"
                    placeholder="Type a message, ask for recipe suggestions or log usage..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendChat()}
                    className="flex-1 bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--text-primary)] text-xs rounded-xl px-4 py-2.5 focus:outline-none focus:border-[var(--accent-blue)] font-sans"
                  />
                  <button
                    onClick={() => handleSendChat()}
                    disabled={aiLoading}
                    className="px-4 py-2.5 ct-btn-blue rounded-xl font-medium text-xs disabled:opacity-50 flex items-center justify-center cursor-pointer"
                  >
                    <Send size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 7. Shopping List Tab */}
          {activeSection === 'shopping' && (
            <div className="space-y-6 fade-slide-up" style={{ borderLeft: '4px solid var(--accent-blue)', paddingLeft: '16px' }}>
              {/* Manual Add Card */}
              <div className="obsidian-glass-card p-6">
                <h3 className="text-md font-bold mb-4 obsidian-font-display text-[var(--text-primary)]">Add Shopping Item</h3>
                <form onSubmit={handleAddManualShopping} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[9px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Item Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Tomatoes"
                      value={manualItemName}
                      onChange={e => setManualItemName(e.target.value)}
                      className="ct-input text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Qty Needed</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 500"
                      value={manualQty}
                      onChange={e => setManualQty(e.target.value)}
                      className="ct-input font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Unit</label>
                    <select
                      value={manualUnit}
                      onChange={e => setManualUnit(e.target.value)}
                      className="ct-select text-xs"
                    >
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="L">L</option>
                      <option value="ml">ml</option>
                      <option value="pcs">pcs</option>
                      <option value="dozen">dozen</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[9px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Optional Note / Recipe context</label>
                    <input
                      type="text"
                      placeholder="e.g. for Dal Makhani, or manual add"
                      value={manualNote}
                      onChange={e => setManualNote(e.target.value)}
                      className="ct-input text-xs"
                    />
                  </div>
                  <div>
                    <button type="submit" className="w-full py-2.5 ct-btn-gold rounded-xl text-xs font-bold cursor-pointer">
                      Add Item
                    </button>
                  </div>
                </form>
              </div>

              {/* Summary Card */}
              {shoppingList.length > 0 && (
                <div className="obsidian-glass-card p-5 border-l-2 border-[var(--accent-blue)] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[rgba(var(--accent-blue-rgb),0.1)] text-[var(--accent-blue)]">
                      <ShoppingCart size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">
                        {pendingItems.length} items to buy
                      </h4>
                      <p className="text-xs text-[var(--text-muted)]">
                        Added by: {Object.entries(pendingItems.reduce((acc, curr) => {
                          const name = curr.added_by || 'Someone'
                          acc[name] = (acc[name] || 0) + 1
                          return acc
                        }, {})).map(([name, count]) => `${name} (${count})`).join(', ') || 'No pending items'}
                      </p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold font-mono text-[var(--accent-blue)] obsidian-font-mono">
                    {pendingItems.length}
                  </span>
                </div>
              )}

              {/* Shopping List Rows Grouped */}
              <div className="obsidian-glass-card p-6 space-y-6">
                <h3 className="text-lg font-bold obsidian-font-display text-[var(--text-primary)]">Current Shopping List</h3>

                {pendingItems.length === 0 && shoppingList.filter(i => i.is_bought).length === 0 ? (
                  <div className="p-10 text-center text-xs text-[var(--text-muted)] italic">
                    Shopping List is empty. Buy items or mark low stock below 20% to populate.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* 1. Low Stock Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag === 'LOW_STOCK').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold text-[var(--accent-red)] uppercase tracking-wider border-b border-[var(--accent-red)]/20 pb-1 flex items-center gap-1">
                          <span>🚨 Low Stock Alert (Auto-added)</span>
                        </h4>
                        <div className="divide-y divide-[var(--border)]">
                          {shoppingList.filter(i => !i.is_bought && i.tag === 'LOW_STOCK').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* 2. For Recipes Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag === 'FOR_RECIPE').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold text-[var(--accent-blue)] uppercase tracking-wider border-b border-[var(--accent-blue)]/20 pb-1 flex items-center gap-1">
                          <span>🍳 Ingredients For Recipes</span>
                        </h4>
                        <div className="divide-y divide-[var(--border)]">
                          {shoppingList.filter(i => !i.is_bought && i.tag === 'FOR_RECIPE').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* 3. Manual Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag !== 'LOW_STOCK' && i.tag !== 'FOR_RECIPE').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-400/20 pb-1 flex items-center gap-1">
                          <span>📝 Manual / Other items</span>
                        </h4>
                        <div className="divide-y divide-[var(--border)]">
                          {shoppingList.filter(i => !i.is_bought && i.tag !== 'LOW_STOCK' && i.tag !== 'FOR_RECIPE').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* Checked / Bought Items Group */}
                    {shoppingList.filter(i => i.is_bought).length > 0 && (
                      <div className="space-y-2 opacity-55 mt-6 border-t border-[var(--border)] pt-4">
                        <h4 className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider pb-1">
                          Bought / Completed
                        </h4>
                        <div className="divide-y divide-[var(--border)]">
                          {shoppingList.filter(i => i.is_bought).map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Actions Bar */}
                {shoppingList.length > 0 && (
                  <div className="border-t border-[var(--border)] pt-4 flex flex-wrap gap-3 justify-between items-center">
                    <button
                      onClick={handleShareList}
                      className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-all font-semibold cursor-pointer"
                    >
                      <Share2 size={13} /> Share List as Text
                    </button>
                    <div className="flex gap-2">
                      <button
                        onClick={handleEstimateCost}
                        className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-all font-semibold cursor-pointer"
                      >
                        Estimate Cost
                      </button>
                      <button
                        onClick={handleClearBought}
                        className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-[rgba(var(--accent-red-rgb),0.08)] border border-[var(--accent-red)]/20 hover:bg-[rgba(var(--accent-red-rgb),0.15)] text-[var(--accent-red)] transition-all font-semibold cursor-pointer"
                      >
                        <Trash2 size={13} /> Clear Checked
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Quick Log FAB */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => {
            setQuickLogItemId('')
            setQuickLogClosing('')
            setQuickLogOpening(0)
            setShowQuickLog(!showQuickLog)
          }}
          className="h-12 w-12 rounded-full bg-[var(--accent-gold)] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-[var(--bg-surface)]"
          title="Quick Log Usage"
        >
          <Plus size={24} className={`transition-transform duration-300 ${showQuickLog ? 'rotate-45' : ''}`} />
        </button>
        
        {showQuickLog && (
          <div className="absolute bottom-16 right-0 w-80 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-5 fade-slide-up text-left z-50">
            <h4 className="text-sm font-bold mb-3 obsidian-font-display text-[var(--text-primary)]">Quick Log Usage</h4>
            <form onSubmit={handleQuickLogSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Select Stock Item</label>
                <select
                  value={quickLogItemId}
                  onChange={e => setQuickLogItemId(e.target.value)}
                  required
                  className="ct-select text-xs"
                >
                  <option value="">-- Choose item --</option>
                  {inventory.map(i => (
                    <option key={i.id} value={i.id}>{i.item_name} ({i.unit})</option>
                  ))}
                </select>
              </div>

              {quickLogItemId && (
                <>
                  <div className="flex justify-between items-center text-xs font-mono bg-[var(--bg-base)] p-2 rounded-lg border border-[var(--border)]">
                    <span>Opening: <strong className="text-[var(--text-primary)]">{quickLogOpening}</strong></span>
                    <span>
                      Used: <strong className="text-[var(--accent-gold)]">
                        {Math.max(0, quickLogOpening - (parseFloat(quickLogClosing) || 0)).toFixed(2)}
                      </strong>
                    </span>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1 uppercase tracking-wider font-semibold">Enter Closing Amount</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 1.5"
                      value={quickLogClosing}
                      onChange={e => setQuickLogClosing(e.target.value)}
                      className="ct-input text-xs font-mono"
                    />
                  </div>
                  <button type="submit" className="w-full py-2 ct-btn-gold rounded-xl text-xs font-bold mt-2 cursor-pointer">
                    Log Usage
                  </button>
                </>
              )}
            </form>
          </div>
        )}
      </div>


      {/* --- setup create/join household modal overlay --- */}
      {showSetupModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="obsidian-glass-card w-full max-w-md p-8 m-4 border border-[var(--border)] shadow-2xl relative">
            <h2 className="text-xl font-bold obsidian-font-display text-[var(--text-primary)] mb-2">Connect Household</h2>
            <p className="text-xs text-[var(--text-muted)] mb-6">Create a shared kitchen database or enter roommate code to sync.</p>

            <div className="flex border-b border-[var(--border)] mb-6">
              <button 
                onClick={() => setSetupMode('create')}
                className={`flex-1 pb-2 text-sm font-semibold border-b-2 transition-all ${setupMode === 'create' ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]' : 'border-transparent text-[var(--text-muted)]'}`}
              >
                Create Household
              </button>
              <button 
                onClick={() => setSetupMode('join')}
                className={`flex-1 pb-2 text-sm font-semibold border-b-2 transition-all ${setupMode === 'join' ? 'border-[var(--accent-gold)] text-[var(--accent-gold)]' : 'border-transparent text-[var(--text-muted)]'}`}
              >
                Join Roommate
              </button>
            </div>

            <form onSubmit={handleSetupHousehold} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5 font-semibold">What is your Name?</label>
                <input
                  type="text"
                  placeholder="e.g. Alex"
                  required
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                  className="ct-input"
                />
              </div>

              {setupMode === 'join' && (
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5 font-semibold">Enter Household Code</label>
                  <input
                    type="text"
                    placeholder="e.g. VK-4821"
                    required
                    value={formCode}
                    onChange={e => setFormCode(e.target.value)}
                    className="ct-input uppercase font-mono"
                  />
                </div>
              )}

              <button 
                type="submit"
                className="w-full mt-6 py-3 ct-btn-gold rounded-xl font-bold text-sm tracking-wide"
              >
                {setupMode === 'create' ? 'Create & Generate Code' : 'Join Household'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD PAYMENT MODAL --- */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="obsidian-glass-card w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold obsidian-font-display text-[var(--text-primary)]">Log Cook Payment</h4>
              <button onClick={() => setShowPaymentModal(false)} className="text-[var(--text-muted)] hover:text-white"><X size={16} /></button>
            </div>
            <form onSubmit={handleAddPayment} className="space-y-4">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 8000"
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  className="ct-input font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                  className="ct-input"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Status</label>
                <select
                  value={paymentStatusSelect}
                  onChange={e => setPaymentStatusSelect(e.target.value)}
                  className="ct-select"
                >
                  <option value="PAID">PAID</option>
                  <option value="PENDING">PENDING</option>
                  <option value="OVERDUE">OVERDUE</option>
                </select>
              </div>
              <button type="submit" className="w-full py-2.5 ct-btn-gold rounded-xl text-xs font-bold">
                Save Payment
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD LOAN MODAL --- */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="obsidian-glass-card w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold obsidian-font-display text-[var(--text-primary)]">Log Loan Entry</h4>
              <button onClick={() => setShowLoanModal(false)} className="text-[var(--text-muted)] hover:text-white"><X size={16} /></button>
            </div>
            <form onSubmit={handleAddLoanTransaction} className="space-y-4">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Loan Amount Advanced (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 2000 (leave 0 if repayment)"
                  value={loanAmountTaken}
                  onChange={e => setLoanAmountTaken(e.target.value)}
                  className="ct-input font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Repayment Received (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 500 (leave 0 if borrowing)"
                  value={loanAmountRepaid}
                  onChange={e => setLoanAmountRepaid(e.target.value)}
                  className="ct-input font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={loanDate}
                  onChange={e => setLoanDate(e.target.value)}
                  className="ct-input"
                />
              </div>
              <button type="submit" className="w-full py-2.5 ct-btn-gold rounded-xl text-xs font-bold">
                Save Record
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD INVENTORY MODAL --- */}
      {showInvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="obsidian-glass-card w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold obsidian-font-display text-[var(--text-primary)]">Add Stock Item</h4>
              <button onClick={() => setShowInvModal(false)} className="text-[var(--text-muted)] hover:text-white"><X size={16} /></button>
            </div>
            <form onSubmit={handleAddInventory} className="space-y-4">
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Onion"
                  value={invItemName}
                  onChange={e => setInvItemName(e.target.value)}
                  className="ct-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">Qty Bought</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 5"
                    value={invQtyBought}
                    onChange={e => setInvQtyBought(e.target.value)}
                    className="ct-input font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">Unit</label>
                  <select
                    value={invUnit}
                    onChange={e => setInvUnit(e.target.value)}
                    className="ct-select"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="pcs">pcs</option>
                    <option value="dozen">dozen</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] text-[var(--text-muted)] mb-1">Date Bought</label>
                <input
                  type="date"
                  required
                  value={invDateAdded}
                  onChange={e => setInvDateAdded(e.target.value)}
                  className="ct-input"
                />
              </div>
              <button type="submit" className="w-full py-2.5 ct-btn-gold rounded-xl text-xs font-bold">
                Save Item
              </button>
            </form>
          </div>
        </div>
      )}



      {/* --- RECIPE COOKED CONFIRMATION DIALOG --- */}
      {showDidYouCookConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="obsidian-glass-card w-full max-w-sm p-6 m-4 relative border border-[var(--border)] shadow-2xl">
            <h4 className="text-md font-bold mb-2 obsidian-font-display text-[var(--text-primary)]">Did you make this?</h4>
            <p className="text-xs text-[var(--text-muted)] mb-6">
              Confirming will automatically log and deduct the required ingredient quantities from your kitchen inventory.
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setShowDidYouCookConfirm(null)}
                className="flex-1 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--text-muted)] hover:text-white transition-colors"
              >
                No, Cancel
              </button>
              <button 
                onClick={() => handleConfirmCooked(showDidYouCookConfirm)}
                className="flex-1 py-2 rounded-xl ct-btn-green text-xs font-bold"
              >
                Yes, Deduct Stock!
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
