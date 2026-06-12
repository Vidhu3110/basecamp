import { useState, useEffect, useRef, useCallback } from 'react'
import { useToast } from '../components/Toast'

const MOTIVATIONS = {
  cat: {
    tired: "Meow! Take a quick cat nap, or stretch! We still have bugs to squish, programmer!",
    bored: "Bored? Let's check some Git commits! Or rewrite it in Rust, that always gets the heart pumping!",
    stuck: "Stuck on a bug? Print debug it, or explain it to your rubber duck (me)! You've got this!",
    done: "Purr-fect! You're crushing it! Let's compile and ship it!",
    hard: "If it were easy, everyone would do it. Put on some lofi and write just one line of code, meow!",
    lazy: "Laziness is the mother of developer efficiency. Write a script to do it, or just focus for 10 minutes!",
    help: "I am here! Meow! Try breaking the problem into tiny, bite-sized functions.",
    study: "Meow! Let's get to work! Turn on focus mode and let's write some beautiful code!",
    default: "Meow! Keep going! Every line of code brings us closer to shipping!"
  },
  penguin: {
    tired: "Waddle waddle... sounds like you need a break. Stand up, get some cool water, and chill!",
    bored: "Boredom is just a rest phase in disguise. Try opening a new LeetCode problem just to look at it!",
    stuck: "Ice block ahead? Take a deep breath. Sliding around it is easier than running through it. Break it down!",
    done: "Splendid! Time to slide into a break. Magnificent work today!",
    hard: "Climbing the ice mountain is tough, but the slide down is worth it. Take it one step at a time.",
    lazy: "Let's just slide! But first, let's finish this one tiny sub-task. Just 5 minutes!",
    help: "I am right here! Have you tried drawing a diagram? It helps clarify the ice!",
    study: "Time to focus! Let's settle into our cozy study nest and get this done.",
    default: "Waddle waddle! You're doing great. Pace yourself and keep moving forward!"
  },
  dino: {
    tired: "ROAR! Dino energy check! Do 10 jumping jacks! We are coding monsters!",
    bored: "Bored? Crushing algorithms is never boring! Let's optimize a time complexity!",
    stuck: "Stuck? Smash the keyboard! Just kidding. Write a brute force solution first, then optimize!",
    done: "ROAR! COMPILATION SUCCESSFUL! YOU ARE A GIGANTIC CODING GIANTS!",
    hard: "Hard? Dinosaurs survived the ice age, you can survive this coding session! ROAR!",
    lazy: "No lazy! Dino power! Let's code for 10 minutes, I will roar you on!",
    help: "Need help? Think like a binary search tree. Divide and conquer, ROAR!",
    study: "ROAR! STUDY TIME! UNLEASH THE DSA DRAGON WITHIN YOU!",
    default: "ROAR! Crunch those tasks! Nothing can stop a developer dinosaur!"
  }
}

export function useAIMotivator(activePet = 'cat') {
  const toast = useToast()
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [response, setResponse] = useState('')
  const [micError, setMicError] = useState(false)
  
  const recognitionRef = useRef(null)
  const lastSpokenRef = useRef(0)

  // Voice speaks text out loud
  const speakText = useCallback((text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel() // Stop any current speech
      const utterance = new SpeechSynthesisUtterance(text)
      
      // Customize voice options based on pet personality
      const voices = window.speechSynthesis.getVoices()
      if (voices.length > 0) {
        if (activePet === 'cat') {
          // Higher pitch, faster speech
          utterance.pitch = 1.3
          utterance.rate = 1.1
        } else if (activePet === 'penguin') {
          // Soft, slow, calming voice
          utterance.pitch = 0.95
          utterance.rate = 0.85
        } else if (activePet === 'dino') {
          // Deeper pitch, slightly slower, energetic voice
          utterance.pitch = 0.75
          utterance.rate = 1.05
        }
      }
      
      window.speechSynthesis.speak(utterance)
    }
  }, [activePet])

  // Motivate logic based on heard phrase
  const motivateMe = useCallback((phrase) => {
    const text = phrase.toLowerCase()
    const petMotivations = MOTIVATIONS[activePet] || MOTIVATIONS.cat
    let reply = ''
    let trigger = ''

    if (text.includes('tired') || text.includes('sleepy') || text.includes('exhausted')) {
      reply = petMotivations.tired
      trigger = 'tired'
    } else if (text.includes('bored') || text.includes('annoyed') || text.includes('hate')) {
      reply = petMotivations.bored
      trigger = 'bored'
    } else if (text.includes('stuck') || text.includes('bug') || text.includes('error') || text.includes('fail')) {
      reply = petMotivations.stuck
      trigger = 'stuck'
    } else if (text.includes('done') || text.includes('finish') || text.includes('solved') || text.includes('success')) {
      reply = petMotivations.done
      trigger = 'done'
      // Give a tiny voice bonus reward!
      window.dispatchEvent(new CustomEvent('study-activity', { detail: { type: 'todo' } }))
    } else if (text.includes('hard') || text.includes('difficult') || text.includes('impossible')) {
      reply = petMotivations.hard
      trigger = 'hard'
    } else if (text.includes('lazy') || text.includes('procrastinat') || text.includes('give up')) {
      reply = petMotivations.lazy
      trigger = 'lazy'
    } else if (text.includes('help') || text.includes('how to') || text.includes('why')) {
      reply = petMotivations.help
      trigger = 'help'
    } else if (text.includes('study') || text.includes('work') || text.includes('focus') || text.includes('code')) {
      reply = petMotivations.study
      trigger = 'study'
    }

    if (reply) {
      setResponse(reply)
      speakText(reply)
      toast.info(`🎙️ Motivator heard: "${trigger}"`)
    }
  }, [activePet, speakText, toast])

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setMicError(true)
      return
    }

    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = false
    rec.lang = 'en-US'

    rec.onresult = (event) => {
      const resultIndex = event.resultIndex
      const resultText = event.results[resultIndex][0].transcript
      setTranscript(resultText)

      // Prevent triggers firing too rapidly (cool down of 3 seconds)
      const now = Date.now()
      if (now - lastSpokenRef.current > 3000) {
        motivateMe(resultText)
        lastSpokenRef.current = now
      }
    }

    rec.onerror = (e) => {
      console.error('Speech recognition error:', e)
      if (e.error === 'not-allowed') {
        setMicError(true)
        setIsListening(false)
      }
    }

    rec.onend = () => {
      // Auto-restart if isListening is still true (keeps mic always listening)
      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.start()
        } catch (err) {
          console.warn('Speech recognition restart failed:', err)
        }
      }
    }

    recognitionRef.current = rec

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
    }
  }, [isListening, motivateMe])

  const toggleListening = useCallback(() => {
    if (micError) {
      toast.error('Microphone access not allowed or unsupported in this browser.')
      return
    }

    setIsListening(prev => {
      const next = !prev
      if (next) {
        setResponse('Vibe Check! I am listening. Talk to me while you study!')
        speakText(activePet === 'cat' ? 'Meow! I am listening, programmer!' : activePet === 'penguin' ? 'Waddle! I am listening to you!' : 'ROAR! Dino mic check active!')
        setTimeout(() => {
          try {
            recognitionRef.current?.start()
          } catch (e) {
            console.error(e)
          }
        }, 300)
      } else {
        try {
          recognitionRef.current?.stop()
        } catch (e) {
          console.error(e)
        }
        window.speechSynthesis.cancel()
      }
      return next
    })
  }, [micError, activePet, speakText, toast])

  return {
    isListening,
    transcript,
    response,
    micError,
    toggleListening,
    speakText,
    setResponse
  }
}
