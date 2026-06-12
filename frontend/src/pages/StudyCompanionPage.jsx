import { memo } from 'react'
import { useStudyCompanion } from '../hooks/useStudyCompanion'
import { Cat, Tent, Gamepad2, Mic, MicOff, Sparkles, CircleDollarSign, Star } from 'lucide-react'

const PETS = [
  { id: 'cat', icon: Cat, label: 'Codey the Cat', desc: 'Playful debugging buddy who purrs when you ship code.', color: '#ffb74d' },
  { id: 'penguin', icon: Tent, label: 'Pippin the Penguin', desc: 'Calm, wise waddler who loves focus sessions.', color: '#3b3bff' },
  { id: 'dino', icon: Gamepad2, label: 'Dino the Developer', desc: 'High-energy T-Rex that roars when you crush DSA.', color: '#42f554' },
]

const TRIVIA = {
  question: 'What is the time complexity of Binary Search?',
  choices: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
  correct: 1
}

export default function StudyCompanionPage() {
  const { state, isListening, transcript, aiResponse, petAnimal, feedAnimal, buyItem, selectPet, renamePet, solveTrivia, toggleListening, nextLevelXp } = useStudyCompanion()

  const PetIcon = PETS.find(p => p.id === state.activePet)?.icon || Cat

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Study Companion</h1>

      {/* Pet Center */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)] relative overflow-hidden">
          <div className="absolute top-4 right-4 flex gap-3">
            <span className="flex gap-1 items-center text-yellow-500 text-sm font-bold">
              <CircleDollarSign size={14} /> {state.coins}
            </span>
            <span className="flex gap-1 items-center text-blue-400 text-sm font-bold">
              <Star size={14} /> Lvl {state.level}
            </span>
          </div>

          <div className="mt-8 h-40 flex justify-center items-end relative">
            {aiResponse && (
              <div className="absolute -top-12 bg-[var(--glass-layer)] p-3 rounded-xl text-sm max-w-[250px] text-center shadow-lg border border-[var(--glass-border)]">
                {aiResponse}
              </div>
            )}
            <div className="animate-bounce">
              <PetIcon size={64} color={PETS.find(p => p.id === state.activePet)?.color || '#ffb74d'} />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2">
            <div className="flex justify-between text-sm">
              <span>Happiness</span>
              <span>{state.happiness} / 100</span>
            </div>
            <div className="h-2 bg-foreground/10 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full" style={{ width: `${state.happiness}%` }} />
            </div>

            <div className="flex justify-between text-sm mt-2">
              <span>XP (Lvl {state.level})</span>
              <span>{state.xp} / {nextLevelXp}</span>
            </div>
            <div className="h-2 bg-foreground/10 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(state.xp / nextLevelXp) * 100}%` }} />
            </div>
          </div>

          <div className="mt-4 flex gap-2 justify-center">
            <button onClick={petAnimal} className="bg-[var(--glass-layer)] px-4 py-2 rounded-lg hover:bg-[var(--glass-hover)] transition text-sm font-medium">
              Pet
            </button>
            <button onClick={() => feedAnimal('lofi_boba')} className="bg-[var(--glass-layer)] px-4 py-2 rounded-lg hover:bg-[var(--glass-hover)] transition text-sm font-medium">
              Feed ({state.inventory.lofi_boba})
            </button>
          </div>
        </div>

        {/* AI Motivator & Trivia */}
        <div className="flex flex-col gap-4">
          <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)]">
            <h3 className="font-bold mb-4">AI Motivator</h3>
            <button
              onClick={toggleListening}
              className={`${isListening ? 'bg-red-500/20 text-red-500' : 'bg-green-500/20 text-green-500'} p-3 rounded-xl flex gap-2 items-center justify-center w-full font-medium`}
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              {isListening ? 'Stop Listening' : 'Enable Voice Motivator'}
            </button>
            <div className="mt-3 text-sm text-foreground-muted">
              <strong>Listening for:</strong> "tired", "stuck", "done", "leetcode solved"...
            </div>
            <div className="mt-3 text-xs bg-foreground/5 p-2 rounded">
              Transcript: {transcript || '...'}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)]">
            <h3 className="font-bold mb-4">Daily Trivia</h3>
            <p className="text-sm mb-4">{TRIVIA.question}</p>
            <div className="flex flex-wrap gap-2">
              {TRIVIA.choices.map((choice, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (i === TRIVIA.correct) {
                      solveTrivia()
                    }
                  }}
                  className="px-4 py-2 bg-[var(--glass-layer)] rounded-lg hover:bg-[var(--glass-hover)] transition text-sm font-medium"
                >
                  {choice}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Nursery */}
      <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)]">
        <h3 className="font-bold mb-4">Pet Nursery</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PETS.map(pet => {
            const Icon = pet.icon
            const isActive = state.activePet === pet.id
            return (
              <button
                key={pet.id}
                onClick={() => selectPet(pet.id)}
                className={`p-4 rounded-xl border text-left transition-all ${isActive ? 'border-[var(--accent)] bg-[var(--accent-light)]' : 'border-[var(--glass-border)] bg-[var(--glass-layer)] hover:bg-[var(--glass-hover)]'}`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <Icon size={28} color={pet.color} />
                  <span className="font-bold text-sm">{pet.label}</span>
                  {isActive && <span className="ml-auto text-xs bg-[var(--accent)] text-white px-2 py-0.5 rounded-full">Active</span>}
                </div>
                <p className="text-xs text-foreground-muted">{pet.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Shop & Quests */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)]">
          <h3 className="font-bold mb-4">Treat Shop</h3>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => buyItem('lofi_boba', 5)} className="p-3 rounded-xl bg-[var(--glass-layer)] hover:bg-[var(--glass-hover)] transition text-sm">
              Lofi Boba
              <span className="block text-xs text-foreground-muted">5 Coins</span>
            </button>
            <button onClick={() => buyItem('pomo_pizza', 15)} className="p-3 rounded-xl bg-[var(--glass-layer)] hover:bg-[var(--glass-hover)] transition text-sm">
              Pomo Pizza
              <span className="block text-xs text-foreground-muted">15 Coins</span>
            </button>
            <button onClick={() => buyItem('algo_ramen', 20)} className="p-3 rounded-xl bg-[var(--glass-layer)] hover:bg-[var(--glass-hover)] transition text-sm">
              Algo Ramen
              <span className="block text-xs text-foreground-muted">20 Coins</span>
            </button>
            <button onClick={() => buyItem('energy_drink', 10)} className="p-3 rounded-xl bg-[var(--glass-layer)] hover:bg-[var(--glass-hover)] transition text-sm">
              Energy Drink
              <span className="block text-xs text-foreground-muted">10 Coins</span>
            </button>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[var(--glass)] border border-[var(--glass-border)]">
          <h3 className="font-bold mb-4">Quest Board</h3>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between items-center bg-[var(--glass-layer)] p-3 rounded-lg">
              <span className="text-sm">Complete 2 Kanban Tasks</span>
              <span className="text-green-400 font-bold">{state.quests.kanban.current} / {state.quests.kanban.target}</span>
            </div>
            <div className="flex justify-between items-center bg-[var(--glass-layer)] p-3 rounded-lg">
              <span className="text-sm">Complete 1 Pomodoro</span>
              <span className="text-green-400 font-bold">{state.quests.pomodoro.current} / {state.quests.pomodoro.target}</span>
            </div>
            <div className="flex justify-between items-center bg-[var(--glass-layer)] p-3 rounded-lg">
              <span className="text-sm">Solve 1 LeetCode</span>
              <span className="text-green-400 font-bold">{state.quests.leetcode.current} / {state.quests.leetcode.target}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
