import { useState, useRef, useCallback } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import listPlugin from '@fullcalendar/list'
import { Modal } from '../components/ui/Modal'
import { Button } from '../components/ui/Button'
import { Plus, Trash2 } from 'lucide-react'
import api from '../api/client'

const COLOR_OPTIONS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f43f5e',
  '#f97316', '#eab308', '#22c55e', '#06b6d4',
]

// The calendar gives "2026-10-20T09:00:00+05:30"; the form fields and the API use "2026-10-20T09:00".
const toField = (value, allDay) => value.slice(0, allDay ? 10 : 16)

const toCalendarEvent = (ev) => ({
  id: String(ev.id),
  title: ev.title,
  start: ev.start_time,
  end: ev.end_time,
  allDay: ev.all_day,
  backgroundColor: ev.color,
  borderColor: ev.color,
  extendedProps: ev,
})

function EventForm({ initial = {}, onSave, onClose }) {
  const [form, setForm] = useState({
    title: '', start_time: '', end_time: '',
    all_day: false, color: '#6366f1', ...initial,
    description: initial.description ?? '',
  })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const setAllDay = (e) => {
    const allDay = e.target.checked
    const convert = (value) => value && (allDay ? value.slice(0, 10) : `${value}T09:00`)
    setForm((f) => ({ ...f, all_day: allDay, start_time: convert(f.start_time), end_time: convert(f.end_time) }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try { await onSave(form) } finally { setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label">Title *</label>
        <input className="input" value={form.title} onChange={set('title')} required placeholder="Event name" />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none" rows={2} value={form.description} onChange={set('description')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Start *</label>
          <input type={form.all_day ? 'date' : 'datetime-local'} className="input"
            value={form.start_time} onChange={set('start_time')} required />
        </div>
        <div>
          <label className="label">End *</label>
          <input type={form.all_day ? 'date' : 'datetime-local'} className="input"
            value={form.end_time} onChange={set('end_time')} required />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="all_day" checked={form.all_day} onChange={setAllDay}
          className="w-4 h-4 accent-indigo-500 rounded" />
        <label htmlFor="all_day" className="text-sm">All-day event</label>
      </div>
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
        <Button type="submit" loading={saving} className="flex-1 justify-center">Save Event</Button>
      </div>
    </form>
  )
}

export default function CalendarPage() {
  const calRef = useRef(null)
  const [events, setEvents] = useState([])
  const [modal, setModal] = useState(null) // null | 'create' | 'detail' | 'edit'
  const [selected, setSelected] = useState(null) // event for detail/delete
  const [createDefaults, setCreateDefaults] = useState({})

  // Load events for the visible date range
  const handleDatesSet = useCallback(async ({ startStr, endStr }) => {
    try {
      const r = await api.get('/events', { params: { start: startStr, end: endStr } })
      setEvents(r.data.map(toCalendarEvent))
    } catch (_) {}
  }, [])

  const handleDateClick = (info) => {
    setCreateDefaults({
      start_time: toField(info.dateStr, info.allDay),
      end_time: toField(info.dateStr, info.allDay),
      all_day: info.allDay,
    })
    setModal('create')
  }

  const handleSelect = (info) => {
    setCreateDefaults({
      start_time: toField(info.startStr, info.allDay),
      end_time: toField(info.endStr, info.allDay),
      all_day: info.allDay,
    })
    setModal('create')
  }

  const handleEventClick = (info) => {
    setSelected(info.event)
    setModal('detail')
  }

  const handleEventDrop = async (info) => {
    try {
      const { id, startStr, endStr, allDay } = info.event
      const r = await api.put(`/events/${id}`, {
        start_time: toField(startStr, allDay),
        end_time: toField(endStr || startStr, allDay),
        all_day: allDay,
      })
      setEvents((prev) => prev.map((e) => (e.id === id ? toCalendarEvent(r.data) : e)))
    } catch (_) { info.revert() }
  }

  const handleSave = async (data) => {
    try {
      if (modal === 'create') {
        const r = await api.post('/events', data)
        setEvents((prev) => [...prev, toCalendarEvent(r.data)])
      } else {
        const r = await api.put(`/events/${selected.id}`, data)
        setEvents((prev) => prev.map((e) => (e.id === selected.id ? toCalendarEvent(r.data) : e)))
      }
      setModal(null)
    } catch (_) {}
  }

  const handleDelete = async () => {
    if (!selected) return
    try {
      await api.delete(`/events/${selected.id}`)
      setEvents((prev) => prev.filter((e) => e.id !== String(selected.id)))
      setModal(null)
    } catch (_) {}
  }

  return (
    <div className="p-4 md:p-6 animate-fade-in">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold">Calendar</h1>
          <p className="text-muted text-sm">Click a date or drag to create events</p>
        </div>
        <Button onClick={() => { setCreateDefaults({}); setModal('create') }}>
          <Plus size={16} /> New Event
        </Button>
      </div>

      {/* FullCalendar */}
      <div className="card p-0 overflow-hidden fc-wrapper">
        <style>{`
          .fc-wrapper .fc { --fc-border-color: var(--border); --fc-page-bg-color: transparent;
            --fc-neutral-bg-color: var(--surface-2); --fc-today-bg-color: rgba(99,102,241,0.08);
            --fc-event-bg-color: #6366f1; --fc-event-border-color: #6366f1;
            --fc-button-bg-color: var(--surface-2); --fc-button-border-color: var(--border);
            --fc-button-text-color: var(--text); --fc-button-hover-bg-color: var(--accent);
            --fc-button-hover-border-color: var(--accent); --fc-button-active-bg-color: var(--accent); }
          .fc-wrapper .fc-toolbar { padding: 16px; }
          .fc-wrapper .fc-toolbar-title { font-size: 1rem; font-weight: 600; }
          .fc-wrapper .fc-col-header-cell { padding: 8px 0; font-size: 12px; font-weight: 600;
            color: var(--text-muted); background: var(--surface-2); }
          .fc-wrapper .fc-daygrid-day-number, .fc-wrapper .fc-timegrid-slot-label { font-size: 12px; color: var(--text-muted); }
          .fc-wrapper .fc-event { border-radius: 6px; font-size: 12px; font-weight: 500; border: none !important; }
          .fc-wrapper .fc-button { border-radius: 8px; font-size: 13px; font-weight: 500; }
          .fc-wrapper .fc-button-primary:not(:disabled):active, .fc-wrapper .fc-button-primary.fc-button-active { background: var(--accent) !important; }
          .fc-wrapper .fc-list-event:hover td { background: var(--surface-2); }
          .fc-wrapper .fc-list-event-title a { color: var(--text); }
          .fc-wrapper .fc-scroller { scrollbar-width: thin; }
        `}</style>
        <FullCalendar
          ref={calRef}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
          }}
          events={events}
          datesSet={handleDatesSet}
          dateClick={handleDateClick}
          select={handleSelect}
          eventClick={handleEventClick}
          eventDrop={handleEventDrop}
          eventResize={handleEventDrop}
          selectable={true}
          editable={true}
          height="auto"
          aspectRatio={1.8}
          nowIndicator={true}
          dayMaxEvents={3}
        />
      </div>

      {/* Create / Edit modal */}
      <Modal
        open={modal !== null}
        onClose={() => setModal(null)}
        title={{ create: 'New Event', edit: 'Edit Event' }[modal] ?? 'Event Details'}
      >
        {modal === 'create' && (
          <EventForm initial={createDefaults} onSave={handleSave} onClose={() => setModal(null)} />
        )}
        {modal === 'edit' && selected && (
          <EventForm initial={selected.extendedProps} onSave={handleSave} onClose={() => setModal(null)} />
        )}
        {modal === 'detail' && selected && (
          <div className="space-y-4">
            <div>
              <div className="w-3 h-3 rounded-full inline-block mr-2" style={{ background: selected.backgroundColor }} />
              <span className="font-semibold">{selected.title}</span>
            </div>
            {selected.extendedProps?.description && (
              <p className="text-sm text-muted">{selected.extendedProps.description}</p>
            )}
            <div className="text-sm space-y-1">
              <p className="text-muted">Start: <span className="text-[var(--text)]">{new Date(selected.start).toLocaleString()}</span></p>
              {selected.end && <p className="text-muted">End: <span className="text-[var(--text)]">{new Date(selected.end).toLocaleString()}</span></p>}
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="ghost" onClick={() => setModal('edit')} className="flex-1 justify-center">Edit</Button>
              <Button variant="danger" onClick={handleDelete} className="flex-1 justify-center">
                <Trash2 size={14} /> Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
