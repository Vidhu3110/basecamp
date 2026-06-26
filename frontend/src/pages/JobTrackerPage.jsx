import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import { Plus, Trash2 } from 'lucide-react'
import { PremiumPanel, PremiumButton, PremiumToolbar } from '../components/premium/PremiumUI'

const PROGRESS_OPTIONS = ['Applied', 'Assessment', 'Interviewing', 'Offer', 'Rejected']

const PROGRESS_COLORS = {
  Applied: 'text-slate-500 dark:text-slate-400',
  Assessment: 'text-amber-600 dark:text-amber-500',
  Interviewing: 'text-blue-600 dark:text-blue-500',
  Offer: 'text-emerald-600 dark:text-emerald-500',
  Rejected: 'text-red-600 dark:text-red-500',
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export default function JobTrackerPage() {
  const toast = useToast()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const saveTimers = useRef({})

  const load = useCallback(async () => {
    try {
      const data = await api.getJobs()
      setRows(data)
    } catch {
      toast.error('Failed to load job applications')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    const c = { total: rows.length, active: 0, offer: 0 }
    for (const r of rows) {
      if (r.progress === 'Offer') c.offer++
      else if (r.progress !== 'Rejected') c.active++
    }
    return c
  }, [rows])

  const scheduleSave = (id, patch) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r))
    clearTimeout(saveTimers.current[id])
    saveTimers.current[id] = setTimeout(async () => {
      try {
        const updated = await api.updateJob(id, patch)
        setRows(prev => prev.map(r => r.id === id ? updated : r))
      } catch {
        toast.error('Failed to save changes')
        load()
      }
    }, 500)
  }

  const addRow = async () => {
    try {
      const job = await api.createJob({
        company_name: 'New Company',
        date_applied: todayISO(),
        progress: 'Applied',
      })
      setRows(prev => [job, ...prev])
      toast.success('Row added')
    } catch {
      toast.error('Failed to add row')
    }
  }

  const deleteRow = async (id) => {
    try {
      await api.deleteJob(id)
      setRows(prev => prev.filter(r => r.id !== id))
      toast.success('Row deleted')
    } catch {
      toast.error('Failed to delete row')
    }
  }

  return (
    <PremiumPanel className="mx-auto max-w-5xl flex flex-col gap-0 !overflow-visible">
      <PremiumToolbar>
        <PremiumButton onClick={addRow} className="!text-xs">
          <Plus size={14} /> Add Row
        </PremiumButton>
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="stat-chip">
            <span className="stat-value">{counts.total}</span>
            <span className="stat-label">Total</span>
          </div>
          <div className="h-6 w-px bg-border hidden sm:block" />
          <div className="stat-chip">
            <span className="stat-value text-accent">{counts.active}</span>
            <span className="stat-label">Active</span>
          </div>
          <div className="h-6 w-px bg-border hidden sm:block" />
          <div className="stat-chip">
            <span className="stat-value text-emerald-600 dark:text-emerald-500">{counts.offer}</span>
            <span className="stat-label">Offers</span>
          </div>
        </div>
      </PremiumToolbar>

      <div className="border-t border-[var(--lc-border)]">
        <div className="overflow-x-auto">
          <table className="data-table min-w-[640px]">
            <thead>
              <tr>
                <th className="w-[40%]">Company Name</th>
                <th className="w-[25%]">Date Applied</th>
                <th className="w-[25%]">Progress</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="!p-0">
                    <div className="px-4 py-14 text-center text-foreground-muted text-xs">Loading…</div>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="!p-0">
                    <div className="px-4 py-14 text-center text-foreground-muted text-xs">
                      No applications yet. Click <strong className="text-foreground">Add Row</strong> to start tracking.
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map(row => (
                  <tr key={row.id}>
                    <td>
                      <input
                        type="text"
                        value={row.company_name}
                        onChange={e => scheduleSave(row.id, { company_name: e.target.value })}
                        className="cell-input font-medium"
                        placeholder="Company name"
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={row.date_applied || ''}
                        onChange={e => scheduleSave(row.id, { date_applied: e.target.value })}
                        className="cell-input font-mono"
                      />
                    </td>
                    <td>
                      <select
                        value={row.progress || 'Applied'}
                        onChange={e => scheduleSave(row.id, { progress: e.target.value })}
                        className={`cell-input font-semibold cursor-pointer appearance-none ${PROGRESS_COLORS[row.progress] || 'text-foreground'}`}
                      >
                        {PROGRESS_OPTIONS.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </td>
                    <td className="!px-2 text-center">
                      <button
                        type="button"
                        onClick={() => deleteRow(row.id)}
                        className="p-1.5 rounded-lg border-none bg-transparent text-foreground-muted hover:text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
                        title="Delete row"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {rows.length > 0 && (
        <p className="text-[10px] text-[var(--lc-text-muted)] text-right px-5 py-3">
          Changes save automatically
        </p>
      )}
    </PremiumPanel>
  )
}