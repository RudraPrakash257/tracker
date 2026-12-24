import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { Sun, Moon } from 'lucide-react'

const TITLES = {
  '/': 'Dashboard', '/tasks': 'Tasks', '/calendar': 'Calendar',
  '/goals': 'Goals', '/habits': 'Habits', '/analytics': 'Analytics',
  '/calculator': 'Calculator', '/csv': 'CSV Manager',
}

export function TopBar() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const { theme, toggle } = useTheme()

  return (
    <header className="md:hidden sticky top-0 z-30 border-b border-default bg-surface px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 gradient-accent rounded-lg flex items-center justify-center text-white font-bold text-xs">T</div>
        <h1 className="font-semibold text-sm">{TITLES[pathname] ?? 'Tracker'}</h1>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={toggle} className="btn-ghost p-1.5 rounded-lg">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <div className="w-7 h-7 gradient-accent rounded-full flex items-center justify-center text-white text-xs font-bold">
          {user?.username?.[0]?.toUpperCase()}
        </div>
      </div>
    </header>
  )
}
