import { NavLink } from 'react-router-dom'
import { LayoutDashboard, CheckSquare, Calendar, Target, BarChart2, Activity } from 'lucide-react'

const NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Home' },
  { to: '/tasks',     icon: CheckSquare,     label: 'Tasks' },
  { to: '/calendar',  icon: Calendar,        label: 'Calendar' },
  { to: '/goals',     icon: Target,          label: 'Goals' },
  { to: '/habits',    icon: Activity,        label: 'Habits' },
]

export function BottomNav() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-default bg-surface flex items-center">
      {NAV.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
              isActive ? 'text-indigo-400' : 'text-muted'
            }`
          }
        >
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
