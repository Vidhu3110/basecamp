import { useState, useEffect, useRef, useMemo } from 'react'
import { useToast } from '../components/Toast'
import { api } from '../utils/api'
import { PageTransition } from '../components/shared'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Users, Copy, Share2, Plus, Edit2, Check, X, Sparkles, CookingPot,
  ArrowRight, Calendar, CalendarDays, AlertTriangle, Info, ListFilter,
  DollarSign, Landmark, UserCheck, Flame, ArrowUpRight, ArrowDownRight,
  TrendingDown, TrendingUp, CheckCircle, ChevronDown, ChevronRight, HelpCircle,
  ShoppingCart, MessageSquare, Trash2, Send, ChefHat, Utensils, Clock, Star, Zap
} from 'lucide-react'

const DISH_LIBRARY = {
  'Indian': [
    { name: 'Dal Tadka', time: '30 min', difficulty: 'Easy', emoji: '🍲', tags: ['dal', 'onion', 'tomato', 'spices'] },
    { name: 'Aloo Gobi', time: '25 min', difficulty: 'Easy', emoji: '🥔', tags: ['potato', 'cauliflower', 'spices'] },
    { name: 'Palak Paneer', time: '35 min', difficulty: 'Medium', emoji: '🍃', tags: ['spinach', 'paneer', 'cream'] },
    { name: 'Rajma Chawal', time: '45 min', difficulty: 'Easy', emoji: '🫘', tags: ['rajma', 'rice', 'onion'] },
    { name: 'Veg Biryani', time: '60 min', difficulty: 'Hard', emoji: '🍚', tags: ['rice', 'vegetables', 'spices'] },
    { name: 'Chole Bhature', time: '40 min', difficulty: 'Medium', emoji: '🫓', tags: ['chickpeas', 'flour', 'spices'] },
    { name: 'Butter Paneer', time: '40 min', difficulty: 'Medium', emoji: '🧀', tags: ['paneer', 'butter', 'cream', 'tomato'] },
    { name: 'Sambar Rice', time: '35 min', difficulty: 'Easy', emoji: '🍜', tags: ['dal', 'vegetables', 'rice'] },
    { name: 'Pav Bhaji', time: '40 min', difficulty: 'Medium', emoji: '🍞', tags: ['vegetables', 'butter', 'bread'] },
    { name: 'Khichdi', time: '25 min', difficulty: 'Easy', emoji: '🥣', tags: ['rice', 'dal', 'ghee'] },
  ],
  'Asian': [
    { name: 'Fried Rice', time: '20 min', difficulty: 'Easy', emoji: '🍚', tags: ['rice', 'eggs', 'soy sauce', 'vegetables'] },
    { name: 'Hakka Noodles', time: '20 min', difficulty: 'Easy', emoji: '🍜', tags: ['noodles', 'vegetables', 'sauces'] },
    { name: 'Veg Manchurian', time: '30 min', difficulty: 'Medium', emoji: '🥡', tags: ['flour', 'vegetables', 'sauces'] },
    { name: 'Spring Rolls', time: '35 min', difficulty: 'Medium', emoji: '🌯', tags: ['flour', 'cabbage', 'vegetables'] },
    { name: 'Thai Green Curry', time: '35 min', difficulty: 'Medium', emoji: '🥘', tags: ['coconut milk', 'vegetables', 'curry paste'] },
    { name: 'Schezwan Rice', time: '25 min', difficulty: 'Easy', emoji: '🌶️', tags: ['rice', 'schezwan sauce', 'vegetables'] },
  ],
  'Quick': [
    { name: 'Poha', time: '15 min', difficulty: 'Easy', emoji: '🥣', tags: ['poha', 'onion', 'peanuts'] },
    { name: 'Upma', time: '15 min', difficulty: 'Easy', emoji: '🍲', tags: ['sooji', 'onion', 'vegetables'] },
    { name: 'Bread Omelette', time: '10 min', difficulty: 'Easy', emoji: '🍳', tags: ['eggs', 'bread', 'butter', 'onion'] },
    { name: 'Aloo Paratha', time: '20 min', difficulty: 'Easy', emoji: '🫓', tags: ['flour', 'potato', 'spices'] },
    { name: 'Maggi Masala', time: '10 min', difficulty: 'Easy', emoji: '🍝', tags: ['noodles', 'masala'] },
    { name: 'Scrambled Eggs', time: '8 min', difficulty: 'Easy', emoji: '🥚', tags: ['eggs', 'butter', 'salt'] },
    { name: 'Banana Smoothie', time: '5 min', difficulty: 'Easy', emoji: '🥤', tags: ['banana', 'milk', 'honey'] },
    { name: 'Avocado Toast', time: '10 min', difficulty: 'Easy', emoji: '🥑', tags: ['bread', 'avocado', 'lemon'] },
  ],
  'Healthy': [
    { name: 'Moong Dal Chilla', time: '20 min', difficulty: 'Easy', emoji: '🥞', tags: ['moong dal', 'spices', 'onion'] },
    { name: 'Veg Soup', time: '25 min', difficulty: 'Easy', emoji: '🍵', tags: ['vegetables', 'broth', 'spices'] },
    { name: 'Raita Bowl', time: '10 min', difficulty: 'Easy', emoji: '🥛', tags: ['curd', 'cucumber', 'mint'] },
    { name: 'Oats Porridge', time: '10 min', difficulty: 'Easy', emoji: '🥣', tags: ['oats', 'milk', 'fruits'] },
    { name: 'Sprout Salad', time: '10 min', difficulty: 'Easy', emoji: '🥗', tags: ['sprouts', 'onion', 'lemon'] },
    { name: 'Lauki Sabzi', time: '20 min', difficulty: 'Easy', emoji: '🥒', tags: ['bottle gourd', 'spices'] },
    { name: 'Steamed Idli', time: '20 min', difficulty: 'Easy', emoji: '🫓', tags: ['rice batter', 'urad dal'] },
  ],
  'Street Food': [
    { name: 'Aloo Tikki', time: '25 min', difficulty: 'Easy', emoji: '🥔', tags: ['potato', 'spices', 'oil'] },
    { name: 'Bhel Puri', time: '10 min', difficulty: 'Easy', emoji: '🥗', tags: ['puffed rice', 'chutneys', 'onion'] },
    { name: 'Vada Pav', time: '30 min', difficulty: 'Medium', emoji: '🌯', tags: ['potato', 'bun', 'chutneys'] },
    { name: 'Dosa', time: '20 min', difficulty: 'Medium', emoji: '🫓', tags: ['rice batter', 'oil', 'chutney'] },
    { name: 'Samosa', time: '45 min', difficulty: 'Medium', emoji: '🥟', tags: ['flour', 'potato', 'peas'] },
    { name: 'Chaat', time: '15 min', difficulty: 'Easy', emoji: '🍱', tags: ['chickpeas', 'chutneys', 'yogurt'] },
  ],
}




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

  // Meal Planner states
  const [mealPlanRaw, setMealPlanRaw] = useState('')
  const [mealPlan, setMealPlan] = useState([])
  const [mealPlanLoading, setMealPlanLoading] = useState(false)

  // Discover / dish ideas
  const [selectedCuisine, setSelectedCuisine] = useState('Indian')
  const [cardSuggestions, setCardSuggestions] = useState({}) // {[itemId]: {loading, text}}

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
    const qtyUsed = parseFloat(closingInputVal)
    if (isNaN(qtyUsed) || qtyUsed < 0) {
      toast.warning("Specify a valid usage amount.")
      return
    }
    const opening = lastClosings[item.id] !== undefined ? lastClosings[item.id] : item.remaining
    const closing = Math.max(0, opening - qtyUsed)
    try {
      await api.addUsageLog(householdId, {
        inventory_id: item.id,
        qty_used: qtyUsed,
        date: new Date().toISOString().split('T')[0],
        added_by: memberName,
        log_type: ['kg', 'g', 'L', 'ml'].includes(item.unit) ? 'WEIGHT' : 'COUNT',
        opening_wt: opening,
        closing_wt: closing
      })
      // Auto-add to shopping list when stock runs out
      if (closing <= 0) {
        try {
          await api.addShoppingItem(householdId, {
            item_name: item.item_name,
            qty_needed: item.qty_bought,
            unit: item.unit,
            tag: 'LOW_STOCK',
            added_by: memberName
          })
          toast.success(`${item.item_name} used up — auto-added to shopping list!`)
        } catch (_) {
          toast.success("Usage logged! Stock ran out.")
        }
      } else {
        toast.success("Usage logged!")
      }
      setClosingInputVal('')
      setLastClosings(prev => ({ ...prev, [item.id]: closing }))
      setExpandedCardId(null)
      fetchData(householdId)
    } catch (e) {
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

  // --- Meal Planner ---
  const parseMealPlan = (text) => {
    const dayBlocks = text.split('===END_DAY===').filter(b => b.includes('===DAY==='))
    return dayBlocks.map(block => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
      const get = (prefix) => lines.find(l => l.startsWith(prefix))?.slice(prefix.length).trim() || ''

      const parseIngredients = (ingStr) => {
        if (!ingStr) return []
        return ingStr.split(',').map(ing => {
          const parts = ing.trim().split('|')
          const name = parts[0]?.trim() || ''
          const qty = parseFloat(parts[1]) || 0
          const unit = parts[2]?.trim() || 'g'
          const available = inventory.some(i =>
            i.remaining > 0 && (
              i.item_name.toLowerCase().includes(name.toLowerCase()) ||
              name.toLowerCase().includes(i.item_name.toLowerCase())
            )
          )
          return { name, qty, unit, available }
        }).filter(i => i.name)
      }

      return {
        day: get('Day:'),
        meals: [
          { type: 'Breakfast', emoji: '☀️', name: get('Breakfast:'), ingredients: parseIngredients(get('B_Ingredients:')) },
          { type: 'Lunch',     emoji: '🌤️', name: get('Lunch:'),     ingredients: parseIngredients(get('L_Ingredients:')) },
          { type: 'Dinner',    emoji: '🌙', name: get('Dinner:'),    ingredients: parseIngredients(get('D_Ingredients:')) },
        ]
      }
    }).filter(d => d.day)
  }

  const handleGenerateMealPlan = async () => {
    const available = inventory.filter(i => i.remaining > 0)
    setMealPlanLoading(true)
    setMealPlanRaw('')
    setMealPlan([])

    try {
      const token = localStorage.getItem('dashboard_token')
      const response = await fetch('/api/cook/meal-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          household_id: householdId,
          ingredients: available.map(a => ({ item_name: a.item_name, remaining_qty: a.remaining, unit: a.unit }))
        })
      })
      if (!response.ok) throw new Error('Meal plan request failed')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = '', fullText = ''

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
            setMealPlanLoading(false)
            setMealPlan(parseMealPlan(fullText))
            return
          }
          try {
            const data = JSON.parse(raw)
            if (data.error) { toast.error('AI Error: ' + data.error); setMealPlanLoading(false); return }
            if (data.delta) { fullText += data.delta; setMealPlanRaw(fullText) }
          } catch (_) {}
        }
      }
      setMealPlanLoading(false)
      setMealPlan(parseMealPlan(fullText))
    } catch (e) {
      toast.error('Failed to generate meal plan: ' + e.message)
      setMealPlanLoading(false)
    }
  }

  const handleAddMealIngToCart = async (ing, mealName) => {
    try {
      await api.addShoppingItem(householdId, {
        item_name: ing.name,
        qty_needed: ing.qty,
        unit: ing.unit,
        tag: 'FOR_RECIPE',
        recipe_name: mealName,
        added_by: memberName
      })
      toast.success(`${ing.name} added to shopping list!`)
      fetchData(householdId)
    } catch (e) {
      toast.error('Failed to add to shopping list.')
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

  // Inline AI suggestion per inventory card
  const handleCardAISuggest = async (item) => {
    setCardSuggestions(prev => ({ ...prev, [item.id]: { loading: true, text: '' } }))
    const otherItems = inventory
      .filter(i => i.remaining > 0 && i.id !== item.id)
      .map(i => `${i.item_name} (${i.remaining} ${i.unit})`)
      .join(', ')
    const question = `I have ${item.remaining} ${item.unit} of ${item.item_name}. Other ingredients: ${otherItems || 'not much'}. Suggest 3 quick dishes I can make today. Keep it brief — just dish names with a 1-line description each.`
    const token = localStorage.getItem('dashboard_token')
    try {
      const response = await fetch('/api/ai/cook-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ household_id: householdId, question, member_name: memberName, history: [] })
      })
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = '', fullText = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const raw = line.slice(6).trim()
          if (raw === '[DONE]') { setCardSuggestions(prev => ({ ...prev, [item.id]: { loading: false, text: fullText } })); return }
          try {
            const data = JSON.parse(raw)
            if (data.delta) { fullText += data.delta; setCardSuggestions(prev => ({ ...prev, [item.id]: { loading: prev[item.id]?.loading ?? true, text: fullText } })) }
          } catch (_) {}
        }
      }
      setCardSuggestions(prev => ({ ...prev, [item.id]: { loading: false, text: fullText } }))
    } catch (e) {
      setCardSuggestions(prev => ({ ...prev, [item.id]: { loading: false, text: 'AI unavailable right now.' } }))
    }
  }

  // Discover dish → send to AI chat
  const handleDiscoverDish = (dish) => {
    const available = inventory.filter(i => i.remaining > 0).map(i => `${i.item_name} (${i.remaining} ${i.unit})`).join(', ')
    const question = `I want to make ${dish.name}. My current inventory: ${available || 'minimal pantry'}. Give me a full recipe with ingredients needed, what I already have vs what I need to buy, and step-by-step instructions.`
    setActiveSection('ai')
    setTimeout(() => handleSendChat(question), 50)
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
          stroke="#a855f7"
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
              className="fill-[#18181b] stroke-[#a855f7] stroke-2 cursor-pointer hover:r-5 transition-all"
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
    const tagStyle = isLow
      ? { background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' }
      : isRecipe
        ? { background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.25)' }
        : { background: 'var(--surface)', color: 'var(--text-muted)', border: '1px solid var(--border)' }

    return (
      <div key={item.id} className="flex items-center justify-between py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <input type="checkbox" checked={!!item.is_bought} onChange={() => handleToggleShoppingBought(item)}
            className="rounded cursor-pointer" style={{ accentColor: 'var(--accent)', width: 15, height: 15 }} />
          <div>
            <span className="text-sm font-semibold" style={{ color: item.is_bought ? 'var(--text-muted)' : 'var(--text)', textDecoration: item.is_bought ? 'line-through' : 'none', opacity: item.is_bought ? 0.5 : 1 }}>
              {item.item_name}
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider" style={tagStyle}>
                {isLow ? 'Low Stock' : isRecipe ? 'Recipe' : 'Manual'}
              </span>
              {item.recipe_name && <span className="text-[10px] italic" style={{ color: 'var(--text-muted)' }}>({item.recipe_name})</span>}
              <span className="text-[9px]" style={{ color: 'var(--text-muted-2)' }}>by {item.added_by}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono font-bold" style={{ color: 'var(--accent)' }}>{item.qty_needed} {item.unit}</span>
          <button onClick={() => { if (window.confirm('Remove?')) api.deleteShoppingItem(item.id, householdId).then(() => fetchData(householdId)) }}
            className="p-1 transition-colors" style={{ color: 'var(--text-muted)' }}
            onMouseOver={e => e.currentTarget.style.color='#ef4444'} onMouseOut={e => e.currentTarget.style.color='var(--text-muted)'}>
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <PageTransition>
      <div className="min-h-[calc(100vh-140px)] w-full py-2 relative" style={{ color: 'var(--text)' }}>
      <style>{`
        .cook-ai-md { font-size: 0.82rem; line-height: 1.65; color: var(--text-secondary); }
        .cook-ai-md p { margin: 0 0 0.5em; }
        .cook-ai-md p:last-child { margin-bottom: 0; }
        .cook-ai-md ul, .cook-ai-md ol { margin: 0.4em 0 0.6em 1.1em; padding: 0; }
        .cook-ai-md li { margin-bottom: 0.25em; }
        .cook-ai-md strong { color: var(--text); font-weight: 700; }
        .cook-ai-md em { color: var(--text-muted); font-style: italic; }
        .cook-ai-md h1, .cook-ai-md h2, .cook-ai-md h3 {
          color: var(--text); font-weight: 700; margin: 0.6em 0 0.3em;
          font-size: 0.9rem; border-bottom: 1px solid var(--border); padding-bottom: 2px;
        }
        .cook-ai-md h3 { font-size: 0.82rem; border: none; }
        .cook-ai-md code {
          background: var(--bg); border: 1px solid var(--border);
          padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; color: var(--accent-2);
        }
        .cook-ai-md pre { background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; overflow-x: auto; margin: 0.5em 0; }
        .cook-ai-md pre code { background: none; border: none; padding: 0; color: var(--text-secondary); }
        .cook-ai-md blockquote { border-left: 3px solid var(--accent); padding-left: 8px; color: var(--text-muted); margin: 0.4em 0; font-style: italic; }
        .cook-ai-md hr { border: none; border-top: 1px solid var(--border); margin: 0.6em 0; }
        .cook-ai-md table { width: 100%; border-collapse: collapse; font-size: 0.78rem; margin: 0.5em 0; }
        .cook-ai-md th { background: var(--bg); color: var(--accent); padding: 5px 10px; border: 1px solid var(--border); font-weight: 600; }
        .cook-ai-md td { padding: 5px 10px; border: 1px solid var(--border); color: var(--text-secondary); }
        .cook-ai-md tr:hover td { background: var(--accent-light); }
        .ct-nav-btn { display:flex; align-items:center; gap:10px; padding:8px 14px; border-radius:12px; font-size:0.8rem; font-weight:500; transition:all 0.15s; text-align:left; width:100%; white-space:nowrap; color:var(--text-muted); }
        .ct-nav-btn:hover { background:var(--accent-light); color:var(--text); }
        .ct-nav-btn.active { background:var(--accent-light); color:var(--accent); border:1px solid rgba(var(--accent-rgb),0.25); }
        .ct-card { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:22px; }
        .ct-card-accent-l { border-left: 3px solid var(--accent); }
        .ct-input { width:100%; background:var(--bg); border:1px solid var(--border); border-radius:12px; padding:9px 14px; font-size:0.82rem; color:var(--text); outline:none; transition:border 0.15s; }
        .ct-input:focus { border-color:var(--accent); }
        .ct-btn { padding:8px 18px; border-radius:12px; font-size:0.78rem; font-weight:600; transition:all 0.15s; cursor:pointer; }
        .ct-btn-primary { background:var(--accent); color:#fff; border:none; }
        .ct-btn-primary:hover { opacity:0.88; }
        .ct-btn-ghost { background:transparent; border:1px solid var(--border); color:var(--text-muted); }
        .ct-btn-ghost:hover { background:var(--accent-light); color:var(--text); border-color:rgba(var(--accent-rgb),0.3); }
        .ct-label { display:block; font-size:0.68rem; text-transform:uppercase; letter-spacing:0.06em; font-weight:600; color:var(--text-muted); margin-bottom:5px; }
      `}</style>

      {/* --- Header Bar --- */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 mb-6 fade-slide-up" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl" style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}>
            <ChefHat size={18} />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight" style={{ color: 'var(--text)' }}>Cook Tracker</h1>
            {householdCode && (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] font-mono font-bold tracking-widest" style={{ color: 'var(--accent)' }}>{householdCode}</span>
                <button onClick={handleShareCode} title="Copy code" style={{ color: 'var(--text-muted)' }} className="hover:opacity-70 transition-opacity">
                  <Copy size={10} />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* WS indicator */}
          <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
            <span className={`h-1.5 w-1.5 rounded-full ${wsStatus === 'online' ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
            {wsStatus === 'online' ? 'Live' : 'Offline'}
          </div>

          {/* Members */}
          <div className="flex -space-x-2">
            {members.map((mem, idx) => {
              const isOnline = (Date.now() - new Date(mem.last_seen).getTime()) / 1000 < 30
              return (
                <div key={idx} title={`${mem.member_name} (${isOnline ? 'Online' : 'Offline'})`}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white relative"
                  style={{ background: 'linear-gradient(135deg, var(--accent-2), var(--accent))', border: '2px solid var(--bg)' }}>
                  {mem.member_name[0]?.toUpperCase()}
                  <span className={`absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-gray-400'}`} style={{ border: '1.5px solid var(--bg)' }} />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* --- Main Dashboard Container --- */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start fade-slide-up">
        {/* Left Sticky Sidebar */}
        <aside className="lg:sticky lg:top-[100px] flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-visible gap-1 p-1 scrollbar-hide shrink-0 z-30"
          style={{ borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}
        >
          {[
            { id: 'overview',   label: 'Overview',        icon: Users },
            { id: 'meal-plan',  label: 'Meal Planner',    icon: CalendarDays },
            { id: 'discover',   label: 'Discover Dishes', icon: ChefHat },
            { id: 'inventory',  label: 'Inventory',       icon: CookingPot },
            { id: 'ai',         label: 'AI Assistant',    icon: Sparkles },
            { id: 'shopping',   label: 'Shopping List',   icon: ShoppingCart },
            { id: 'profile',    label: 'Profile & Pay',   icon: DollarSign },
            { id: 'loan',       label: 'Loans',           icon: Landmark },
            { id: 'attendance', label: 'Attendance',      icon: Calendar },
          ].map(sect => {
            const isActive = activeSection === sect.id
            return (
              <button
                key={sect.id}
                onClick={() => setActiveSection(sect.id)}
                className={`ct-nav-btn ${isActive ? 'active' : ''}`}
              >
                <sect.icon size={15} />
                <span>{sect.label}</span>
                {sect.id === 'shopping' && badgeCount > 0 && (
                  <span className={`ml-auto px-1.5 py-0.5 text-[9px] font-bold rounded-full ${lowStockPending.length > 0 ? 'bg-red-500 text-white animate-pulse' : 'text-[var(--text-muted)]'}`}
                    style={lowStockPending.length === 0 ? { background: 'var(--border)', border: '1px solid var(--border)' } : {}}>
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
            <div className="space-y-6 fade-slide-up">
              {/* Stat Cards Grid */}
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Net Salary', value: `₹${stats.netSalary.toFixed(0)}`, sub: `Deductions: ₹${stats.deductions.toFixed(0)}`, icon: TrendingUp, color: 'var(--accent)' },
                  { label: 'Loan Outstanding', value: `₹${stats.outstanding.toFixed(0)}`, sub: 'Owes to household', icon: TrendingDown, color: '#ef4444' },
                  { label: 'Days Present', value: `${stats.presentDays}`, sub: `${stats.absentDays} unauthorized absences`, icon: UserCheck, color: '#22c55e' },
                  { label: 'Low Stock Items', value: `${stats.lowStockCount}`, sub: `${stats.suspiciousCount} suspicious logs`, icon: AlertTriangle, color: stats.lowStockCount > 0 ? '#ef4444' : 'var(--accent)' },
                ].map(({ label, value, sub, icon: Icon, color }) => (
                  <div key={label} className="ct-card flex flex-col gap-3" style={{ borderLeft: `3px solid ${color}` }}>
                    <span className="ct-label">{label}</span>
                    <div className="flex items-end justify-between">
                      <span className="text-2xl font-bold font-mono" style={{ color }}>{value}</span>
                      <Icon size={18} style={{ color, opacity: 0.6 }} />
                    </div>
                    <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{sub}</span>
                  </div>
                ))}
              </div>

              {/* Today's Cook Ideas */}
              <div className="ct-card">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <ChefHat size={16} style={{ color: 'var(--accent)' }} />
                    <h3 className="text-base font-bold" style={{ color: 'var(--text)' }}>What to cook today?</h3>
                  </div>
                  <button
                    onClick={() => setActiveSection('discover')}
                    className="text-[10px] font-semibold tracking-wide transition-colors" style={{ color: 'var(--accent)' }}
                  >
                    Browse all dishes →
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inventory.length === 0 ? (
                    <p className="text-xs italic" style={{ color: 'var(--text-muted)' }}>Add inventory items to get dish ideas.</p>
                  ) : (
                    <>
                      {[
                        { label: '🍳 Cook with what I have', q: `Based on my kitchen inventory: ${inventory.filter(i=>i.remaining>0).map(i=>i.item_name).join(', ')} — suggest 3 dishes I can cook right now.` },
                        { label: '⚡ Quick meal (<20 min)', q: `My ingredients: ${inventory.filter(i=>i.remaining>0).map(i=>i.item_name).join(', ')}. What quick meal under 20 minutes can I make?` },
                        { label: '🥗 Something healthy', q: `From my available ingredients: ${inventory.filter(i=>i.remaining>0).map(i=>i.item_name).join(', ')} — what's a healthy dish I can make today?` },
                        { label: '🌶️ Spicy option', q: `I have: ${inventory.filter(i=>i.remaining>0).map(i=>i.item_name).join(', ')}. Suggest a spicy Indian dish I can cook with these.` },
                        { label: '🍱 Use low-stock items', q: `These ingredients are running low: ${inventory.filter(i=>i.remaining_pct < 40 && i.remaining > 0).map(i=>i.item_name).join(', ') || 'various items'}. What dish should I cook to use them before they run out?` },
                      ].map(chip => (
                        <button
                          key={chip.label}
                          onClick={() => { setActiveSection('ai'); setTimeout(() => handleSendChat(chip.q), 50) }}
                          className="text-[11px] px-3 py-1.5 rounded-full transition-all font-medium cursor-pointer"
                          style={{ background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.2)' }}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </>
                  )}
                </div>
                {inventory.filter(i => i.remaining_pct < 20 && i.remaining > 0).length > 0 && (
                  <div className="mt-3 pt-3 flex items-center gap-2" style={{ borderTop: '1px solid var(--border)' }}>
                    <AlertTriangle size={11} className="text-amber-400 shrink-0" />
                    <p className="text-[10px] text-amber-400">
                      Running low: {inventory.filter(i => i.remaining_pct < 20 && i.remaining > 0).map(i => i.item_name).join(', ')}
                    </p>
                  </div>
                )}
              </div>

              {/* Kitchen Activity Log */}
              <div className="ct-card">
                <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text)' }}>Kitchen Activity Log</h3>
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 custom-scroll">
                  {attendance.length === 0 && inventory.length === 0 && loans.length === 0 && (
                    <p className="text-center py-8 text-xs italic" style={{ color: 'var(--text-muted)' }}>No actions logged yet.</p>
                  )}
                  {inventory.slice(0, 5).map((inv, i) => (
                    <div key={`inv-${i}`} className="flex justify-between items-center text-xs py-2" style={{ borderBottom: '1px dashed var(--border)' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>📦 <span className="font-semibold" style={{ color: 'var(--accent)' }}>{inv.item_name}</span> — {inv.qty_bought} {inv.unit} added</span>
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>by {inv.added_by}</span>
                    </div>
                  ))}
                  {loans.slice(0, 5).map((ln, i) => (
                    <div key={`ln-${i}`} className="flex justify-between items-center text-xs py-2" style={{ borderBottom: '1px dashed var(--border)' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {ln.amount_taken > 0
                          ? <span>💸 Loan: <span style={{ color: '#ef4444' }}>₹{ln.amount_taken}</span></span>
                          : <span>💰 Repaid: <span style={{ color: '#22c55e' }}>₹{ln.amount_repaid}</span></span>}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{getRelativeTimeLabel(ln.date)} · {ln.added_by}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Profile & Salary */}
          {activeSection === 'profile' && (
            <div className="space-y-6 fade-slide-up">
              <div className="ct-card p-6" style={{ borderLeft: '2px solid var(--accent)' }}>
                {editSalaryMode ? (
                  <div className="w-full space-y-4">
                    <h4 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--text)' }}>Edit Cook Profile</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="ct-label">Cook Name</label>
                        <input
                          type="text"
                          placeholder="e.g. Laxmi Di"
                          value={editNameVal}
                          onChange={e => setEditNameVal(e.target.value)}
                          className="ct-input w-full"
                        />
                      </div>
                      <div>
                        <label className="ct-label">Monthly Salary (₹)</label>
                        <input
                          type="number"
                          placeholder="e.g. 5000"
                          value={editSalaryVal}
                          onChange={e => setEditSalaryVal(e.target.value)}
                          className="ct-input w-full"
                        />
                      </div>
                      <div>
                        <label className="ct-label">Join Date</label>
                        <input
                          type="date"
                          value={editJoinDateVal}
                          onChange={e => setEditJoinDateVal(e.target.value)}
                          className="ct-input w-full"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button
                        onClick={() => setEditSalaryMode(false)}
                        className="ct-btn ct-btn-ghost px-4 py-2 text-sm font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSaveSalary}
                        className="px-4 py-2 rounded-xl text-sm font-medium text-white transition-colors"
                        style={{ background: '#22c55e' }}
                      >
                        Save Profile
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    {/* Avatar Initials Circle and Name */}
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold" style={{ background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.3)' }}>
                        {profile.name ? profile.name.slice(0, 2).toUpperCase() : 'CK'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
                            {profile.name || 'Set Cook Name'}
                          </h3>
                          <button
                            onClick={() => {
                              setEditNameVal(profile.name || '')
                              setEditSalaryVal(String(profile.monthly_salary || 0))
                              setEditJoinDateVal(profile.join_date || '')
                              setEditSalaryMode(true)
                            }}
                            className="ct-btn ct-btn-ghost p-1 rounded"
                            title="Edit Profile"
                          >
                            <Edit2 size={11} />
                          </button>
                        </div>
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          Joined: {profile.join_date || 'No date set'}
                        </p>
                      </div>
                    </div>

                    {/* Inline Salary Edit */}
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-mono font-bold" style={{ color: 'var(--accent)' }}>
                          ₹{profile.monthly_salary} <span className="text-xs" style={{ color: 'var(--text-muted)' }}>/ month</span>
                        </span>
                        <button
                          onClick={() => {
                            setEditNameVal(profile.name || '')
                            setEditSalaryVal(String(profile.monthly_salary || 0))
                            setEditJoinDateVal(profile.join_date || '')
                            setEditSalaryMode(true)
                          }}
                          className="ct-btn ct-btn-ghost p-1.5 rounded-lg"
                        >
                          <Edit2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Payment status pills */}
                <div className="mt-8 flex items-center justify-between pt-6" style={{ borderTop: '1px solid var(--border)' }}>
                  <span className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--text-muted)' }}>Payment Status</span>
                  <div className="flex items-center gap-2">
                    {[
                      { key: 'PAID', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.25)' },
                      { key: 'PENDING', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.12)', border: 'rgba(168, 85, 247, 0.25)' },
                      { key: 'OVERDUE', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.25)' }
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
              <div className="ct-card p-6">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>Payment Log</h3>
                  <button
                    onClick={() => setShowPaymentModal(true)}
                    className="ct-btn ct-btn-ghost flex items-center gap-1 text-xs px-3 py-1.5"
                  >
                    <Plus size={13} /> Log Payment
                  </button>
                </div>

                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 custom-scroll">
                  {payments.length === 0 ? (
                    <div className="text-center py-10 text-xs italic" style={{ color: 'var(--text-muted)' }}>No payments recorded.</div>
                  ) : (
                    payments.map(pay => {
                      return (
                        <div key={pay.id} className="flex justify-between items-center p-3 rounded-xl transition-colors" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                          <div className="space-y-1">
                            <span className="text-sm font-bold font-mono" style={{ color: 'var(--accent)' }}>₹{pay.amount}</span>
                            <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              Paid by <span className="font-semibold" style={{ color: 'var(--text)' }}>{pay.added_by}</span> on {pay.date}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${pay.status === 'PAID' ? 'bg-emerald-900/30 text-emerald-400 border border-emerald-500/30' : pay.status === 'OVERDUE' ? 'bg-red-900/30 text-red-400 border border-red-500/30' : 'bg-purple-900/30 text-purple-400 border border-purple-500/30'}`}>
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
              <div className="ct-card p-6 flex flex-col md:flex-row items-center justify-between gap-8" style={{ borderLeft: '2px solid #ef4444' }}>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>Repayment Analysis</h3>
                  <p className="text-xs max-w-sm" style={{ color: 'var(--text-muted)' }}>
                    Monitors outstanding loan balances advanced to the cook, auto-calculated on repayments.
                  </p>

                  <div className="grid grid-cols-3 gap-6 pt-4">
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Total Borrowed</span>
                      <span className="text-sm font-bold font-mono" style={{ color: 'var(--text)' }}>
                        ₹{loans.reduce((acc, curr) => acc + (curr.amount_taken || 0), 0)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Total Repaid</span>
                      <span className="text-sm font-bold font-mono" style={{ color: '#10b981' }}>
                        ₹{loans.reduce((acc, curr) => acc + (curr.amount_repaid || 0), 0)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Outstanding</span>
                      <span className="text-sm font-bold font-mono" style={{ color: '#ef4444' }}>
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
                        <circle cx="64" cy="64" r={radius} stroke="var(--border)" strokeWidth="8" fill="transparent" />
                        <circle
                          cx="64" cy="64" r={radius}
                          stroke="var(--accent)" strokeWidth="8" fill="transparent"
                          strokeDasharray={circumference}
                          strokeDashoffset={offset}
                          strokeLinecap="round"
                          className="transition-all duration-500 ease-out"
                        />
                      </svg>
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center mt-[-3px]">
                        <span className="text-xl font-bold font-mono" style={{ color: 'var(--accent)' }}>{pct}%</span>
                        <span className="text-[8px] uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Repaid</span>
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Transactions Log */}
              <div className="ct-card p-6">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
                  <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>Transaction History</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAIQuery('EMI Breakdown suggested plan for loan')}
                      className="ct-btn ct-btn-ghost text-xs px-3 py-1.5" style={{ color: '#3b82f6' }}
                    >
                      🤖 EMI Breakdown
                    </button>
                    <button
                      onClick={() => setShowLoanModal(true)}
                      className="ct-btn ct-btn-ghost flex items-center gap-1 text-xs px-3 py-1.5"
                    >
                      <Plus size={13} /> Add Record
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scroll">
                  {loans.length === 0 ? (
                    <div className="text-center py-10 text-xs italic" style={{ color: 'var(--text-muted)' }}>No transactions advanced.</div>
                  ) : (
                    loans.map(ln => {
                      const isRepayment = ln.amount_repaid > 0
                      return (
                        <div key={ln.id} className="flex justify-between items-center p-3 rounded-xl transition-colors" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 rounded-lg" style={{ color: isRepayment ? '#10b981' : '#ef4444', background: isRepayment ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)' }}>
                              {isRepayment ? <ArrowDownRight size={15} /> : <ArrowUpRight size={15} />}
                            </div>
                            <div className="space-y-0.5">
                              <span className="text-sm font-bold font-mono" style={{ color: isRepayment ? '#10b981' : '#ef4444' }}>
                                ₹{isRepayment ? ln.amount_repaid : ln.amount_taken}
                              </span>
                              <div className="text-[9px]" style={{ color: 'var(--text-muted)' }}>
                                {isRepayment ? 'Repayment logged' : 'Loan advanced'} · by {ln.added_by}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{ln.date}</span>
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
              <div className="ct-card p-6" style={{ borderLeft: '2px solid #10b981' }}>
                <div className="flex justify-between items-center mb-6">
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>Attendance Sheet</h3>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Click day cell to cycle state.</p>
                  </div>
                  <div className="flex gap-4 text-xs font-semibold font-mono" style={{ color: 'var(--text-muted)' }}>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: '#10b981' }} /> Present</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: '#ef4444' }} /> Absent</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} /> Holiday</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: 'var(--border)' }} /> Off</span>
                  </div>
                </div>

                {/* Calendar mon-sun grid */}
                <div className="grid grid-cols-7 gap-3 text-center mb-6">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                    <span key={day} className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{day}</span>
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
                        className={`h-12 border rounded-xl flex flex-col items-center justify-between p-1 text-xs transition-colors ${statusColors[item.status]}`}
                        style={{ '--hover-border': 'var(--accent)' }}
                      >
                        <span className="font-semibold">{item.day}</span>
                        <span className="h-1.5 w-1.5 rounded-full" style={{
                          backgroundColor: item.status === 'PRESENT' ? '#10b981' :
                                           item.status === 'ABSENT' ? '#ef4444' :
                                           item.status === 'HOLIDAY' ? 'var(--accent)' : 'transparent'
                        }} />
                      </button>
                    )
                  })}
                </div>

                {/* Deductions footer */}
                <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <Info size={14} style={{ color: '#ef4444' }} />
                    <span>Unauthorized absences this month: <strong className="font-mono" style={{ color: 'var(--text)' }}>{stats.absentDays} days</strong></span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Deduction amount:</span>
                    <span className="text-xl font-mono font-bold" style={{ color: '#ef4444' }}>
                      -₹{stats.deductions.toFixed(0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. Inventory Tracker */}
          {activeSection === 'inventory' && (
            <div className="space-y-5 fade-slide-up">
              {/* Header bar */}
              <div className="flex justify-between items-center pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text)' }}>Kitchen Stock</h3>
                <button onClick={() => { setInvItemName(''); setInvQtyBought(''); setShowInvModal(true) }}
                  className="ct-btn ct-btn-ghost flex items-center gap-1.5" style={{ fontSize: '0.75rem' }}>
                  <Plus size={13} /> Add Item
                </button>
              </div>

              {inventory.length === 0 ? (
                <div className="ct-card p-10 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>No inventory tracked yet. Add items to begin.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {inventory.map(item => {
                    const isLow = item.remaining_pct < 20
                    const isAmber = item.remaining_pct >= 20 && item.remaining_pct <= 50
                    const barColor = isLow ? '#ef4444' : isAmber ? 'var(--accent-2)' : '#22c55e'
                    const isExpanded = expandedCardId === item.id
                    const latestLog = item.usage_history?.length > 0 ? item.usage_history[item.usage_history.length - 1] : null

                    return (
                      <div key={item.id}
                        className={`ct-card flex flex-col justify-between transition-all cursor-pointer ${isExpanded ? 'ring-2' : ''}`}
                        style={{ borderLeft: `3px solid ${barColor}`, ...(isExpanded ? { '--tw-ring-color': 'var(--accent)', outline: '2px solid rgba(var(--accent-rgb),0.3)' } : {}) }}
                        onClick={(e) => {
                          if (e.target.closest('form') || e.target.closest('button') || e.target.closest('input')) return
                          setExpandedCardId(isExpanded ? null : item.id)
                        }}
                      >
                        <div>
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold" style={{ color: 'var(--text)' }}>{item.item_name}</span>
                                {latestLog?.suspicious === 1 && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase animate-pulse" style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444440' }}>⚠ Spike</span>
                                )}
                              </div>
                              {item.category && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded w-max mt-1 block" style={{ background: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>{item.category}</span>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <button onClick={(e) => { e.stopPropagation(); if (!cardSuggestions[item.id]) handleCardAISuggest(item); else setCardSuggestions(prev => { const n={...prev}; delete n[item.id]; return n }) }}
                                className="text-[10px] px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-all"
                                style={{ background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.25)' }}>
                                <Sparkles size={9} />{cardSuggestions[item.id] ? 'Hide' : 'Ideas'}
                              </button>
                              <button onClick={() => setExpandedCardId(isExpanded ? null : item.id)}
                                className="text-[10px] px-2 py-0.5 rounded font-semibold transition-all"
                                style={{ background: 'var(--surface)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                                {isExpanded ? '▲' : 'Log'}
                              </button>
                              <button onClick={() => { if (window.confirm(`Delete ${item.item_name}?`)) api.deleteInventory(item.id, householdId, memberName).then(() => fetchData(householdId)) }}
                                className="p-1 rounded transition-all" style={{ color: '#ef4444' }}>
                                <X size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full h-1.5 rounded-full overflow-hidden mb-3" style={{ background: 'var(--border)' }}>
                            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${item.remaining_pct}%`, background: barColor }} />
                          </div>

                          <div className="flex justify-between text-[10px] font-mono mb-1" style={{ color: 'var(--text-muted)' }}>
                            <span>Remaining: <strong style={{ color: 'var(--text)' }}>{item.remaining} {item.unit}</strong> ({item.remaining_pct.toFixed(0)}%)</span>
                            <span>Bought: {item.qty_bought} {item.unit}</span>
                          </div>
                          <div className="text-[9px] italic" style={{ color: 'var(--text-muted)' }}>
                            {latestLog ? `Last: ${timeAgo(latestLog.date)} by ${latestLog.added_by}` : 'Never logged'}
                          </div>
                        </div>

                        {/* AI Cook Ideas Panel */}
                        {cardSuggestions[item.id] && (
                          <div className="mt-3 pt-3 border-dashed" style={{ borderTop: '1px dashed rgba(var(--accent-rgb),0.25)' }}>
                            <div className="flex items-center gap-1.5 mb-2">
                              <Sparkles size={10} style={{ color: 'var(--accent)' }} />
                              <span className="text-[9px] uppercase tracking-wider font-bold" style={{ color: 'var(--accent)' }}>AI Cook Ideas</span>
                            </div>
                            {cardSuggestions[item.id].loading ? (
                              <div className="flex items-center gap-1.5 py-1">
                                {[0, 150, 300].map(d => (
                                  <span key={d} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: 'var(--accent)', animationDelay: `${d}ms` }} />
                                ))}
                              </div>
                            ) : (
                              <div className="cook-ai-md">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{cardSuggestions[item.id].text}</ReactMarkdown>
                              </div>
                            )}
                            <button
                              onClick={() => { setActiveSection('ai'); setTimeout(() => handleSendChat(`Tell me more about cooking with ${item.item_name}. Full recipe please!`), 50) }}
                              className="mt-2 text-[10px] font-semibold transition-colors" style={{ color: 'var(--accent)' }}
                            >
                              Get full recipe in AI chat →
                            </button>
                          </div>
                        )}

                        {/* Expanded: sparkline + log form */}
                        {isExpanded && (
                          <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px dashed var(--border)' }}>
                            {item.usage_history?.length > 0 && (
                              <div>
                                <span className="text-[9px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>Usage Trend</span>
                                <div className="mt-1 p-2 rounded-lg flex justify-center h-[50px]" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                                  {drawSparkline(item.usage_history)}
                                </div>
                              </div>
                            )}
                            <form onSubmit={(e) => { e.preventDefault(); handleLogUnified(item) }}
                              className="p-3 rounded-xl space-y-2" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                              <div className="flex justify-between text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                                <span>In stock: <strong style={{ color: 'var(--text)' }}>{item.remaining} {item.unit}</strong></span>
                                <span>After log: <strong style={{ color: parseFloat(closingInputVal) >= item.remaining ? '#ef4444' : 'var(--accent)' }}>
                                  {Math.max(0, item.remaining - (parseFloat(closingInputVal) || 0)).toFixed(2)} {item.unit}
                                </strong></span>
                              </div>
                              <div className="flex gap-2">
                                <input type="number" step="any" required min="0" placeholder={`How much did you use? (${item.unit})`}
                                  value={closingInputVal} onChange={e => setClosingInputVal(e.target.value)}
                                  className="ct-input flex-1 font-mono" style={{ fontSize: '0.75rem', padding: '6px 10px' }} />
                                <button type="submit" className="ct-btn ct-btn-primary" style={{ padding: '6px 14px', fontSize: '0.75rem' }}>Log</button>
                              </div>
                              {parseFloat(closingInputVal) >= item.remaining && closingInputVal && (
                                <p className="text-[9px] font-semibold" style={{ color: '#f59e0b' }}>
                                  ⚠ Stock will run out — will auto-add to shopping list
                                </p>
                              )}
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

          {/* Meal Planner Section */}
          {activeSection === 'meal-plan' && (
            <div className="space-y-5 fade-slide-up">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                <div>
                  <h3 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                    <CalendarDays size={18} style={{ color: 'var(--accent)' }} /> AI Meal Planner
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    7-day plan built around your current inventory · tap red tags to add missing items to cart
                  </p>
                </div>
                <button
                  onClick={handleGenerateMealPlan}
                  disabled={mealPlanLoading || inventory.length === 0}
                  className="ct-btn ct-btn-primary flex items-center gap-2 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ padding: '9px 20px' }}
                >
                  {mealPlanLoading ? (
                    <>{[0,150,300].map(d => <span key={d} className="w-1.5 h-1.5 rounded-full bg-white animate-bounce" style={{ animationDelay:`${d}ms` }} />)} Generating…</>
                  ) : (
                    <><Sparkles size={14} /> {mealPlan.length > 0 ? 'Regenerate' : 'Generate Plan'}</>
                  )}
                </button>
              </div>

              {/* Streaming preview while loading */}
              {mealPlanLoading && mealPlanRaw && (
                <div className="ct-card p-4" style={{ borderLeft: '3px solid var(--accent)' }}>
                  <p className="text-[10px] uppercase font-bold mb-2" style={{ color: 'var(--accent)' }}>Building your plan…</p>
                  <pre className="text-[10px] font-mono overflow-hidden max-h-28" style={{ color: 'var(--text-muted)', whiteSpace: 'pre-wrap' }}>
                    {mealPlanRaw.slice(-400)}
                  </pre>
                </div>
              )}

              {/* Empty states */}
              {!mealPlanLoading && mealPlan.length === 0 && inventory.length === 0 && (
                <div className="ct-card p-10 text-center">
                  <p className="text-xs italic" style={{ color: 'var(--text-muted)' }}>Add inventory items first so AI can build a plan around what you have.</p>
                </div>
              )}
              {!mealPlanLoading && mealPlan.length === 0 && inventory.length > 0 && (
                <div className="ct-card p-12 text-center space-y-2">
                  <CalendarDays size={38} className="mx-auto opacity-20" style={{ color: 'var(--accent)' }} />
                  <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Ready to plan your week?</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    AI will schedule 3 meals/day for 7 days using your {inventory.filter(i => i.remaining > 0).length} stocked items.
                    Missing ingredients show as red tags — tap to add to cart.
                  </p>
                </div>
              )}

              {/* Day cards */}
              {mealPlan.length > 0 && (
                <div className="space-y-4">
                  {mealPlan.map((day, di) => {
                    const totalMissing = day.meals.reduce((n, m) => n + m.ingredients.filter(i => !i.available).length, 0)
                    return (
                      <div key={di} className="ct-card" style={{ borderLeft: `3px solid ${totalMissing === 0 ? '#22c55e' : 'var(--accent)'}` }}>
                        {/* Day header */}
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-bold text-sm" style={{ color: 'var(--text)' }}>{day.day}</h4>
                          <div className="flex items-center gap-2">
                            {totalMissing === 0
                              ? <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(34,197,94,0.1)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.2)' }}>✓ All stocked</span>
                              : <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(var(--accent-rgb),0.1)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.2)' }}>{totalMissing} missing</span>
                            }
                          </div>
                        </div>

                        {/* Meal columns */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {day.meals.map((meal, mi) => {
                            const missing = meal.ingredients.filter(i => !i.available)
                            return (
                              <div key={mi} className="p-3 rounded-xl space-y-2" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm">{meal.emoji}</span>
                                  <span className="text-[10px] uppercase tracking-wider font-bold" style={{ color: 'var(--text-muted)' }}>{meal.type}</span>
                                </div>
                                <p className="text-xs font-bold leading-snug" style={{ color: 'var(--text)' }}>{meal.name || '—'}</p>
                                <div className="flex flex-wrap gap-1">
                                  {meal.ingredients.map((ing, ii) => (
                                    ing.available ? (
                                      <span key={ii} className="text-[9px] px-1.5 py-0.5 rounded border"
                                        style={{ background: 'rgba(34,197,94,0.07)', color: '#10b981', borderColor: 'rgba(34,197,94,0.2)' }}>
                                        ✓ {ing.name}
                                      </span>
                                    ) : (
                                      <button key={ii}
                                        onClick={() => handleAddMealIngToCart(ing, meal.name)}
                                        className="text-[9px] px-1.5 py-0.5 rounded border transition-all hover:opacity-80 cursor-pointer"
                                        style={{ background: 'rgba(239,68,68,0.08)', color: '#ef4444', borderColor: 'rgba(239,68,68,0.2)' }}
                                        title={`Add ${ing.name} (${ing.qty}${ing.unit}) to shopping list`}
                                      >
                                        + {ing.name} <span className="opacity-60">{ing.qty}{ing.unit}</span>
                                      </button>
                                    )
                                  ))}
                                </div>
                                {missing.length > 0 && (
                                  <button
                                    onClick={() => missing.forEach(ing => handleAddMealIngToCart(ing, meal.name))}
                                    className="text-[9px] font-semibold transition-colors hover:opacity-80"
                                    style={{ color: 'var(--accent)' }}
                                  >
                                    + Add all {missing.length} missing →
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}

                  {/* Add all missing across entire plan */}
                  {mealPlan.some(d => d.meals.some(m => m.ingredients.some(i => !i.available))) && (
                    <div className="ct-card p-4 flex items-center justify-between" style={{ borderLeft: '3px solid #3b82f6' }}>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>Missing ingredients across the week</p>
                        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {[...new Set(mealPlan.flatMap(d => d.meals.flatMap(m => m.ingredients.filter(i => !i.available).map(i => i.name))))].join(', ')}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          const allMissing = mealPlan.flatMap(d =>
                            d.meals.flatMap(m => m.ingredients.filter(i => !i.available).map(i => ({ ing: i, meal: m.name })))
                          )
                          const seen = new Set()
                          allMissing.filter(({ ing }) => {
                            if (seen.has(ing.name)) return false
                            seen.add(ing.name)
                            return true
                          }).forEach(({ ing, meal }) => handleAddMealIngToCart(ing, meal))
                        }}
                        className="ct-btn ct-btn-primary shrink-0 text-xs"
                        style={{ padding: '7px 16px' }}
                      >
                        <ShoppingCart size={12} className="inline mr-1" /> Add all to cart
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Discover Section */}
          {activeSection === 'discover' && (
            <div className="space-y-6 fade-slide-up">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text)' }}>
                    <ChefHat size={20} style={{ color: 'var(--accent)' }} /> Discover Dishes
                  </h3>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Tap any dish to get a full AI recipe with your current inventory</p>
                </div>
                {inventory.length > 0 && (
                  <div className="text-xs ct-card px-3 py-1.5" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-bold" style={{ color: 'var(--accent)' }}>{inventory.filter(i => i.remaining > 0).length}</span> items in stock
                  </div>
                )}
              </div>

              {/* Cuisine Tabs */}
              <div className="flex gap-2 flex-wrap">
                {['Indian', 'Asian', 'Quick', 'Healthy', 'Street Food'].map(cuisine => (
                  <button
                    key={cuisine}
                    onClick={() => setSelectedCuisine(cuisine)}
                    className="px-4 py-1.5 rounded-full text-xs font-semibold border transition-all"
                    style={selectedCuisine === cuisine
                      ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }
                      : { background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                  >
                    {{ Indian:'🍛', Asian:'🍜', Quick:'⚡', Healthy:'🥗', 'Street Food':'🌮' }[cuisine]} {cuisine}
                  </button>
                ))}
              </div>

              {/* Inventory match helper */}
              {inventory.length > 0 && (
                <div className="text-[10px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                  <span className="h-2 w-2 rounded-full inline-block" style={{ background: '#10b981' }} /> Green ring = you have most ingredients
                  <span className="h-2 w-2 rounded-full inline-block ml-2" style={{ background: 'var(--border)' }} /> Grey = need to buy more
                </div>
              )}

              {/* Dish Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(DISH_LIBRARY[selectedCuisine] || []).map((dish, idx) => {
                  const inventoryNames = inventory.filter(i => i.remaining > 0).map(i => i.item_name.toLowerCase())
                  const matchCount = dish.tags.filter(tag => inventoryNames.some(n => n.includes(tag) || tag.includes(n))).length
                  const matchPct = Math.round((matchCount / dish.tags.length) * 100)
                  const hasIngredients = matchPct >= 50

                  return (
                    <div
                      key={idx}
                      className="ct-card p-5 flex flex-col gap-3 transition-all hover:scale-[1.02] cursor-pointer group"
                      style={{ borderColor: hasIngredients ? 'rgba(16,185,129,0.3)' : 'var(--border)' }}
                      onClick={() => handleDiscoverDish(dish)}
                    >
                      {/* Emoji + Name */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-3xl">{dish.emoji}</span>
                          <h4 className="text-sm font-bold mt-1" style={{ color: 'var(--text)' }}>{dish.name}</h4>
                        </div>
                        {inventory.length > 0 && (
                          <div className="text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 mt-1"
                            style={hasIngredients
                              ? { background: 'rgba(16,185,129,0.1)', color: '#10b981', borderColor: 'rgba(16,185,129,0.3)' }
                              : { background: 'var(--surface)', color: 'var(--text-muted)', borderColor: 'var(--border)' }}>
                            {matchPct}% match
                          </div>
                        )}
                      </div>

                      {/* Meta row */}
                      <div className="flex items-center gap-3 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        <span className="flex items-center gap-1"><Clock size={10} /> {dish.time}</span>
                        <span className="px-1.5 py-0.5 rounded border text-[9px] font-semibold"
                          style={dish.difficulty === 'Easy'
                            ? { background: 'rgba(16,185,129,0.1)', color: '#10b981', borderColor: 'rgba(16,185,129,0.2)' }
                            : dish.difficulty === 'Medium'
                              ? { background: 'rgba(245,158,11,0.1)', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.2)' }
                              : { background: 'rgba(239,68,68,0.1)', color: '#ef4444', borderColor: 'rgba(239,68,68,0.2)' }}>
                          {dish.difficulty}
                        </span>
                      </div>

                      {/* Ingredient tags */}
                      <div className="flex flex-wrap gap-1">
                        {dish.tags.slice(0, 4).map(tag => {
                          const have = inventoryNames.some(n => n.includes(tag) || tag.includes(n))
                          return (
                            <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded border"
                              style={have
                                ? { background: 'rgba(16,185,129,0.1)', color: '#10b981', borderColor: 'rgba(16,185,129,0.2)' }
                                : { background: 'var(--surface)', color: 'var(--text-muted)', borderColor: 'var(--border)' }}>
                              {have ? '✓' : '+'} {tag}
                            </span>
                          )
                        })}
                      </div>

                      {/* CTA */}
                      <button className="mt-auto text-[10px] font-bold transition-colors flex items-center gap-1 self-start" style={{ color: 'var(--accent)' }}>
                        <Sparkles size={10} /> Get full AI recipe
                      </button>
                    </div>
                  )
                })}
              </div>

              {/* Quick ask bar */}
              <div className="ct-card p-4 flex items-center gap-3">
                <Utensils size={14} className="shrink-0" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Ask about any dish... e.g. 'How to make Butter Chicken?'"
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                  style={{ color: 'var(--text)' }}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && e.target.value.trim()) {
                      handleDiscoverDish({ name: e.target.value.trim(), tags: [] })
                      e.target.value = ''
                    }
                  }}
                />
                <span className="text-[10px]" style={{ color: 'var(--text-muted-2, var(--text-muted))' }}>Press Enter</span>
              </div>
            </div>
          )}

          {/* 6. AI Assistant Panel */}
          {activeSection === 'ai' && (
            <div className="fade-slide-up">
              <div className="ct-card flex flex-col min-h-[520px]" style={{ borderLeft: '3px solid var(--accent)' }}>
                {/* Header */}
                <div className="flex items-center gap-2.5 mb-4 pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="flex items-center justify-center w-7 h-7 rounded-lg" style={{ background: 'var(--accent-light)' }}>
                    <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                  </div>
                  <h3 className="font-bold text-sm" style={{ color: 'var(--text)' }}>AI Cooking Assistant</h3>
                  <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}>Live</span>
                </div>

                {/* Chat messages */}
                <div className="flex-1 overflow-y-auto custom-scroll mb-4 space-y-3 max-h-[420px] pr-1">
                  {aiMessages.map((msg, idx) => (
                    <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                      <div className={`px-4 py-3 rounded-2xl max-w-[88%] text-xs leading-relaxed ${msg.role === 'user' ? 'text-white' : ''}`}
                        style={msg.role === 'user'
                          ? { background: 'var(--accent)', borderRadius: '16px 16px 4px 16px' }
                          : { background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: '4px 16px 16px 16px' }}>
                        <span className="block text-[9px] uppercase tracking-wider mb-1.5 font-mono" style={{ opacity: 0.6 }}>
                          {msg.role === 'user' ? 'You' : 'AI Chef'}
                        </span>
                        {msg.role === 'assistant'
                          ? <div className="cook-ai-md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown></div>
                          : <p className="whitespace-pre-wrap">{msg.content}</p>}
                        {msg.role === 'assistant' && (msg.missing_items?.length > 0 || msg.used_items?.length > 0) && (
                          <div className="mt-3 pt-3 flex flex-wrap gap-2" style={{ borderTop: '1px dashed var(--border)' }}>
                            {msg.used_items?.length > 0 && (
                              <button onClick={() => handleMakeRecipe(msg.used_items)}
                                className="ct-btn text-[10px] font-bold text-white"
                                style={{ background: '#22c55e', padding: '5px 12px', borderRadius: '8px', border: 'none' }}>
                                ✓ We're making this
                              </button>
                            )}
                            {msg.missing_items?.length > 0 && (
                              <button onClick={() => handleAddMissingToCart(msg.missing_items, msg.content.split('\n')[0])}
                                className="ct-btn text-[10px] font-bold text-white"
                                style={{ background: 'var(--accent)', padding: '5px 12px', borderRadius: '8px', border: 'none' }}>
                                + Add missing to cart
                              </button>
                            )}
                            <button onClick={() => handleSendChat("Suggest another recipe alternative.")}
                              className="ct-btn-ghost ct-btn text-[10px]" style={{ padding: '5px 12px', borderRadius: '8px' }}>
                              Try another
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {aiLoading && (
                    <div className="flex items-start">
                      <div className="px-4 py-3 rounded-2xl text-xs" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '4px 16px 16px 16px' }}>
                        <span className="block text-[9px] uppercase tracking-wider mb-2 font-mono" style={{ color: 'var(--text-muted)' }}>AI Chef</span>
                        <div className="flex items-center gap-1.5">
                          {[0, 150, 300].map(d => (
                            <span key={d} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: 'var(--accent)', animationDelay: `${d}ms` }} />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick chips */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {['🍳 Cook with what I have', '⏱ Under 20 mins', '📅 Weekly meal plan', '🌶️ Something spicy'].map((chip, i) => {
                    const prompts = [
                      "Cook something delicious with what's available in my kitchen inventory.",
                      "Suggest a quick meal I can make in under 20 minutes with my current ingredients.",
                      "Plan a variety of meals for this week using my kitchen inventory.",
                      "Suggest a spicy dish I can make with my available ingredients."
                    ]
                    return (
                      <button key={chip} onClick={() => handleSendChat(prompts[i])}
                        className="text-[10px] px-2.5 py-1 rounded-full font-medium transition-all cursor-pointer"
                        style={{ background: 'var(--accent-light)', color: 'var(--accent)', border: '1px solid rgba(var(--accent-rgb),0.2)' }}>
                        {chip}
                      </button>
                    )
                  })}
                </div>

                {/* Input */}
                <div className="flex gap-2 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
                  <input type="text" placeholder="Ask anything about cooking, recipes, or your inventory..."
                    value={chatInput} onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendChat()}
                    className="ct-input flex-1" style={{ borderRadius: '14px', padding: '10px 16px' }} />
                  <button onClick={() => handleSendChat()} disabled={aiLoading}
                    className="ct-btn ct-btn-primary flex items-center justify-center disabled:opacity-50"
                    style={{ padding: '10px 16px', borderRadius: '14px' }}>
                    <Send size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 7. Shopping List Tab */}
          {activeSection === 'shopping' && (
            <div className="space-y-6 fade-slide-up" style={{ borderLeft: '4px solid #3b82f6', paddingLeft: '16px' }}>
              {/* Manual Add Card */}
              <div className="ct-card p-6">
                <h3 className="text-md font-bold mb-4" style={{ color: 'var(--text)' }}>Add Shopping Item</h3>
                <form onSubmit={handleAddManualShopping} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-2">
                    <label className="ct-label">Item Name</label>
                    <input type="text" required placeholder="e.g. Tomatoes" value={manualItemName} onChange={e => setManualItemName(e.target.value)} className="ct-input w-full" />
                  </div>
                  <div>
                    <label className="ct-label">Qty Needed</label>
                    <input type="number" step="any" required placeholder="e.g. 500" value={manualQty} onChange={e => setManualQty(e.target.value)} className="ct-input w-full font-mono" />
                  </div>
                  <div>
                    <label className="ct-label">Unit</label>
                    <select value={manualUnit} onChange={e => setManualUnit(e.target.value)} className="ct-input w-full">
                      <option value="kg">kg</option>
                      <option value="g">g</option>
                      <option value="L">L</option>
                      <option value="ml">ml</option>
                      <option value="pcs">pcs</option>
                      <option value="dozen">dozen</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="ct-label">Optional Note / Recipe context</label>
                    <input type="text" placeholder="e.g. for Dal Makhani, or manual add" value={manualNote} onChange={e => setManualNote(e.target.value)} className="ct-input w-full" />
                  </div>
                  <div>
                    <button type="submit" className="ct-btn ct-btn-ghost w-full py-2.5 font-bold cursor-pointer">Add Item</button>
                  </div>
                </form>
              </div>

              {/* Summary Card */}
              {shoppingList.length > 0 && (
                <div className="ct-card p-5 flex items-center justify-between" style={{ borderLeft: '2px solid #3b82f6' }}>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg" style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
                      <ShoppingCart size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                        {pendingItems.length} items to buy
                      </h4>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        Added by: {Object.entries(pendingItems.reduce((acc, curr) => {
                          const name = curr.added_by || 'Someone'
                          acc[name] = (acc[name] || 0) + 1
                          return acc
                        }, {})).map(([name, count]) => `${name} (${count})`).join(', ') || 'No pending items'}
                      </p>
                    </div>
                  </div>
                  <span className="text-2xl font-bold font-mono" style={{ color: '#3b82f6' }}>
                    {pendingItems.length}
                  </span>
                </div>
              )}

              {/* Shopping List Rows Grouped */}
              <div className="ct-card p-6 space-y-6">
                <h3 className="text-lg font-bold" style={{ color: 'var(--text)' }}>Current Shopping List</h3>

                {pendingItems.length === 0 && shoppingList.filter(i => i.is_bought).length === 0 ? (
                  <div className="p-10 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                    Shopping List is empty. Buy items or mark low stock below 20% to populate.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* 1. Low Stock Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag === 'LOW_STOCK').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider pb-1 flex items-center gap-1" style={{ color: '#ef4444', borderBottom: '1px solid rgba(239,68,68,0.2)' }}>
                          🚨 Low Stock Alert (Auto-added)
                        </h4>
                        <div style={{ borderTop: '1px solid var(--border)' }}>
                          {shoppingList.filter(i => !i.is_bought && i.tag === 'LOW_STOCK').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* 2. For Recipes Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag === 'FOR_RECIPE').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider pb-1 flex items-center gap-1" style={{ color: '#3b82f6', borderBottom: '1px solid rgba(59,130,246,0.2)' }}>
                          🍳 Ingredients For Recipes
                        </h4>
                        <div style={{ borderTop: '1px solid var(--border)' }}>
                          {shoppingList.filter(i => !i.is_bought && i.tag === 'FOR_RECIPE').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* 3. Manual Group */}
                    {shoppingList.filter(i => !i.is_bought && i.tag !== 'LOW_STOCK' && i.tag !== 'FOR_RECIPE').length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider pb-1 flex items-center gap-1" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                          📝 Manual / Other items
                        </h4>
                        <div style={{ borderTop: '1px solid var(--border)' }}>
                          {shoppingList.filter(i => !i.is_bought && i.tag !== 'LOW_STOCK' && i.tag !== 'FOR_RECIPE').map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}

                    {/* Checked / Bought Items Group */}
                    {shoppingList.filter(i => i.is_bought).length > 0 && (
                      <div className="space-y-2 opacity-55 mt-6 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
                        <h4 className="text-xs font-bold uppercase tracking-wider pb-1" style={{ color: 'var(--text-muted)' }}>
                          Bought / Completed
                        </h4>
                        <div style={{ borderTop: '1px solid var(--border)' }}>
                          {shoppingList.filter(i => i.is_bought).map(item => renderShoppingRow(item))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Actions Bar */}
                {shoppingList.length > 0 && (
                  <div className="pt-4 flex flex-wrap gap-3 justify-between items-center" style={{ borderTop: '1px solid var(--border)' }}>
                    <button onClick={handleShareList} className="ct-btn ct-btn-ghost flex items-center gap-1.5 text-xs px-3 py-2 font-semibold cursor-pointer">
                      <Share2 size={13} /> Share List as Text
                    </button>
                    <div className="flex gap-2">
                      <button onClick={handleEstimateCost} className="ct-btn ct-btn-ghost flex items-center gap-1.5 text-xs px-3 py-2 font-semibold cursor-pointer">
                        Estimate Cost
                      </button>
                      <button onClick={handleClearBought} className="ct-btn flex items-center gap-1.5 text-xs px-3 py-2 font-semibold cursor-pointer" style={{ color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.08)' }}>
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



      {/* --- setup create/join household modal overlay --- */}
      {showSetupModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="glass-l2 w-full max-w-md p-8 m-4 relative">
            <h2 className="text-xl font-bold mb-2" style={{ color: 'var(--text)' }}>Connect Household</h2>
            <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>Create a shared kitchen database or enter roommate code to sync.</p>

            <div className="flex mb-6" style={{ borderBottom: '1px solid var(--border)' }}>
              <button
                onClick={() => setSetupMode('create')}
                className="flex-1 pb-2 text-sm font-semibold border-b-2 transition-all"
                style={{ borderColor: setupMode === 'create' ? 'var(--accent)' : 'transparent', color: setupMode === 'create' ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                Create Household
              </button>
              <button
                onClick={() => setSetupMode('join')}
                className="flex-1 pb-2 text-sm font-semibold border-b-2 transition-all"
                style={{ borderColor: setupMode === 'join' ? 'var(--accent)' : 'transparent', color: setupMode === 'join' ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                Join Roommate
              </button>
            </div>

            <form onSubmit={handleSetupHousehold} className="space-y-4">
              <div>
                <label className="ct-label">What is your Name?</label>
                <input type="text" placeholder="e.g. Alex" required value={formName} onChange={e => setFormName(e.target.value)} className="ct-input w-full" />
              </div>

              {setupMode === 'join' && (
                <div>
                  <label className="ct-label">Enter Household Code</label>
                  <input type="text" placeholder="e.g. VK-4821" required value={formCode} onChange={e => setFormCode(e.target.value)} className="ct-input w-full uppercase font-mono" />
                </div>
              )}

              <button type="submit" className="ct-btn ct-btn-primary w-full mt-6 py-3 font-bold text-sm tracking-wide">
                {setupMode === 'create' ? 'Create & Generate Code' : 'Join Household'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD PAYMENT MODAL --- */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="glass-l2 w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold" style={{ color: 'var(--text)' }}>Log Cook Payment</h4>
              <button onClick={() => setShowPaymentModal(false)} className="ct-btn ct-btn-ghost p-1 rounded" style={{ color: 'var(--text-muted)' }}><X size={16} /></button>
            </div>
            <form onSubmit={handleAddPayment} className="space-y-4">
              <div>
                <label className="ct-label">Amount (₹)</label>
                <input type="number" required placeholder="e.g. 8000" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} className="ct-input w-full font-mono" />
              </div>
              <div>
                <label className="ct-label">Date</label>
                <input type="date" required value={paymentDate} onChange={e => setPaymentDate(e.target.value)} className="ct-input w-full" />
              </div>
              <div>
                <label className="ct-label">Status</label>
                <select value={paymentStatusSelect} onChange={e => setPaymentStatusSelect(e.target.value)} className="ct-input w-full">
                  <option value="PAID">PAID</option>
                  <option value="PENDING">PENDING</option>
                  <option value="OVERDUE">OVERDUE</option>
                </select>
              </div>
              <button type="submit" className="ct-btn ct-btn-primary w-full py-2.5 text-xs font-bold">Save Payment</button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD LOAN MODAL --- */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="glass-l2 w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold" style={{ color: 'var(--text)' }}>Log Loan Entry</h4>
              <button onClick={() => setShowLoanModal(false)} className="ct-btn ct-btn-ghost p-1 rounded" style={{ color: 'var(--text-muted)' }}><X size={16} /></button>
            </div>
            <form onSubmit={handleAddLoanTransaction} className="space-y-4">
              <div>
                <label className="ct-label">Loan Amount Advanced (₹)</label>
                <input type="number" placeholder="e.g. 2000 (leave 0 if repayment)" value={loanAmountTaken} onChange={e => setLoanAmountTaken(e.target.value)} className="ct-input w-full font-mono" />
              </div>
              <div>
                <label className="ct-label">Repayment Received (₹)</label>
                <input type="number" placeholder="e.g. 500 (leave 0 if borrowing)" value={loanAmountRepaid} onChange={e => setLoanAmountRepaid(e.target.value)} className="ct-input w-full font-mono" />
              </div>
              <div>
                <label className="ct-label">Date</label>
                <input type="date" required value={loanDate} onChange={e => setLoanDate(e.target.value)} className="ct-input w-full" />
              </div>
              <button type="submit" className="ct-btn ct-btn-primary w-full py-2.5 text-xs font-bold">Save Record</button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD INVENTORY MODAL --- */}
      {showInvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="glass-l2 w-full max-w-sm p-6 m-4 relative">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-md font-bold" style={{ color: 'var(--text)' }}>Add Stock Item</h4>
              <button onClick={() => setShowInvModal(false)} className="ct-btn ct-btn-ghost p-1 rounded" style={{ color: 'var(--text-muted)' }}><X size={16} /></button>
            </div>
            <form onSubmit={handleAddInventory} className="space-y-4">
              <div>
                <label className="ct-label">Item Name</label>
                <input type="text" required placeholder="e.g. Onion" value={invItemName} onChange={e => setInvItemName(e.target.value)} className="ct-input w-full" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="ct-label">Qty Bought</label>
                  <input type="number" step="any" required placeholder="e.g. 5" value={invQtyBought} onChange={e => setInvQtyBought(e.target.value)} className="ct-input w-full font-mono" />
                </div>
                <div>
                  <label className="ct-label">Unit</label>
                  <select value={invUnit} onChange={e => setInvUnit(e.target.value)} className="ct-input w-full">
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="L">L</option>
                    <option value="pcs">pcs</option>
                    <option value="dozen">dozen</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="ct-label">Date Bought</label>
                <input type="date" required value={invDateAdded} onChange={e => setInvDateAdded(e.target.value)} className="ct-input w-full" />
              </div>
              <button type="submit" className="ct-btn ct-btn-primary w-full py-2.5 text-xs font-bold">Save Item</button>
            </form>
          </div>
        </div>
      )}

      {/* --- RECIPE COOKED CONFIRMATION DIALOG --- */}
      {showDidYouCookConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="glass-l2 w-full max-w-sm p-6 m-4 relative">
            <h4 className="text-md font-bold mb-2" style={{ color: 'var(--text)' }}>Did you make this?</h4>
            <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>
              Confirming will automatically log and deduct the required ingredient quantities from your kitchen inventory.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDidYouCookConfirm(null)}
                className="ct-btn ct-btn-ghost flex-1 py-2 rounded-xl text-xs transition-colors"
              >
                No, Cancel
              </button>
              <button
                onClick={() => handleConfirmCooked(showDidYouCookConfirm)}
                className="flex-1 py-2 rounded-xl text-white transition-colors text-xs font-bold"
                style={{ background: '#22c55e' }}
              >
                Yes, Deduct Stock!
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </PageTransition>
  )
}
