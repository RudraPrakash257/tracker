import { useState, useCallback } from 'react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Calculator as CalcIcon, Clock, Percent } from 'lucide-react'

// ─── Standard Calculator ───────────────────────────────────────────────────
function StandardCalc() {
  const [display, setDisplay] = useState('0')
  const [prev, setPrev] = useState(null)
  const [op, setOp] = useState(null)
  const [reset, setReset] = useState(false)

  const press = useCallback((val) => {
    if (val === 'C') { setDisplay('0'); setPrev(null); setOp(null); setReset(false); return }
    if (val === '±') { setDisplay((d) => String(-parseFloat(d))); return }
    if (val === '%') { setDisplay((d) => String(parseFloat(d) / 100)); return }

    if (['+', '−', '×', '÷'].includes(val)) {
      setPrev(parseFloat(display))
      setOp(val)
      setReset(true)
      return
    }

    if (val === '=') {
      if (prev === null || !op) return
      const cur = parseFloat(display)
      let result
      if (op === '+') result = prev + cur
      if (op === '−') result = prev - cur
      if (op === '×') result = prev * cur
      if (op === '÷') result = prev / cur
      setDisplay(Number.isFinite(result) ? String(parseFloat(result.toFixed(10))) : 'Error')
      setPrev(null); setOp(null); setReset(true)
      return
    }

    if (val === '.') {
      if (reset) { setDisplay('0.'); setReset(false); return }
      if (!display.includes('.')) setDisplay((d) => d + '.')
      return
    }

    if (reset) { setDisplay(val); setReset(false); return }
    setDisplay((d) => (d === '0' ? val : d.length > 12 ? d : d + val))
  }, [display, op, prev, reset])

  const BTN = [
    ['C', '±', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['0', '.', '='],
  ]

  const isOp = (v) => ['÷', '×', '−', '+', '='].includes(v)

  return (
    <div className="space-y-3">
      {/* Display */}
      <div className="bg-surface-2 rounded-2xl px-5 py-4 text-right">
        {op && <p className="text-muted text-xs">{prev} {op}</p>}
        <p className="text-4xl font-light tracking-tight truncate">{display}</p>
      </div>
      {/* Keys */}
      <div className="grid grid-cols-4 gap-2">
        {BTN.flat().map((k, i) => (
          <button key={i} onClick={() => press(k)}
            className={`h-14 rounded-2xl text-lg font-medium transition-all active:scale-95 ${
              k === '0' && BTN.findIndex(r => r.includes('0')) === BTN.length - 1 ? 'col-span-2' : ''
            } ${
              isOp(k)
                ? 'bg-indigo-500 text-white hover:bg-indigo-400'
                : ['C', '±', '%'].includes(k)
                  ? 'bg-surface-2 text-indigo-400 hover:bg-surface-500'
                  : 'bg-surface-2 text-[var(--text)] hover:bg-surface-500'
            }`}>
            {k}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Duration Calculator ───────────────────────────────────────────────────
function DurationCalc() {
  const [a, setA] = useState({ h: '', m: '', s: '' })
  const [b, setB] = useState({ h: '', m: '', s: '' })
  const [result, setResult] = useState(null)
  const [mode, setMode] = useState('add')

  const toSec = (t) => (parseInt(t.h) || 0) * 3600 + (parseInt(t.m) || 0) * 60 + (parseInt(t.s) || 0)
  const fromSec = (s) => {
    const abs = Math.abs(s)
    return {
      sign: s < 0 ? '-' : '',
      h: Math.floor(abs / 3600),
      m: Math.floor((abs % 3600) / 60),
      s: abs % 60,
    }
  }
  const fmt = (r) => `${r.sign}${r.h}h ${String(r.m).padStart(2,'0')}m ${String(r.s).padStart(2,'0')}s`

  const calc = () => {
    const sa = toSec(a), sb = toSec(b)
    const r = mode === 'add' ? sa + sb : sa - sb
    setResult(fmt(fromSec(r)))
  }

  // A function call, not a component: a component defined here would lose focus on every key press.
  const timeInput = ({ val, onChange, label }) => (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-1">
        {['h', 'm', 's'].map((u) => (
          <div key={u} className="flex-1">
            <input type="number" min="0" placeholder="0" className="input text-center px-1"
              value={val[u]} onChange={(e) => onChange({ ...val, [u]: e.target.value })} />
            <p className="text-center text-xs text-muted mt-0.5">{u}</p>
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {timeInput({ val: a, onChange: setA, label: 'Duration A' })}
      <div className="flex gap-2">
        {['add', 'subtract'].map((m) => (
          <button key={m} onClick={() => setMode(m)}
            className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all capitalize ${
              mode === m ? 'bg-indigo-500 text-white' : 'bg-surface-2 text-muted'}`}>
            {m}
          </button>
        ))}
      </div>
      {timeInput({ val: b, onChange: setB, label: 'Duration B' })}
      <Button className="w-full justify-center" onClick={calc}>Calculate</Button>
      {result && (
        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-3 text-center animate-fade-in">
          <p className="text-xs text-muted mb-1">Result</p>
          <p className="text-xl font-bold text-indigo-400">{result}</p>
        </div>
      )}
    </div>
  )
}

// ─── Percentage / Goal Calculator ─────────────────────────────────────────
function PercentCalc() {
  const [mode, setMode] = useState('pct')
  const [vals, setVals] = useState({ a: '', b: '', c: '' })
  const [result, setResult] = useState(null)
  const set = (k) => (e) => setVals((v) => ({ ...v, [k]: e.target.value }))

  const MODES = [
    { id: 'pct', label: '% of', desc: 'X% of Y' },
    { id: 'diff', label: '% diff', desc: '% change from A to B' },
    { id: 'goal', label: 'Goal %', desc: 'Progress toward target' },
  ]

  const calc = () => {
    const a = parseFloat(vals.a), b = parseFloat(vals.b), c = parseFloat(vals.c)
    if (mode === 'pct') setResult(`${a}% of ${b} = ${((a / 100) * b).toFixed(4)}`)
    if (mode === 'diff') setResult(`Change: ${(((b - a) / a) * 100).toFixed(2)}%`)
    if (mode === 'goal') setResult(`Progress: ${Math.min(100, (a / b * 100)).toFixed(1)}% — ${b - a} remaining`)
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-surface-2 rounded-xl p-1">
        {MODES.map((m) => (
          <button key={m.id} onClick={() => { setMode(m.id); setResult(null) }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
              mode === m.id ? 'bg-indigo-500 text-white' : 'text-muted'}`}>
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'pct' && (
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Percentage (%)</label><input type="number" className="input" value={vals.a} onChange={set('a')} placeholder="25" /></div>
          <div><label className="label">Of value</label><input type="number" className="input" value={vals.b} onChange={set('b')} placeholder="200" /></div>
        </div>
      )}
      {mode === 'diff' && (
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">From</label><input type="number" className="input" value={vals.a} onChange={set('a')} placeholder="80" /></div>
          <div><label className="label">To</label><input type="number" className="input" value={vals.b} onChange={set('b')} placeholder="100" /></div>
        </div>
      )}
      {mode === 'goal' && (
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Current</label><input type="number" className="input" value={vals.a} onChange={set('a')} placeholder="35" /></div>
          <div><label className="label">Target</label><input type="number" className="input" value={vals.b} onChange={set('b')} placeholder="100" /></div>
        </div>
      )}

      <Button className="w-full justify-center" onClick={calc}>Calculate</Button>
      {result && (
        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-3 animate-fade-in">
          <p className="text-xs text-muted mb-1">Result</p>
          <p className="font-semibold text-indigo-300">{result}</p>
        </div>
      )}
    </div>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'standard', label: 'Standard', icon: CalcIcon },
  { id: 'duration', label: 'Duration', icon: Clock },
  { id: 'percent',  label: 'Percent',  icon: Percent },
]

export default function Calculator() {
  const [tab, setTab] = useState('standard')

  return (
    <div className="p-4 md:p-6 max-w-sm mx-auto animate-fade-in">
      <div className="mb-5">
        <h1 className="text-xl font-bold">Calculator</h1>
        <p className="text-muted text-sm">Standard, time-duration, and goal calculators</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 bg-surface-2 rounded-xl p-1 mb-5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
              tab === id ? 'bg-indigo-500 text-white' : 'text-muted hover:text-[var(--text)]'}`}>
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      <Card>
        {tab === 'standard' && <StandardCalc />}
        {tab === 'duration' && <DurationCalc />}
        {tab === 'percent'  && <PercentCalc />}
      </Card>
    </div>
  )
}
