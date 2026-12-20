import { demoApiFetch, demoExportCsv } from './demoStore'

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

// Automatically detect whether we are running standalone on a static host (e.g. Vercel without VITE_API_URL)
const IS_LOCALHOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

let useDemoMode = !BASE_URL && !IS_LOCALHOST

export function isDemoMode() {
  return useDemoMode
}

export function assetUrl(path) {
  if (!path) return ''
  if (/^(https?:|data:|blob:)/i.test(path)) return path
  return `${BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

export function getStoredToken() {
  try {
    const raw = localStorage.getItem('gpl_auth')
    if (!raw) return null
    return JSON.parse(raw)?.access_token || null
  } catch {
    return null
  }
}

export async function apiFetch(path, options = {}) {
  if (useDemoMode) {
    return demoApiFetch(path, options)
  }

  const token = getStoredToken()
  const isFormData = options.body instanceof FormData
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    })

    const contentType = res.headers.get('content-type') || ''

    // If static hosting returned HTML (e.g. SPA fallback) instead of API JSON, switch cleanly to built-in demo store
    if (!BASE_URL && contentType.includes('text/html')) {
      useDemoMode = true
      return demoApiFetch(path, options)
    }

    if (!res.ok) {
      let message = `Request failed (${res.status})`
      try {
        const data = await res.json()
        if (data?.detail) {
          message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
        }
      } catch {
        // ignore json parse failure
      }
      const err = new Error(message)
      err.status = res.status
      throw err
    }

    if (res.status === 204) return null
    return res.json()
  } catch (err) {
    // Only fall back on genuine network/connectivity failures when no explicit remote API URL was configured
    if (!BASE_URL && !err.status) {
      useDemoMode = true
      return demoApiFetch(path, options)
    }
    throw err
  }
}

export async function downloadFile(path, filename) {
  if (useDemoMode) {
    const blob = demoExportCsv(path)
    const csvName = filename.replace(/\.pdf$/i, '.csv')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = csvName
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return
  }

  const token = getStoredToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
