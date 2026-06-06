import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import {
  Plus, TrendingDown, TrendingUp, Wallet, Trash2, Edit2, X, Check,
  Calendar, Tag, DollarSign, BarChart3
} from 'lucide-react'

const CATEGORIES = {
  expense: ['Rent','Food','Transport','Subscriptions','Entertainment','Healthcare','Shopping','Utilities','Other'],
  income:  ['Freelance','Savings','Salary','Investment','Gift','Other'],
}

const CAT_COLORS = {
  Rent:'#f87171', Food:'#fb923c', Transport:'#facc15', Subscriptions:'#a78bfa',
  Entertainment:'#34d399', Healthcare:'#38bdf8', Shopping:'#f472b6', Utilities:'#94a3b8',
  Freelance:'#4ade80', Salary:'#4ade80', Investment:'#22d3ee', Gift:'#fbbf24',
  Savings:'#34d399', Other:'#6b7280',
}

function fmt(n) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n) }

function MiniBar({ income, expense, maxVal }) {
  const iW = maxVal ? (income / maxVal) * 100 : 0
  const eW = maxVal ? (expense / maxVal) * 100 : 0
  return (
    <div className="flex flex-col gap-1 mt-2">
      <div className="flex items-center gap-2">
        <div className="w-12 text-[10px] text-emerald-400 font-semibold shrink-0">IN</div>
        <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
          <div className="h-full rounded-full bg-emerald-400 transition-all duration-700" style={{ width: `${iW}%` }} />
        </div>
        <div className="w-16 text-[10px] text-right text-foreground-muted">{fmt(income)}</div>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-12 text-[10px] text-red-400 font-semibold shrink-0">OUT</div>
        <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
          <div className="h-full rounded-full bg-red-400 transition-all duration-700" style={{ width: `${eW}%` }} />
        </div>
        <div className="w-16 text-[10px] text-right text-foreground-muted">{fmt(expense)}</div>
      </div>
    </div>
  )
}

function AddModal({ onClose, onSave, editing }) {
  const [form, setForm] = useState(editing || { type: 'expense', amount: '', category: 'Other', description: '', date: new Date().toISOString().slice(0, 10) })
  const cats = CATEGORIES[form.type] || CATEGORIES.expense
  const set = (k, v) => setForm(f => ({ ...f, [k]: v, ...(k === 'type' ? { category: CATEGORIES[v][0] } : {}) }))

  const save = () => {
    if (!form.amount || isNaN(Number(form.amount))) return
    onSave({ ...form, amount: parseFloat(form.amount) })
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass rounded-2xl w-full max-w-md p-6 flex flex-col gap-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-lg">{editing ? 'Edit Entry' : 'Add Entry'}</h2>
          <button onClick={onClose} className="icon-btn"><X size={18} /></button>
        </div>

        {/* Type toggle */}
        <div className="flex gap-2 bg-white/5 rounded-xl p-1">
          {['income','expense'].map(t => (
            <button key={t} onClick={() => set('type', t)}
              className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all ${form.type === t
                ? t === 'income' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
                : 'text-foreground-muted hover:text-foreground'}`}>
              {t === 'income' ? '💰 Income' : '💸 Expense'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Amount (₹)</label>
          <input type="number" placeholder="0" value={form.amount} onChange={e => set('amount', e.target.value)}
            className="input w-full text-lg font-bold" autoFocus />
        </div>

        {/* Category */}
        <div>
          <label className="text-xs text-foreground-muted mb-1 block">Category</label>
          <div className="flex flex-wrap gap-2">
            {cats.map(c => (
              <button key={c} onClick={() => set('category', c)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                  form.category === c ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' : 'border-border text-foreground-muted hover:border-border-strong'
                }`}>
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Description + Date */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs text-foreground-muted mb-1 block">Description</label>
            <input placeholder="optional note" value={form.description} onChange={e => set('description', e.target.value)} className="input w-full" />
          </div>
          <div>
            <label className="text-xs text-foreground-muted mb-1 block">Date</label>
            <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className="input" />
          </div>
        </div>

        <button onClick={save} className="btn-primary flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save Changes' : 'Add Entry'}
        </button>
      </div>
    </div>
  )
}

export default function ExpensePage() {
  const [entries, setEntries]     = useState([])
  const [summary, setSummary]     = useState(null)
  const [loading, setLoading]     = useState(true)
  const [showAdd, setShowAdd]     = useState(false)
  const [editing, setEditing]     = useState(null)
  const [filterType, setFilterType] = useState('all')

  const load = useCallback(async () => {
    try {
      const [e, s] = await Promise.all([
        api.getExpenses(),
        api.getExpenseSummary(),
      ])
      setEntries(e)
      setSummary(s)
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const save = async (form) => {
    if (editing) {
      await api.updateExpense(editing.id, form)
    } else {
      await api.createExpense(form)
    }
    setShowAdd(false); setEditing(null); load()
  }

  const del = async (id) => {
    if (!confirm('Delete this entry?')) return
    await api.deleteExpense(id)
    load()
  }

  const filtered = filterType === 'all' ? entries : entries.filter(e => e.type === filterType)

  // Group by month
  const grouped = filtered.reduce((acc, e) => {
    const m = e.date?.slice(0, 7) || 'Unknown'
    if (!acc[m]) acc[m] = []
    acc[m].push(e)
    return acc
  }, {})

  const maxMonthly = summary?.monthly?.length
    ? Math.max(...summary.monthly.map(m => Math.max(m.income, m.expenses)))
    : 1

  // Totals
  const totalIncome  = entries.filter(e => e.type === 'income').reduce((s, e) => s + e.amount, 0)
  const totalExpense = entries.filter(e => e.type === 'expense').reduce((s, e) => s + e.amount, 0)
  const netBalance   = totalIncome - totalExpense

  if (loading) return <div className="flex items-center justify-center h-64 text-foreground-muted text-sm">Loading…</div>

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Wallet size={24} className="text-[var(--accent)]" /> Expense Tracker</h1>
          <p className="text-foreground-muted text-sm mt-1">Your personal finance log — between jobs edition 💸</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Entry
        </button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Income',   value: fmt(totalIncome),  icon: TrendingUp,   color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Total Expenses', value: fmt(totalExpense), icon: TrendingDown, color: 'text-red-400',     bg: 'bg-red-500/10' },
          { label: 'Net Balance',    value: fmt(netBalance),   icon: DollarSign,   color: netBalance >= 0 ? 'text-emerald-400' : 'text-red-400', bg: netBalance >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10' },
          { label: 'Runway',         value: summary?.runway_months != null ? `${summary.runway_months} mo` : '—', icon: BarChart3, color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-light)]' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="glass rounded-xl p-4">
            <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
              <Icon size={18} className={color} />
            </div>
            <div className="text-xl font-bold">{value}</div>
            <div className="text-xs text-foreground-muted mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Monthly chart */}
      {summary?.monthly?.length > 0 && (
        <div className="glass rounded-xl p-5">
          <h2 className="font-semibold mb-4 flex items-center gap-2"><BarChart3 size={16} /> Monthly Overview</h2>
          <div className="space-y-4">
            {summary.monthly.map(m => (
              <div key={m.month}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-foreground font-medium">{m.month}</span>
                  <span className={`font-bold ${m.net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    Net: {fmt(m.net)}
                  </span>
                </div>
                <MiniBar income={m.income} expense={m.expenses} maxVal={maxMonthly} />
              </div>
            ))}
          </div>
          {summary.avg_monthly_burn > 0 && (
            <p className="text-xs text-foreground-muted mt-4 pt-3 border-t border-border">
              Avg monthly burn: <span className="text-red-400 font-semibold">{fmt(summary.avg_monthly_burn)}</span>
              {summary.runway_months != null && (
                <> · Runway: <span className="text-[var(--accent)] font-semibold">{summary.runway_months} months</span></>
              )}
            </p>
          )}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2">
        {['all','income','expense'].map(t => (
          <button key={t} onClick={() => setFilterType(t)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
              filterType === t ? 'bg-[var(--accent)] text-white' : 'bg-white/5 text-foreground-muted hover:text-foreground'
            }`}>
            {t === 'all' ? 'All' : t === 'income' ? '💰 Income' : '💸 Expenses'}
          </button>
        ))}
      </div>

      {/* Transaction list */}
      {Object.keys(grouped).length === 0 ? (
        <div className="glass rounded-xl p-12 text-center text-foreground-muted">
          <Wallet size={40} className="mx-auto mb-3 opacity-30" />
          <p>No entries yet. Add your first income or expense.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).sort(([a],[b]) => b.localeCompare(a)).map(([month, items]) => (
            <div key={month}>
              <div className="flex items-center gap-3 mb-3">
                <Calendar size={14} className="text-foreground-muted" />
                <span className="text-sm font-semibold text-foreground-muted">{month}</span>
                <div className="flex-1 h-px bg-border" />
                <span className={`text-xs font-bold ${
                  items.reduce((s, e) => s + (e.type === 'income' ? e.amount : -e.amount), 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {fmt(items.reduce((s, e) => s + (e.type === 'income' ? e.amount : -e.amount), 0))}
                </span>
              </div>
              <div className="space-y-2">
                {items.map(e => (
                  <div key={e.id} className="glass rounded-xl px-4 py-3 flex items-center gap-4 hover:bg-white/5 transition-colors group">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: CAT_COLORS[e.category] || '#6b7280' }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{e.description || e.category}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 text-foreground-muted flex items-center gap-1">
                          <Tag size={10} /> {e.category}
                        </span>
                      </div>
                      <div className="text-xs text-foreground-muted mt-0.5">{e.date}</div>
                    </div>
                    <div className={`text-base font-bold shrink-0 ${e.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {e.type === 'income' ? '+' : '-'}{fmt(e.amount)}
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => { setEditing(e); setShowAdd(true) }} className="icon-btn"><Edit2 size={14} /></button>
                      <button onClick={() => del(e.id)} className="icon-btn text-red-400"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && <AddModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
    </div>
  )
}
