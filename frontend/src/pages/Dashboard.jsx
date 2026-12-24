import { useAuth } from '../context/AuthContext'
import { useAnalytics } from '../hooks/useAnalytics'
import { useTasks } from '../hooks/useTasks'
import { localDate } from '../utils'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { CheckCircle2, Target, Calendar, Flame, TrendingUp, Clock } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

function StatCard({ icon: Icon, label, value, sub, color = 'indigo' }) {
  const colors = {
    indigo: 'bg-indigo-500/10 text-indigo-400',
    emerald: 'bg-emerald-500/10 text-emerald-400',
    orange: 'bg-orange-500/10 text-orange-400',
    violet: 'bg-violet-500/10 text-violet-400',
  }
  return (
    <Card className="flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${colors[color]}`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-muted text-xs mb-0.5">{label}</p>
        <p className="text-2xl font-bold leading-none">{value}</p>
        {sub && <p className="text-muted text-xs mt-1">{sub}</p>}
      </div>
    </Card>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="card px-3 py-2 text-xs">
      <p className="font-semibold mb-1">{label}</p>
      <p className="text-emerald-400">Completed: {payload[0]?.value ?? 0}</p>
      <p className="text-indigo-400">Total: {payload[1]?.value ?? 0}</p>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const { summary, weekly, loading } = useAnalytics()
  const { tasks } = useTasks()

  const todayTasks = tasks.filter((t) => {
    const today = localDate()
    return t.due_date === today || (!t.due_date && t.created_at?.startsWith(today))
  }).slice(0, 5)

  const completionRate = summary?.last_30_days?.rate ?? 0
  const todayDone = summary?.today?.completed ?? 0
  const todayTotal = summary?.today?.total ?? 0

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
          <span className="text-indigo-400">{user?.username}</span> 👋
        </h1>
        <p className="text-muted text-sm mt-1">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={CheckCircle2}
          label="Today's Tasks"
          value={`${todayDone}/${todayTotal}`}
          sub="completed"
          color="emerald"
        />
        <StatCard
          icon={TrendingUp}
          label="30-day Rate"
          value={`${completionRate}%`}
          sub="completion rate"
          color="indigo"
        />
        <StatCard
          icon={Target}
          label="Active Goals"
          value={summary?.active_goals ?? 0}
          sub="in progress"
          color="violet"
        />
        <StatCard
          icon={Flame}
          label="Habit Streaks"
          value={summary?.total_habit_streak ?? 0}
          sub="across all habits"
          color="orange"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Weekly chart */}
        <Card>
          <h2 className="font-semibold text-sm mb-4">Weekly Overview</h2>
          {loading ? (
            <div className="h-44 flex items-center justify-center text-muted text-sm">Loading…</div>
          ) : (
            <ResponsiveContainer width="100%" height={176}>
              <BarChart data={weekly} barGap={2}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="completed" fill="#6366f1" radius={[4,4,0,0]} />
                <Bar dataKey="total" fill="rgba(99,102,241,0.2)" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        {/* Today's tasks */}
        <Card>
          <h2 className="font-semibold text-sm mb-4">Today's Tasks</h2>
          {todayTasks.length === 0 ? (
            <p className="text-muted text-sm py-8 text-center">No tasks due today 🎉</p>
          ) : (
            <ul className="space-y-2">
              {todayTasks.map((t) => (
                <li key={t.id} className="flex items-start gap-3 py-1.5 border-b border-default last:border-0">
                  <span className={`w-4 h-4 mt-0.5 rounded-full border-2 shrink-0 ${
                    t.status === 'completed' ? 'bg-emerald-500 border-emerald-500' : 'border-white/20'
                  }`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${t.status === 'completed' ? 'line-through text-muted' : ''}`}>
                      {t.title}
                    </p>
                  </div>
                  <Badge type="priority" value={t.priority} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Upcoming events */}
      {summary?.upcoming_events?.length > 0 && (
        <Card>
          <h2 className="font-semibold text-sm mb-4 flex items-center gap-2">
            <Calendar size={15} className="text-indigo-400" /> Upcoming Events
          </h2>
          <div className="space-y-2">
            {summary.upcoming_events.map((ev, i) => (
              <div key={i} className="flex items-center gap-3 py-1.5">
                <div className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
                <p className="text-sm font-medium flex-1">{ev.title}</p>
                <p className="text-xs text-muted">{new Date(ev.start_time).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
