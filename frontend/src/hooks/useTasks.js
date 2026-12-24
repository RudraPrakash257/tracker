import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'

export function useTasks() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetch = useCallback(async (filters = {}) => {
    setLoading(true)
    try {
      const r = await api.get('/tasks', { params: filters })
      setTasks(r.data)
      setError(null)
    } catch (e) {
      setError(e.response?.data?.error ?? 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetch() }, [fetch])

  const create = async (data) => {
    const r = await api.post('/tasks', data)
    setTasks((t) => [r.data, ...t])
    return r.data
  }

  const update = async (id, data) => {
    const r = await api.put(`/tasks/${id}`, data)
    setTasks((t) => t.map((task) => (task.id === id ? r.data : task)))
    return r.data
  }

  const remove = async (id) => {
    await api.delete(`/tasks/${id}`)
    setTasks((t) => t.filter((task) => task.id !== id))
  }

  const toggle = async (task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed'
    return update(task.id, { status: newStatus })
  }

  return { tasks, loading, error, fetch, create, update, remove, toggle }
}
