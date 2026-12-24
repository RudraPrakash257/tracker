import { useState } from 'react'
import { useTasks } from '../hooks/useTasks'
import { localDate } from '../utils'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { Plus, CheckSquare, Pencil, Trash2, Check } from 'lucide-react'

const PRIORITIES = ['low', 'medium', 'high', 'urgent']
const STATUSES = ['pending', 'in_progress', 'completed']

function TaskForm({ initial = {}, onSave, onClose }) {
  const [form, setForm] = useState({
    title: '', description: '', priority: 'medium',
    status: 'pending', category: '', due_date: '',
    ...initial,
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
        <input className="input" value={form.title} onChange={set('title')} required placeholder="What needs to be done?" />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none" rows={2} value={form.description} onChange={set('description')} placeholder="Optional details…" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Priority</label>
          <select className="input" value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select className="input" value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Category</label>
          <input className="input" value={form.category} onChange={set('category')} placeholder="e.g. Work" />
        </div>
        <div>
          <label className="label">Due Date</label>
          <input type="date" className="input" value={form.due_date} onChange={set('due_date')} />
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose} className="flex-1 justify-center">Cancel</Button>
        <Button type="submit" loading={saving} className="flex-1 justify-center">Save Task</Button>
      </div>
    </form>
  )
}

export default function Tasks() {
  const { tasks, loading, error, create, update, remove, toggle } = useTasks()
  const [modal, setModal] = useState(null) // null | 'create' | task object
  const [filter, setFilter] = useState({ status: '', priority: '', category: '' })
  const [deleting, setDeleting] = useState(null)

  const visible = tasks.filter((t) => {
    if (filter.status && t.status !== filter.status) return false
    if (filter.priority && t.priority !== filter.priority) return false
    if (filter.category && !t.category?.toLowerCase().includes(filter.category.toLowerCase())) return false
    return true
  })

  const handleSave = async (data) => {
    if (modal === 'create') {
      await create(data)
    } else {
      await update(modal.id, data)
    }
    setModal(null)
  }

  const handleDelete = async (id) => {
    setDeleting(id)
    try { await remove(id) } finally { setDeleting(null) }
  }

  const categories = [...new Set(tasks.map((t) => t.category).filter(Boolean))]

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold">Tasks</h1>
          <p className="text-muted text-sm">{tasks.filter(t => t.status !== 'completed').length} remaining</p>
        </div>
        <Button onClick={() => setModal('create')}>
          <Plus size={16} /> New Task
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap mb-5">
        <select className="input w-auto text-xs py-1.5 px-3"
          value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace('_',' ')}</option>)}
        </select>
        <select className="input w-auto text-xs py-1.5 px-3"
          value={filter.priority} onChange={e => setFilter(f => ({ ...f, priority: e.target.value }))}>
          <option value="">All Priority</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        {categories.length > 0 && (
          <select className="input w-auto text-xs py-1.5 px-3"
            value={filter.category} onChange={e => setFilter(f => ({ ...f, category: e.target.value }))}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        {(filter.status || filter.priority || filter.category) && (
          <button onClick={() => setFilter({ status: '', priority: '', category: '' })}
            className="text-xs text-indigo-400 hover:text-indigo-300 px-2">Clear filters</button>
        )}
      </div>

      {/* Task list */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="card h-16 animate-pulse bg-surface-2" />)}
        </div>
      ) : error ? (
        <div className="card text-red-400 text-sm">{error}</div>
      ) : visible.length === 0 ? (
        <EmptyState icon={CheckSquare} title="No tasks here"
          description="Create your first task to get started"
          action={<Button onClick={() => setModal('create')}><Plus size={14} />New Task</Button>} />
      ) : (
        <div className="space-y-2">
          {visible.map((task) => (
            <Card key={task.id} hover className="flex items-start gap-3 group animate-fade-in">
              {/* Checkbox */}
              <button
                onClick={() => toggle(task)}
                className={`w-5 h-5 mt-0.5 rounded-full border-2 shrink-0 flex items-center justify-center transition-all ${
                  task.status === 'completed'
                    ? 'bg-emerald-500 border-emerald-500'
                    : 'border-white/20 hover:border-indigo-400'
                }`}
              >
                {task.status === 'completed' && <Check size={10} className="text-white" />}
              </button>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${task.status === 'completed' ? 'line-through text-muted' : ''}`}>
                  {task.title}
                </p>
                {task.description && (
                  <p className="text-xs text-muted mt-0.5 truncate">{task.description}</p>
                )}
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <Badge type="priority" value={task.priority} />
                  <Badge type="status" value={task.status} />
                  {task.category && (
                    <span className="badge bg-surface-2 text-muted">{task.category}</span>
                  )}
                  {task.due_date && (
                    <span className={`text-xs ${
                      task.due_date < localDate() && task.status !== 'completed'
                        ? 'text-red-400' : 'text-muted'
                    }`}>
                      Due {task.due_date}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <button onClick={() => setModal(task)} className="btn-ghost p-1.5 rounded-lg">
                  <Pencil size={13} />
                </button>
                <button
                  onClick={() => handleDelete(task.id)}
                  disabled={deleting === task.id}
                  className="btn-danger p-1.5 rounded-lg"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New Task' : 'Edit Task'}
      >
        {modal && (
          <TaskForm
            initial={modal === 'create' ? {} : modal}
            onSave={handleSave}
            onClose={() => setModal(null)}
          />
        )}
      </Modal>
    </div>
  )
}
