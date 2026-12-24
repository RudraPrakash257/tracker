import { useState, useRef } from 'react'
import api from '../api/client'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { FileUp, FileDown, CheckCircle2, AlertTriangle, Info } from 'lucide-react'

const ENTITIES = [
  { id: 'tasks',  label: 'Tasks',  desc: 'title, description, status, priority, category, due_date' },
  { id: 'events', label: 'Events', desc: 'title, description, start_time, end_time, all_day, color' },
  { id: 'goals',  label: 'Goals',  desc: 'title, description, target_value, current_value, unit, deadline' },
  { id: 'habits', label: 'Habits', desc: 'title, description, frequency, color' },
]

function EntityCard({ entity, onExport, onImport }) {
  const fileRef = useRef()
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)

  const handleFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImporting(true)
    setResult(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const r = await api.post(`/csv/import/${entity.id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setResult({ ok: true, inserted: r.data.inserted, errors: r.data.errors })
    } catch (err) {
      setResult({ ok: false, message: err.response?.data?.error ?? 'Import failed' })
    } finally {
      setImporting(false)
      fileRef.current.value = ''
    }
  }

  return (
    <Card hover className="space-y-3">
      <div>
        <h3 className="font-semibold text-sm">{entity.label}</h3>
        <p className="text-xs text-muted mt-0.5">Fields: {entity.desc}</p>
      </div>

      <div className="flex gap-2">
        <Button variant="ghost" className="flex-1 justify-center text-xs py-2"
          onClick={() => onExport(entity.id)}>
          <FileDown size={14} /> Export CSV
        </Button>
        <Button variant="ghost" className="flex-1 justify-center text-xs py-2"
          onClick={() => fileRef.current?.click()} loading={importing}>
          <FileUp size={14} /> Import CSV
        </Button>
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
      </div>

      {result && (
        <div className={`rounded-xl px-3 py-2 text-xs animate-fade-in ${
          result.ok && result.errors?.length === 0
            ? 'bg-emerald-500/10 border border-emerald-500/20'
            : result.ok
              ? 'bg-yellow-500/10 border border-yellow-500/20'
              : 'bg-red-500/10 border border-red-500/20'
        }`}>
          {result.ok ? (
            <>
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                {result.errors?.length === 0
                  ? <><CheckCircle2 size={13} className="text-emerald-400" /> <span className="text-emerald-400">Import successful</span></>
                  : <><AlertTriangle size={13} className="text-yellow-400" /> <span className="text-yellow-400">Partial import</span></>
                }
              </div>
              <p className="text-muted">{result.inserted} row{result.inserted !== 1 ? 's' : ''} imported</p>
              {result.errors?.map((e, i) => (
                <p key={i} className="text-red-400 mt-0.5">{e}</p>
              ))}
            </>
          ) : (
            <div className="flex items-center gap-1.5 text-red-400">
              <AlertTriangle size={13} /> {result.message}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

export default function CsvPage() {
  const handleExport = async (entity) => {
    try {
      const r = await api.get(`/csv/export/${entity}`, { responseType: 'blob' })
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${entity}_export.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (_) {}
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto animate-fade-in">
      <div className="mb-5">
        <h1 className="text-xl font-bold">CSV Manager</h1>
        <p className="text-muted text-sm">Import and export your data as CSV files</p>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-3 mb-5 text-sm">
        <Info size={16} className="text-indigo-400 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold text-indigo-300 mb-0.5">Import tips</p>
          <ul className="text-muted text-xs space-y-0.5 list-disc list-inside">
            <li>First row must be a header row matching the field names shown</li>
            <li>Required fields differ per entity — see the field list</li>
            <li>Dates must be in <code className="bg-surface-2 px-1 rounded">YYYY-MM-DD</code> or <code className="bg-surface-2 px-1 rounded">YYYY-MM-DDTHH:MM</code> format</li>
            <li>Errors are reported per-row; valid rows are still imported</li>
            <li>Export first to see the exact expected format</li>
          </ul>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {ENTITIES.map((e) => (
          <EntityCard key={e.id} entity={e} onExport={handleExport} onImport={() => {}} />
        ))}
      </div>

      {/* Backup instructions */}
      <Card className="mt-6 space-y-2">
        <h3 className="font-semibold text-sm">Database Backup</h3>
        <p className="text-xs text-muted">
          The SQLite database is stored at the path configured in <code className="bg-surface-2 px-1 rounded">DATABASE_PATH</code>.
          To back it up, simply copy the <code className="bg-surface-2 px-1 rounded">.db</code> file while the server is idle,
          or use <code className="bg-surface-2 px-1 rounded">sqlite3 tracker.db .dump &gt; backup.sql</code>.
          In production, schedule this with a cron job and store backups off-site.
        </p>
      </Card>
    </div>
  )
}
