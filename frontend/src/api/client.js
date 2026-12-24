import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

// Global 401 → redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
      window.location.href = '/login'
    }
    // The sign-in and CSV pages show their own messages; everywhere else a failed save must not look saved.
    else if (err.config?.method !== 'get' && !/^\/(auth|csv)/.test(err.config?.url ?? '')) {
      window.alert(err.response?.data?.error ?? 'Could not save. Check your connection and try again.')
    }
    return Promise.reject(err)
  }
)

export default api
