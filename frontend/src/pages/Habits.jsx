import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { Activity, Plus, Trash2, Flame, Check } from 'lucide-react'

const COLOR_OPTIONS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
  '#f97316', '#22c55e', '#06b6d4', '#eab308',
]

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function HabitForm({ initial = {}, onSave, onClose }) {
  const [form, setForm] = useState({
    title: '', description: '', frequency: 'daily', target_days: [], color: '#6366f1', ...initial,
  })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const toggleDay = (day) => setForm((f) => ({
    ...f,
    target_days: f.target_days.includes(day)
      ? f.target_days.filter((d) => d !== day)
      : [...f.target_days, day],
  }))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label">Title *</label>
        <input className="input" value={form.title} onChange={set('title')} required placeholder="e.g. Morning meditation" />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none" rows={2} value={form.description} onChange={set('description')} />
      </div>
      <div>
        <label className="label">Frequency</label>
        <select className="input" value={form.frequency} onChange={set('frequency')}>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
        </select>
      </div>
      {form.frequency === 'weekly' && (
        <div className="animate-fade-in">
          <label className="label">Target Days</label>
          <div className="flex gap-1.5 flex-wrap">
            {DAYS.map((d) => (
              <button key={d} type="button" onClick={() => toggleDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  form.target_days.includes(d)
                    ? 'text-white' : 'bg-surface-2 text-muted hover:text-[var(--text)]'
                }`}
                style={form.target_days.includes(d) ? { background: form.color } : {}}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <label className="label">Color</label>
        <div className="flex gap-2 flex-wrap">
          {COLOR_OPTIONS.map((c) => (
            <button key={c} type="button" onClick={() => setForm((f) => ({ ...f, color: c }))}
              className="w-7 h-7 rounded-full transition-transform hover:scale-110"
              style={{ background: c, outline: form.color === c ? `3px solid ${c}` : 'none', outlineOffset: '2px' }} />
          ))}
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 justify-center">Cancel</Button>
        <Button type="submit" loading={saving} className="flex-1 justify-center">Save Habit</Button>
      </div>
    </form>
  )
}

// Compact 30-day calendar showing log status
function HabitCalendar({ logs, color }) {
  const today = new Date()
  const logSet = new Set(logs)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (29 - i))
    return d.toISOString().split('T')[0]
  })

  return (
    <div className="flex gap-0.5 flex-wrap mt-2">
      {days.map((day) => (
        <div key={day} title={day}
          className="w-4 h-4 rounded-sm transition-opacity"
          style={{
            background: logSet.has(day) ? color : 'rgba(255,255,255,0.06)',
            opacity: logSet.has(day) ? 1 : 0.6,
          }} />
      ))}
    </div>
  )
}

export default function Habits() {
  const [habits, setHabits] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)

  const load = useCallback(async () => {
    try {
      const r = await api.get('/habits')
      setHabits(r.data)
    } catch (_) {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const handleSave = async (data) => {
    if (modal === 'create') {
      const r = await api.post('/habits', data)
      setHabits((h) => [...h, r.data])
    } else {
      const r = await api.put(`/habits/${modal.id}`, data)
      setHabits((h) => h.map((x) => (x.id === modal.id ? { ...x, ...r.data } : x)))
    }
    setModal(null)
  }

  const handleDelete = async (id) => {
    await api.delete(`/habits/${id}`)
    setHabits((h) => h.filter((x) => x.id !== id))
  }

  const handleToggleToday = async (habit) => {
    const today = new Date().toISOString().split('T')[0]
    if (habit.completed_today) {
      await api.delete(`/habits/${habit.id}/log/${today}`)
      setHabits((h) => h.map((x) => x.id === habit.id
        ? { ...x, completed_today: false, streak: Math.max(0, x.streak - 1),
            recent_logs: x.recent_logs.filter((d) => d !== today) }
        : x))
    } else {
      await api.post(`/habits/${habit.id}/log`, { date: today })
      setHabits((h) => h.map((x) => x.id === habit.id
        ? { ...x, completed_today: true, streak: x.streak + 1,
            recent_logs: [today, ...x.recent_logs] }
        : x))
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold">Habits</h1>
          <p className="text-muted text-sm">
            {habits.filter((h) => h.completed_today).length}/{habits.length} done today
          </p>
        </div>
        <Button onClick={() => setModal('create')}><Plus size={16} /> New Habit</Button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="card h-28 animate-pulse bg-surface-2" />)}</div>
      ) : habits.length === 0 ? (
        <EmptyState icon={Activity} title="No habits yet" description="Build positive routines by tracking daily habits"
          action={<Button onClick={() => setModal('create')}><Plus size={14} /> New Habit</Button>} />
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => (
            <Card key={habit.id} hover className="space-y-3">
              <div className="flex items-start gap-3">
                {/* Complete toggle */}
                <button onClick={() => handleToggleToday(habit)}
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all"
                  style={{
                    background: habit.completed_today ? habit.color : 'rgba(255,255,255,0.05)',
                    boxShadow: habit.completed_today ? `0 0 12px ${habit.color}40` : 'none',
                  }}>
                  {habit.completed_today
                    ? <Check size={18} className="text-white" />
                    : <div className="w-5 h-5 rounded-full border-2 border-white/20" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm">{habit.title}</h3>
                    {habit.streak > 0 && (
                      <div className="flex items-center gap-0.5 text-xs font-semibold text-orange-400">
                        <Flame size={12} /> {habit.streak}
                      </div>
                    )}
                    <span className="text-xs text-muted ml-auto capitalize">{habit.frequency}</span>
                  </div>
                  {habit.description && (
                    <p className="text-xs text-muted mt-0.5">{habit.description}</p>
                  )}
                </div>

                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setModal(habit)} className="btn-ghost p-1.5 rounded-lg">
                    <Activity size={13} />
                  </button>
                  <button onClick={() => handleDelete(habit.id)} className="btn-danger p-1.5 rounded-lg">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* 30-day calendar strip */}
              <div>
                <p className="text-xs text-muted mb-1">Last 30 days</p>
                <HabitCalendar logs={habit.recent_logs ?? []} color={habit.color} />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'create' ? 'New Habit' : 'Edit Habit'}>
        {modal && (
          <HabitForm
            initial={modal === 'create' ? {} : modal}
            onSave={handleSave}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </div>
  )
}
