import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { Target, Plus, Pencil, Trash2, Check, ChevronRight, CheckCircle2 } from 'lucide-react'

function ProgressBar({ pct, color = '#6366f1' }) {
  return (
    <div className="h-2 rounded-full bg-surface-2 overflow-hidden mt-2">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(100, pct)}%`, background: color }}
      />
    </div>
  )
}

function GoalForm({ initial = {}, onSave, onClose }) {
  const [form, setForm] = useState({
    title: '', description: '', target_value: '', current_value: '0',
    unit: '', deadline: '', ...initial,
    target_value: initial.target_value ?? '',
    current_value: initial.current_value ?? '0',
  })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label">Title *</label>
        <input className="input" value={form.title} onChange={set('title')} required placeholder="e.g. Read 12 books" />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none" rows={2} value={form.description} onChange={set('description')} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label">Target *</label>
          <input type="number" min="0.01" step="any" className="input" value={form.target_value}
            onChange={set('target_value')} required placeholder="100" />
        </div>
        <div>
          <label className="label">Current</label>
          <input type="number" min="0" step="any" className="input" value={form.current_value}
            onChange={set('current_value')} placeholder="0" />
        </div>
        <div>
          <label className="label">Unit</label>
          <input className="input" value={form.unit} onChange={set('unit')} placeholder="books" />
        </div>
      </div>
      <div>
        <label className="label">Deadline</label>
        <input type="date" className="input" value={form.deadline} onChange={set('deadline')} />
      </div>
      <div className="flex gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 justify-center">Cancel</Button>
        <Button type="submit" loading={saving} className="flex-1 justify-center">Save Goal</Button>
      </div>
    </form>
  )
}

function MilestoneItem({ ms, onToggle }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <button onClick={() => onToggle(ms)}
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
          ms.done ? 'bg-emerald-500 border-emerald-500' : 'border-white/20 hover:border-indigo-400'}`}>
        {ms.done && <Check size={10} className="text-white" />}
      </button>
      <span className={`text-sm flex-1 ${ms.done ? 'line-through text-muted' : ''}`}>{ms.title}</span>
      {ms.due_date && <span className="text-xs text-muted">{ms.due_date}</span>}
    </div>
  )
}

export default function Goals() {
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [expanded, setExpanded] = useState(null)
  const [msForm, setMsForm] = useState({ goalId: null, title: '', due_date: '' })
  const [showMsForm, setShowMsForm] = useState(null)
  const [progressEdit, setProgressEdit] = useState({})

  const load = useCallback(async () => {
    try {
      const r = await api.get('/goals')
      setGoals(r.data)
    } catch (_) {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const handleSave = async (data) => {
    if (modal === 'create') {
      const r = await api.post('/goals', data)
      setGoals((g) => [r.data, ...g])
    } else {
      const r = await api.put(`/goals/${modal.id}`, data)
      setGoals((g) => g.map((x) => (x.id === modal.id ? r.data : x)))
    }
    setModal(null)
  }

  const handleDelete = async (id) => {
    await api.delete(`/goals/${id}`)
    setGoals((g) => g.filter((x) => x.id !== id))
    if (expanded === id) setExpanded(null)
  }

  const handleToggleMilestone = async (goal, ms) => {
    const r = await api.patch(`/goals/${goal.id}/milestones/${ms.id}`)
    setGoals((g) => g.map((x) => x.id === goal.id
      ? { ...x, milestones: x.milestones.map((m) => (m.id === ms.id ? r.data : m)) }
      : x))
  }

  const handleAddMilestone = async (goalId) => {
    if (!msForm.title.trim()) return
    const r = await api.post(`/goals/${goalId}/milestones`, { title: msForm.title, due_date: msForm.due_date || undefined })
    setGoals((g) => g.map((x) => x.id === goalId ? { ...x, milestones: [...x.milestones, r.data] } : x))
    setMsForm({ goalId: null, title: '', due_date: '' })
    setShowMsForm(null)
  }

  const handleUpdateProgress = async (goal) => {
    const val = progressEdit[goal.id]
    if (val === undefined) return
    const r = await api.put(`/goals/${goal.id}`, { current_value: parseFloat(val) })
    setGoals((g) => g.map((x) => (x.id === goal.id ? r.data : x)))
    setProgressEdit((p) => { const n = { ...p }; delete n[goal.id]; return n })
  }

  const statusColors = { active: 'text-indigo-400', completed: 'text-emerald-400', paused: 'text-yellow-400' }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold">Goals</h1>
          <p className="text-muted text-sm">{goals.filter(g => g.status === 'active').length} active goals</p>
        </div>
        <Button onClick={() => setModal('create')}><Plus size={16} /> New Goal</Button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="card h-24 animate-pulse bg-surface-2" />)}</div>
      ) : goals.length === 0 ? (
        <EmptyState icon={Target} title="No goals yet" description="Set your first measurable goal to start tracking progress"
          action={<Button onClick={() => setModal('create')}><Plus size={14} /> New Goal</Button>} />
      ) : (
        <div className="space-y-3">
          {goals.map((goal) => (
            <Card key={goal.id} hover className="space-y-3">
              {/* Header */}
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm">{goal.title}</h3>
                    <span className={`text-xs font-medium ${statusColors[goal.status]}`}>{goal.status}</span>
                  </div>
                  {goal.description && <p className="text-xs text-muted mt-0.5 truncate">{goal.description}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => setModal(goal)} className="btn-ghost p-1.5 rounded-lg"><Pencil size={13} /></button>
                  <button onClick={() => handleDelete(goal.id)} className="btn-danger p-1.5 rounded-lg"><Trash2 size={13} /></button>
                </div>
              </div>

              {/* Progress */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted">
                    {goal.current_value} / {goal.target_value} {goal.unit}
                  </span>
                  <span className="font-semibold text-indigo-400">{goal.progress_pct}%</span>
                </div>
                <ProgressBar pct={goal.progress_pct} />
              </div>

              {/* Inline progress update */}
              <div className="flex items-center gap-2">
                <input type="number" min="0" step="any" className="input py-1 px-2 text-xs w-24"
                  placeholder={String(goal.current_value)}
                  value={progressEdit[goal.id] ?? ''}
                  onChange={(e) => setProgressEdit((p) => ({ ...p, [goal.id]: e.target.value }))}
                />
                <Button variant="ghost" className="py-1 px-3 text-xs" onClick={() => handleUpdateProgress(goal)}>
                  Update
                </Button>
                {goal.deadline && (
                  <span className="text-xs text-muted ml-auto">Due {goal.deadline}</span>
                )}
              </div>

              {/* Milestones toggle */}
              {goal.milestones?.length > 0 && (
                <button onClick={() => setExpanded(expanded === goal.id ? null : goal.id)}
                  className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300">
                  <ChevronRight size={12} className={`transition-transform ${expanded === goal.id ? 'rotate-90' : ''}`} />
                  {goal.milestones.length} milestones
                  ({goal.milestones.filter(m => m.done).length} done)
                </button>
              )}

              {expanded === goal.id && (
                <div className="border-t border-default pt-3 space-y-0.5 animate-fade-in">
                  {goal.milestones.map((ms) => (
                    <MilestoneItem key={ms.id} ms={ms} onToggle={(m) => handleToggleMilestone(goal, m)} />
                  ))}
                </div>
              )}

              {/* Add milestone */}
              {showMsForm === goal.id ? (
                <div className="flex gap-2 pt-1 animate-fade-in">
                  <input className="input text-xs py-1.5 flex-1" placeholder="Milestone title"
                    value={msForm.title} onChange={(e) => setMsForm((f) => ({ ...f, title: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddMilestone(goal.id)} />
                  <input type="date" className="input text-xs py-1.5 w-32"
                    value={msForm.due_date} onChange={(e) => setMsForm((f) => ({ ...f, due_date: e.target.value }))} />
                  <Button className="py-1.5 px-3 text-xs" onClick={() => handleAddMilestone(goal.id)}>Add</Button>
                  <Button variant="ghost" className="py-1.5 px-2 text-xs" onClick={() => setShowMsForm(null)}>✕</Button>
                </div>
              ) : (
                <button onClick={() => { setShowMsForm(goal.id); setMsForm({ goalId: goal.id, title: '', due_date: '' }) }}
                  className="text-xs text-muted hover:text-indigo-400 transition-colors">
                  + Add milestone
                </button>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'create' ? 'New Goal' : 'Edit Goal'}>
        {modal && <GoalForm initial={modal === 'create' ? {} : modal} onSave={handleSave} onClose={() => setModal(null)} />}
      </Modal>
    </div>
  )
}
