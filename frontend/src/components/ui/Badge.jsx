const PRIORITY_STYLES = {
  urgent: 'bg-red-500/15 text-red-400',
  high:   'bg-orange-500/15 text-orange-400',
  medium: 'bg-yellow-500/15 text-yellow-400',
  low:    'bg-emerald-500/15 text-emerald-400',
}

const STATUS_STYLES = {
  completed:   'bg-emerald-500/15 text-emerald-400',
  in_progress: 'bg-indigo-500/15 text-indigo-400',
  pending:     'bg-surface-600 text-[var(--text-muted)]',
}

export function Badge({ type = 'priority', value, className = '' }) {
  const style = type === 'priority' ? PRIORITY_STYLES[value] : STATUS_STYLES[value]
  return (
    <span className={`badge ${style ?? ''} ${className}`}>
      {value?.replace('_', ' ')}
    </span>
  )
}
