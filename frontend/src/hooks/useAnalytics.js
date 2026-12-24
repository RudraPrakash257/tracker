import { useState, useEffect } from 'react'
import api from '../api/client'

export function useAnalytics() {
  const [weekly, setWeekly] = useState([])
  const [heatmap, setHeatmap] = useState([])
  const [summary, setSummary] = useState(null)
  const [goalsProgress, setGoalsProgress] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const [w, h, s, g] = await Promise.all([
          api.get('/analytics/weekly'),
          api.get('/analytics/heatmap'),
          api.get('/analytics/summary'),
          api.get('/analytics/goals-progress'),
        ])
        setWeekly(w.data)
        setHeatmap(h.data)
        setSummary(s.data)
        setGoalsProgress(g.data)
      } catch (_) {}
      setLoading(false)
    }
    load()
  }, [])

  return { weekly, heatmap, summary, goalsProgress, loading }
}
