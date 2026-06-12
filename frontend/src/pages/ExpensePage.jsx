import { useState, useEffect, useCallback } from 'react'
import { api } from '../utils/api'
import {
  Plus, TrendingDown, TrendingUp, Wallet, Trash2, Edit2, X, Check,
  Calendar, Tag, DollarSign, BarChart3
} from 'lucide-react'
import { Card, Button, Input, PageTransition } from '../components/shared'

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
        <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
          <div className="h-full rounded-full bg-emerald-450 transition-all duration-700" style={{ width: `${iW}%` }} />
        </div>
        <div className="w-16 text-[10px] text-right text-[var(--text-muted)] font-mono">{fmt(income)}</div>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-12 text-[10px] text-red-400 font-semibold shrink-0">OUT</div>
        <div className="flex-1 h-2 rounded-full bg-[var(--border)] overflow-hidden">
          <div className="h-full rounded-full bg-red-450 transition-all duration-700" style={{ width: `${eW}%` }} />
        </div>
        <div className="w-16 text-[10px] text-right text-[var(--text-muted)] font-mono">{fmt(expense)}</div>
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
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[1100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass-l2 w-full max-w-md p-6 relative flex flex-col gap-4" onClick={e => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors border-none bg-transparent cursor-pointer">
          <X size={20} />
        </button>
        <h2 className="font-heading font-bold text-lg text-[var(--text)]">{editing ? 'Edit Transaction' : 'Add Transaction'}</h2>

        {/* Type toggle */}
        <div className="flex gap-1.5 bg-[var(--glass)] rounded-xl p-1 border border-[var(--border)]">
          {['income','expense'].map(t => {
            const isActive = form.type === t
            return (
              <button key={t} onClick={() => set('type', t)}
                className={`flex-grow py-2 rounded-lg text-xs font-bold transition-all cursor-pointer border-none
                  ${isActive
                    ? t === 'income' ? 'bg-emerald-500 text-black shadow-sm' : 'bg-red-500 text-white shadow-sm'
                    : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text)]'}`}>
                {t === 'income' ? '💰 Income' : '💸 Expense'}
              </button>
            )
          })}
        </div>

        {/* Amount */}
        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Amount (₹)</label>
          <Input type="number" placeholder="0" value={form.amount} onChange={e => set('amount', e.target.value)}
            className="w-full text-lg font-bold font-mono" autoFocus />
        </div>

        {/* Category */}
        <div>
          <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5 block">Category</label>
          <div className="flex flex-wrap gap-1.5">
            {cats.map(c => (
              <button key={c} onClick={() => set('category', c)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer
                  ${form.category === c 
                    ? 'border-[var(--accent)] bg-[var(--accent-light)] text-[var(--accent)]' 
                    : 'bg-transparent border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}>
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Description + Date */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Description</label>
            <Input placeholder="e.g. Amazon subscription" value={form.description} onChange={e => set('description', e.target.value)} className="w-full text-sm" />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--text-secondary)] mb-1 block">Date</label>
            <Input type="date" value={form.date} onChange={e => set('date', e.target.value)} className="text-sm cursor-pointer" />
          </div>
        </div>

        <Button onClick={save} variant="primary" className="w-full py-2.5 mt-2 flex items-center justify-center gap-2">
          <Check size={16} /> {editing ? 'Save Changes' : 'Add Entry'}
        </Button>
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
    if (!confirm('Delete this transaction?')) return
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

  if (loading) return <div className="flex items-center justify-center h-64 text-[var(--text-secondary)] text-sm animate-pulse">Loading Expense Ledger…</div>

  return (
    <PageTransition>
      <div className="space-y-6 max-w-6xl mx-auto pb-24">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
              <Wallet size={26} className="text-[var(--accent)]" /> Expense Tracker
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Your personal finance log — between jobs edition 💸</p>
          </div>
          <Button onClick={() => setShowAdd(true)} variant="primary" className="flex items-center gap-2 py-2">
            <Plus size={16} /> Add Entry
          </Button>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Income',   value: fmt(totalIncome),  icon: TrendingUp,   color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
            { label: 'Total Expenses', value: fmt(totalExpense), icon: TrendingDown, color: 'text-red-400',     bg: 'bg-red-500/10' },
            { label: 'Net Balance',    value: fmt(netBalance),   icon: DollarSign,   color: netBalance >= 0 ? 'text-emerald-450' : 'text-red-405', bg: netBalance >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10' },
            { label: 'Estimated Runway', value: summary?.runway_months != null ? `${summary.runway_months} mo` : '—', icon: BarChart3, color: 'text-[var(--accent)]', bg: 'bg-[var(--accent-light)]' },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <Card key={label} hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-4 rounded-2xl">
              <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-3`}>
                <Icon size={18} className={color} />
              </div>
              <div className="text-xl font-bold text-[var(--text)] font-mono">{value}</div>
              <div className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">{label}</div>
            </Card>
          ))}
        </div>

        {/* Monthly chart */}
        {summary?.monthly?.length > 0 && (
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-5 rounded-2xl">
            <h2 className="font-heading font-bold mb-4 text-sm flex items-center gap-2 text-[var(--text)]">
              <BarChart3 size={16} className="text-[var(--accent)]" /> Monthly Summary
            </h2>
            <div className="space-y-4">
              {summary.monthly.map(m => (
                <div key={m.month}>
                  <div className="flex justify-between text-xs mb-1 font-semibold">
                    <span className="text-[var(--text)]">{m.month}</span>
                    <span className={`font-mono ${m.net >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      Net: {fmt(m.net)}
                    </span>
                  </div>
                  <MiniBar income={m.income} expense={m.expenses} maxVal={maxMonthly} />
                </div>
              ))}
            </div>
            {summary.avg_monthly_burn > 0 && (
              <p className="text-xs text-[var(--text-muted)] mt-4 pt-3 border-t border-[var(--border)]/35">
                Avg monthly burn: <span className="text-red-405 font-bold font-mono">{fmt(summary.avg_monthly_burn)}</span>
                {summary.runway_months != null && (
                  <> · Est. Runway: <span className="text-[var(--accent)] font-bold font-mono">{summary.runway_months} months</span></>
                )}
              </p>
            )}
          </Card>
        )}

        {/* Filter tabs */}
        <div className="flex gap-2">
          {['all','income','expense'].map(t => (
            <button key={t} onClick={() => setFilterType(t)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all border cursor-pointer
                ${filterType === t 
                  ? 'bg-[var(--accent)] text-white border-transparent' 
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:text-[var(--text)]'
                }`}>
              {t === 'all' ? 'All' : t === 'income' ? '💰 Income' : '💸 Expenses'}
            </button>
          ))}
        </div>

        {/* Transaction list */}
        {Object.keys(grouped).length === 0 ? (
          <Card hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] p-12 text-center text-[var(--text-secondary)]">
            <Wallet size={40} className="mx-auto mb-3 opacity-30 text-[var(--accent)]" />
            <p className="text-sm font-semibold">No transactions found. Add income or expenses to start tracking.</p>
          </Card>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).sort(([a],[b]) => b.localeCompare(a)).map(([month, items]) => (
              <div key={month} className="space-y-3">
                <div className="flex items-center gap-3">
                  <Calendar size={14} className="text-[var(--text-muted)]" />
                  <span className="text-xs font-bold text-[var(--text-secondary)] font-heading uppercase tracking-wider">{month}</span>
                  <div className="flex-1 h-px bg-[var(--border)]/20" />
                  <span className={`text-xs font-bold font-mono ${
                    items.reduce((s, e) => s + (e.type === 'income' ? e.amount : -e.amount), 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    Net: {fmt(items.reduce((s, e) => s + (e.type === 'income' ? e.amount : -e.amount), 0))}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map(e => (
                    <Card key={e.id} hoverable={false} className="border border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex items-center gap-4 group">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style={{ background: CAT_COLORS[e.category] || '#6b7280' }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[var(--text)] truncate">{e.description || e.category}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--glass)] border border-[var(--border)]/30 text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                            <Tag size={9} /> {e.category}
                          </span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">{e.date}</div>
                      </div>
                      <div className={`text-sm font-bold shrink-0 font-mono ${e.type === 'income' ? 'text-emerald-400' : 'text-red-405'}`}>
                        {e.type === 'income' ? '+' : '-'}{fmt(e.amount)}
                      </div>
                      <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { setEditing(e); setShowAdd(true) }} className="p-1.5 text-[var(--text-secondary)] hover:text-foreground rounded bg-[var(--glass)] border border-[var(--border)] cursor-pointer transition-colors" title="Edit">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => del(e.id)} className="p-1.5 text-[var(--text-secondary)] hover:text-red-400 rounded bg-[var(--glass)] border border-[var(--border)] cursor-pointer transition-colors" title="Delete">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {showAdd && <AddModal onClose={() => { setShowAdd(false); setEditing(null) }} onSave={save} editing={editing} />}
      </div>
    </PageTransition>
  )
}
