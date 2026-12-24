import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { Sidebar } from './components/layout/Sidebar'
import { BottomNav } from './components/layout/BottomNav'
import { TopBar } from './components/layout/TopBar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import CalendarPage from './pages/CalendarPage'
import Goals from './pages/Goals'
import Habits from './pages/Habits'
import Analytics from './pages/Analytics'
import Calculator from './pages/Calculator'
import CsvPage from './pages/CsvPage'

function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    )
  }
  return user ? children : <Navigate to="/login" replace />
}

function AppShell({ children }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
      </div>
      <BottomNav />
    </div>
  )
}

export default function App() {
  const { user } = useAuth()

  return (
    <ThemeProvider>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <AppShell>
                <Routes>
                  <Route path="/"           element={<Dashboard />} />
                  <Route path="/tasks"      element={<Tasks />} />
                  <Route path="/calendar"   element={<CalendarPage />} />
                  <Route path="/goals"      element={<Goals />} />
                  <Route path="/habits"     element={<Habits />} />
                  <Route path="/analytics"  element={<Analytics />} />
                  <Route path="/calculator" element={<Calculator />} />
                  <Route path="/csv"        element={<CsvPage />} />
                  <Route path="*"           element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            </RequireAuth>
          }
        />
      </Routes>
    </ThemeProvider>
  )
}
