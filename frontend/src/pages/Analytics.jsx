import { useAnalytics } from '../hooks/useAnalytics'
import { localDate } from '../utils'
import { Card } from '../components/ui/Card'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, RadialBarChart, RadialBar, Cell, Legend,
} from 'recharts'
import { TrendingUp, CheckCircle2, Target, Activity } from 'lucide-react'

// GitHub-style heatmap component
function Heatmap({ data }) {
  const map = {}
  data.forEach((d) => { map[d.date] = d.count })

  const today = new Date()
  // Build 52 weeks × 7 days grid
  const weeks = []
  const start = new Date(today)
  start.setDate(today.getDate() - 363)
  start.setDate(start.getDate() - start.getDay()) // align to Sunday

  for (let w = 0; w < 53; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start)
      date.setDate(start.getDate() + w * 7 + d)
      const key = localDate(date)
      week.push({ date: key, count: map[key] ?? 0 })
    }
    weeks.push(week)
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1)
  const getColor = (count) => {
    if (count === 0) return 'rgba(255,255,255,0.05)'
    const intensity = Math.min(1, count / maxCount)
    const alpha = 0.2 + intensity * 0.8
    return `rgba(99,102,241,${alpha})`
  }

  const months = []
  let lastMonth = null
  weeks.forEach((week, wi) => {
    const month = new Date(week[0].date).toLocaleString('default', { month: 'short' })
    if (month !== lastMonth) { months.push({ label: month, col: wi }); lastMonth = month }
  })

  return (
    <div className="overflow-x-auto">
      <div className="relative" style={{ minWidth: 600 }}>
        {/* Month labels */}
        <div className="flex mb-1" style={{ paddingLeft: 28 }}>
          {months.map(({ label, col }, i) => (
            <div key={i} className="text-xs text-muted absolute" style={{ left: col * 14 + 28 }}>{label}</div>
          ))}
        </div>
        <div className="flex gap-0.5 mt-4">
          {/* Day labels */}
          <div className="flex flex-col gap-0.5 mr-1">
            {['S','M','T','W','T','F','S'].map((d, i) => (
              <div key={i} className="text-xs text-muted w-4 h-3 flex items-center">{i % 2 ? d : ''}</div>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-0.5">
              {week.map((day) => (
                <div key={day.date} title={`${day.date}: ${day.count} task${day.count !== 1 ? 's' : ''}`}
                  className="w-3 h-3 rounded-sm cursor-default transition-opacity hover:opacity-80"
                  style={{ background: getColor(day.count) }} />
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1 mt-2 justify-end text-xs text-muted">
          <span>Less</span>
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <div key={v} className="w-3 h-3 rounded-sm" style={{ background: getColor(v * maxCount) }} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="card px-3 py-2 text-xs space-y-0.5">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {p.value}</p>
      ))}
    </div>
  )
}

function StatCard({ icon: Icon, label, value, sub, iconClass }) {
  return (
    <Card className="flex items-center gap-4">
      <div className={`p-2.5 rounded-xl ${iconClass}`}><Icon size={20} /></div>
      <div>
        <p className="text-muted text-xs mb-0.5">{label}</p>
        <p className="text-xl font-bold">{value}</p>
        {sub && <p className="text-muted text-xs">{sub}</p>}
      </div>
    </Card>
  )
}

export default function Analytics() {
  const { weekly, heatmap, summary, goalsProgress, loading } = useAnalytics()

  const totalCompleted = weekly.reduce((s, d) => s + d.completed, 0)
  const totalTasks = weekly.reduce((s, d) => s + d.total, 0)
  const weekRate = totalTasks ? Math.round((totalCompleted / totalTasks) * 100) : 0

  const radialData = goalsProgress.map((g) => ({ name: g.title, value: g.pct, fill: '#6366f1' }))

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold">Analytics</h1>
        <p className="text-muted text-sm">Your productivity at a glance</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={CheckCircle2} label="7-day Completion" value={`${weekRate}%`}
          sub={`${totalCompleted}/${totalTasks} tasks`} iconClass="bg-emerald-500/10 text-emerald-400" />
        <StatCard icon={TrendingUp} label="30-day Rate" value={`${summary?.last_30_days?.rate ?? 0}%`}
          sub={`${summary?.last_30_days?.completed ?? 0} completed`} iconClass="bg-indigo-500/10 text-indigo-400" />
        <StatCard icon={Target} label="Active Goals" value={summary?.active_goals ?? 0}
          sub="in progress" iconClass="bg-violet-500/10 text-violet-400" />
        <StatCard icon={Activity} label="Habit Streak" value={summary?.total_habit_streak ?? 0}
          sub="across all habits" iconClass="bg-orange-500/10 text-orange-400" />
      </div>

      {/* Weekly bar chart */}
      <Card>
        <h2 className="font-semibold text-sm mb-4">Weekly Task Overview</h2>
        {loading ? (
          <div className="h-48 animate-pulse bg-surface-2 rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekly} barGap={2}>
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={24} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey="total" name="Total" fill="rgba(99,102,241,0.2)" radius={[4,4,0,0]} />
              <Bar dataKey="completed" name="Completed" fill="#6366f1" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Goals progress radial */}
      {goalsProgress.length > 0 && (
        <Card>
          <h2 className="font-semibold text-sm mb-4">Goals Progress</h2>
          <div className="space-y-3">
            {goalsProgress.map((g, i) => (
              <div key={i}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium truncate flex-1">{g.title}</span>
                  <span className="text-indigo-400 font-semibold ml-2">{g.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-indigo-500 transition-all duration-700"
                    style={{ width: `${g.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Activity heatmap */}
      <Card>
        <h2 className="font-semibold text-sm mb-4">Activity Heatmap — Last 365 Days</h2>
        {loading ? (
          <div className="h-28 animate-pulse bg-surface-2 rounded-xl" />
        ) : (
          <Heatmap data={heatmap} />
        )}
      </Card>

      {/* Completed vs planned line chart */}
      <Card>
        <h2 className="font-semibold text-sm mb-4">Planned vs Completed (7 days)</h2>
        {loading ? (
          <div className="h-48 animate-pulse bg-surface-2 rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={weekly}>
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={24} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="total" name="Planned" stroke="rgba(99,102,241,0.4)"
                strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="completed" name="Completed" stroke="#6366f1"
                strokeWidth={2} dot={{ r: 4, fill: '#6366f1' }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  )
}
