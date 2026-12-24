import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, CheckSquare, Calendar, Target, BarChart2, Calculator, FileUp, LogOut, Moon, Sun, Activity } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'

const NAV = [
  { to: '/',           icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/tasks',      icon: CheckSquare,     label: 'Tasks' },
  { to: '/calendar',   icon: Calendar,        label: 'Calendar' },
  { to: '/goals',      icon: Target,          label: 'Goals' },
  { to: '/habits',     icon: Activity,        label: 'Habits' },
  { to: '/analytics',  icon: BarChart2,       label: 'Analytics' },
  { to: '/calculator', icon: Calculator,      label: 'Calculator' },
  { to: '/csv',        icon: FileUp,          label: 'CSV' },
]

export function Sidebar() {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <aside className="hidden md:flex flex-col w-60 shrink-0 min-h-screen border-r border-default bg-surface px-3 py-5">
      {/* Logo */}
      <div className="px-3 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 gradient-accent rounded-xl flex items-center justify-center text-white font-bold text-sm">T</div>
          <span className="font-semibold text-base tracking-tight">Tracker</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-0.5">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Bottom */}
      <div className="mt-4 pt-4 border-t border-default space-y-1">
        <button onClick={toggle} className="nav-link w-full">
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          {theme === 'dark' ? 'Light mode' : 'Dark mode'}
        </button>
        <button onClick={handleLogout} className="nav-link w-full text-red-400 hover:text-red-300">
          <LogOut size={17} />
          Sign out
        </button>
        <div className="px-3 py-2 mt-2">
          <p className="text-xs font-semibold truncate">{user?.username}</p>
          <p className="text-xs text-muted truncate">{user?.email}</p>
        </div>
      </div>
    </aside>
  )
}
