import type { AuthSession } from './types'

const KEY = 'perfumia.auth.session'

export function readSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    return parsed?.accessToken && parsed?.user ? parsed : null
  } catch {
    return null
  }
}

export function saveSession(session: AuthSession) {
  localStorage.setItem(KEY, JSON.stringify(session))
  window.dispatchEvent(new Event('perfumia-auth-changed'))
}

export function clearSession() {
  localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('perfumia-auth-changed'))
}

export function isAdminSession() {
  return readSession()?.user?.role === 'ADMIN'
}
