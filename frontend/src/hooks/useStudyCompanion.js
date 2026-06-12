import { useState, useEffect, useCallback, useRef } from 'react'
import { useToast } from '../components/Toast'

const INITIAL_STATE = {
  activePet: 'cat',
  petName: 'Codey',
  level: 1,
  xp: 0,
  coins: 0,
  happiness: 100,
  inventory: {
    lofi_boba: 0,
    pomo_pizza: 0,
    algo_ramen: 0,
    energy_drink: 0
  },
  quests: {
    kanban: { current: 0, target: 2 },
    pomodoro: { current: 0, target: 1 },
    leetcode: { current: 0, target: 1 }
  },
  lastDailyReset: new Date().toDateString()
}

const XP_MAP = {
  task_done: { xp: 10, coins: 5, label: 'Task Done' },
  pomodoro_done: { xp: 30, coins: 15, label: 'Focus Session' },
  leetcode_done: { xp: 50, coins: 25, label: 'LeetCode Solved' },
  habit_done: { xp: 20, coins: 10, label: 'Habit Checked' },
  note_created: { xp: 15, coins: 8, label: 'Note Created' },
  positive_voice: { xp: 5, coins: 5, label: 'Positive Vibes' },
  trivia_solved: { xp: 20, coins: 10, label: 'Trivia Master' }
}

const TYPE_ALIAS = {
  todo: 'task_done',
  leetcode: 'leetcode_done',
  pomodoro: 'pomodoro_done',
  habit: 'habit_done',
  note: 'note_created'
}

const LEVELS = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000]

export function useStudyCompanion() {
  const toast = useToast()
  
  const [state, setState] = useState(() => {
    const saved = localStorage.getItem('study_companion_state')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (parsed.lastDailyReset !== new Date().toDateString()) {
          parsed.quests = INITIAL_STATE.quests
          parsed.lastDailyReset = new Date().toDateString()
        }
        return { ...INITIAL_STATE, ...parsed }
      } catch (e) {}
    }
    return INITIAL_STATE
  })

  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [aiResponse, setAiResponse] = useState('')

  const recognitionRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('study_companion_state', JSON.stringify(state))
  }, [state])

  useEffect(() => {
    const interval = setInterval(() => {
      setState(prev => ({
        ...prev,
        happiness: Math.max(0, prev.happiness - 1)
      }))
    }, 60000)
    return () => clearInterval(interval)
  }, [])

  const gainExperience = useCallback((type) => {
    const resolvedType = TYPE_ALIAS[type] || type
    const reward = XP_MAP[resolvedType]
    if (!reward) return

    setState(prev => {
      let newXp = prev.xp + reward.xp
      let newCoins = prev.coins + reward.coins
      let newLevel = prev.level

      const nextLevelXp = LEVELS[newLevel] || Infinity
      if (newXp >= nextLevelXp) {
        newLevel += 1
        newXp -= nextLevelXp
        toast.success(`Level Up! ${prev.petName} reached level ${newLevel}!`)
        window.dispatchEvent(new CustomEvent('pet-level-up'))
      } else {
        toast.success(`+${reward.xp} XP / +${reward.coins} Coins (${reward.label})`)
      }

      const newQuests = { ...prev.quests }
      if (resolvedType === 'task_done' && newQuests.kanban) newQuests.kanban.current++
      if (resolvedType === 'pomodoro_done' && newQuests.pomodoro) newQuests.pomodoro.current++
      if (resolvedType === 'leetcode_done' && newQuests.leetcode) newQuests.leetcode.current++

      return {
        ...prev,
        xp: newXp,
        coins: newCoins,
        level: newLevel,
        quests: newQuests
      }
    })
  }, [toast])

  useEffect(() => {
    const handleStudyActivity = (e) => {
      const { type } = e.detail || {}
      gainExperience(type)
    }
    window.addEventListener('study-activity', handleStudyActivity)
    return () => window.removeEventListener('study-activity', handleStudyActivity)
  }, [gainExperience])

  const petAnimal = () => {
    setState(prev => ({ ...prev, happiness: Math.min(100, prev.happiness + 5) }))
    setAiResponse('Purrr... Thanks for petting me!')
  }

  const feedAnimal = (itemId) => {
    setState(prev => {
      if (prev.inventory[itemId] > 0) {
        return {
          ...prev,
          inventory: { ...prev.inventory, [itemId]: prev.inventory[itemId] - 1 },
          happiness: Math.min(100, prev.happiness + 20),
          xp: prev.xp + 10
        }
      }
      return prev
    })
    setAiResponse('Yum! That was delicious.')
  }

  const buyItem = (itemId, cost) => {
    setState(prev => {
      if (prev.coins >= cost) {
        toast.success(`Bought ${itemId}!`)
        return {
          ...prev,
          coins: prev.coins - cost,
          inventory: { ...prev.inventory, [itemId]: (prev.inventory[itemId] || 0) + 1 }
        }
      } else {
        toast.error('Not enough coins!')
        return prev
      }
    })
  }

  const selectPet = (petId) => {
    setState(prev => ({ ...prev, activePet: petId }))
  }

  const renamePet = (newName) => {
    setState(prev => ({ ...prev, petName: newName }))
  }

  const solveTrivia = () => {
    gainExperience('trivia_solved')
  }

  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop()
      setIsListening(false)
    } else {
      startListening()
    }
  }

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error('Voice recognition not supported in this browser.')
      return
    }

    const recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = false
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      const current = event.resultIndex
      const transcriptStr = event.results[current][0].transcript.toLowerCase()
      setTranscript(transcriptStr)
      analyzeSpeech(transcriptStr)
    }

    recognition.onerror = (event) => {
      console.error('Speech recognition error', event.error)
      setIsListening(false)
    }

    recognition.onend = () => {
      if (isListening) recognition.start()
    }

    recognition.start()
    recognitionRef.current = recognition
    setIsListening(true)
  }

  const speak = (text) => {
    setAiResponse(text)
    if (!window.speechSynthesis) return
    const utterance = new SpeechSynthesisUtterance(text)
    
    if (state.activePet === 'cat') {
      utterance.pitch = 1.5
      utterance.rate = 1.1
    } else if (state.activePet === 'penguin') {
      utterance.pitch = 1.8
      utterance.rate = 1.2
    } else {
      utterance.pitch = 0.8
      utterance.rate = 0.9
    }
    
    window.speechSynthesis.speak(utterance)
  }

  const analyzeSpeech = (text) => {
    if (text.includes('tired') || text.includes('bored')) {
      speak(`Don't give up! ${state.petName} believes in you. Take a quick break if you need it.`)
    } else if (text.includes('stuck') || text.includes('hard')) {
      speak('It might be tough, but you are tougher! Try breaking the problem into smaller parts.')
    } else if (text.includes('done') || text.includes('focused') || text.includes('easy')) {
      speak('Great job! You are crushing it.')
    } else if (text.includes('starting to study') || text.includes('leetcode solved')) {
      speak('Awesome! Here is a bonus for your dedication.')
      gainExperience('positive_voice')
    }
  }

  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop()
    }
  }, [])

  return {
    state,
    isListening,
    transcript,
    aiResponse,
    petAnimal,
    feedAnimal,
    buyItem,
    selectPet,
    renamePet,
    solveTrivia,
    toggleListening,
    speak,
    nextLevelXp: LEVELS[state.level] || Infinity
  }
}
