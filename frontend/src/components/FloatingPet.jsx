import { useState, useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Cat, Tent, Gamepad2, Heart, Cookie, X, Mic, MicOff, Gem } from 'lucide-react'
import { useStudyCompanion } from '../hooks/useStudyCompanion'

const PET_ICONS = { cat: Cat, penguin: Tent, dino: Gamepad2 }
const PET_COLORS = { cat: '#ffb74d', penguin: '#3b3bff', dino: '#42f554' }
const PET_EMOJIS = { cat: '🐱', penguin: '🐧', dino: '🦖' }

const QUOTES = [
  'Keep going!', 'You got this!', 'Code is poetry!',
  'Stay focused!', 'Almost there!', 'You are a rockstar!',
  'Push through it!', 'One step at a time!', 'Crush it!',
]

const PET_SOUNDS = {
  cat: 'Meow! 🐱',
  penguin: 'Waddle! 🐧',
  dino: 'ROAR! 🦖',
}

export default function FloatingPet() {
  const { state, isListening, aiResponse, petAnimal, feedAnimal, toggleListening, nextLevelXp } = useStudyCompanion()

  const [minimized, setMinimized]   = useState(false)
  const [speechText, setSpeechText] = useState('')
  const [speechVisible, setSpeechVisible] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [position, setPosition]     = useState(() => {
    const saved = localStorage.getItem('floating_pet_pos')
    return saved ? JSON.parse(saved) : { x: typeof window !== 'undefined' ? window.innerWidth - 220 : 1200, y: 120 }
  })
  const [tilt, setTilt]             = useState({ x: 0, y: 0 })
  const [showActions, setShowActions] = useState(false)

  const cardRef = useRef(null)
  const showTimer = useRef(null)

  const PetIcon = PET_ICONS[state.activePet] || Cat
  const petColor = PET_COLORS[state.activePet] || '#ffb74d'

  useEffect(() => {
    localStorage.setItem('floating_pet_pos', JSON.stringify(position))
  }, [position])

  // Speech bubble on study activity
  useEffect(() => {
    const handler = () => {
      const quote = QUOTES[Math.floor(Math.random() * QUOTES.length)]
      showSpeech(quote)
    }
    window.addEventListener('study-activity', handler)
    return () => window.removeEventListener('study-activity', handler)
  }, [])

  // Show aiResponse in speech bubble
  useEffect(() => {
    if (aiResponse) showSpeech(aiResponse)
  }, [aiResponse])

  const showSpeech = (text) => {
    setSpeechText(text)
    setSpeechVisible(true)
    clearTimeout(showTimer.current)
    showTimer.current = setTimeout(() => setSpeechVisible(false), 4000)
  }

  const handlePetClick = () => {
    showSpeech(PET_SOUNDS[state.activePet] || 'Hello! 🎉')
    petAnimal()
  }

  // Mouse tilt 3D effect
  const handleMouseMove = useCallback((e) => {
    if (isDragging || minimized) return
    const rect = cardRef.current?.getBoundingClientRect()
    if (!rect) return
    const centerX = rect.left + rect.width / 2
    const centerY = rect.top + rect.height / 2
    const deltaX = (e.clientX - centerX) / 30
    const deltaY = (e.clientY - centerY) / 30
    setTilt({ x: -deltaY, y: deltaX })
  }, [isDragging, minimized])

  const handleMouseLeave = () => setTilt({ x: 0, y: 0 })

  if (minimized) {
    return (
      <motion.button
        drag
        dragMomentum={false}
        onDragStart={() => setIsDragging(true)}
        onDragEnd={(_, info) => {
          setIsDragging(false)
          setPosition(prev => ({ x: prev.x + info.offset.x, y: prev.y + info.offset.y }))
        }}
        onClick={() => setMinimized(false)}
        className="fixed z-[9998] flex items-center justify-center w-12 h-12 rounded-full shadow-2xl cursor-pointer border-2"
        style={{
          left: position.x, top: position.y,
          background: `radial-gradient(circle at 30% 30%, ${petColor}55, ${petColor}22)`,
          borderColor: `${petColor}66`,
          boxShadow: `0 4px 20px ${petColor}44`,
        }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
      >
        <PetIcon size={22} color={petColor} />
      </motion.button>
    )
  }

  return (
    <motion.div
      ref={cardRef}
      drag
      dragMomentum={false}
      onDragStart={() => setIsDragging(true)}
      onDragEnd={(_, info) => {
        setIsDragging(false)
        setPosition(prev => ({ x: prev.x + info.offset.x, y: prev.y + info.offset.y }))
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="fixed z-[9998] select-none"
      style={{ left: position.x, top: position.y }}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
    >
      <div
        className="relative w-[168px] rounded-2xl overflow-hidden transition-transform duration-200 ease-out"
        style={{
          transform: `perspective(600px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          background: 'var(--card)',
          border: '1px solid var(--glass-border)',
          boxShadow: `0 8px 32px rgba(0,0,0,0.12), 0 0 0 1px ${petColor}22`,
        }}
      >
        {/* Top glow */}
        <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background: `linear-gradient(90deg, transparent, ${petColor}, transparent)` }} />

        {/* Header */}
        <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
          <div className="flex items-center gap-1.5">
            <div className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold" style={{ background: `${petColor}22`, color: petColor }}>
              {PET_EMOJIS[state.activePet] || '🐱'}
            </div>
            <span className="text-[10px] font-bold text-foreground truncate max-w-[60px]">{state.petName}</span>
            <span className="text-[8px] text-foreground-muted font-mono">Lv{state.level}</span>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              onClick={(e) => { e.stopPropagation(); toggleListening() }}
              className={`w-5 h-5 rounded flex items-center justify-center transition ${isListening ? 'text-red-400' : 'text-foreground-muted hover:text-foreground'}`}
              title={isListening ? 'Stop voice' : 'Voice motivator'}
            >
              {isListening ? <MicOff size={10} /> : <Mic size={10} />}
            </button>
            <button onClick={() => setMinimized(true)} className="w-5 h-5 rounded flex items-center justify-center text-foreground-muted hover:text-foreground transition" title="Minimize">
              <X size={10} />
            </button>
          </div>
        </div>

        {/* Speech bubble */}
        {speechVisible && speechText && (
          <div className="absolute -top-11 left-1/2 -translate-x-1/2 z-10 px-2.5 py-1.5 rounded-xl text-[10px] font-medium whitespace-nowrap shadow-lg border animate-fade-in"
            style={{
              background: 'var(--glass)',
              borderColor: 'var(--glass-border)',
              color: 'var(--foreground)',
            }}
          >
            {speechText}
          </div>
        )}

        {/* Pet */}
        <div className="flex flex-col items-center py-1.5 cursor-pointer" onClick={handlePetClick}>
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
          >
            <div className="relative">
              <PetIcon size={40} color={petColor} />
              <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-2 rounded-full opacity-20"
                style={{ background: petColor, filter: 'blur(4px)' }} />
            </div>
          </motion.div>
        </div>

        {/* Mini XP bar */}
        <div className="px-3 pb-1.5">
          <div className="flex justify-between text-[7px] text-foreground-muted font-bold mb-0.5">
            <span>XP</span>
            <Gem size={7} className="text-yellow-500" />
          </div>
          <div className="h-1 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: petColor }}
              initial={{ width: 0 }}
              animate={{ width: `${Math.min((state.xp / nextLevelXp) * 100, 100)}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="px-3 pb-2.5 flex gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); handlePetClick() }}
            className="flex-1 flex items-center justify-center gap-1 py-1 rounded-lg text-[9px] font-bold transition"
            style={{ background: `${petColor}15`, color: petColor }}
            onMouseEnter={() => setShowActions(true)}
          >
            <Heart size={9} /> Pet
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); feedAnimal('lofi_boba') }}
            className="flex-1 flex items-center justify-center gap-1 py-1 rounded-lg text-[9px] font-bold transition text-foreground-muted hover:text-foreground"
            style={{ background: 'var(--glass-layer)' }}
          >
            <Cookie size={9} /> Feed
          </button>
        </div>

        {/* Coins */}
        <div className="px-3 pb-2 flex justify-center gap-2 text-[8px] text-foreground-muted font-medium">
          <span style={{ color: petColor }}>♥ {state.happiness}%</span>
          <span className="text-yellow-500">◆ {state.coins}</span>
        </div>
      </div>
    </motion.div>
  )
}
