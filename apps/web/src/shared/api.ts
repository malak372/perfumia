import { clearSession, readSession } from './auth'
import type {
  AdminDashboardResponse,
  AdminPerfumePayload,
  AdminPerfumesResponse,
  AuthSession,
  CreateOrderRequest,
  CreatedOrder,
  Perfume,
  RecommendationRequest,
  RecommendationResponse,
  TrackingOrder,
} from './types'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')
type RequestOptions = RequestInit & { token?: string; guestToken?: string }

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, guestToken, headers, body, ...rest } = options
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    body,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(guestToken ? { 'X-Guest-Token': guestToken } : {}),
      ...(headers || {}),
    },
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || data?.error || `Request failed (${response.status})`
    throw new Error(String(message))
  }
  return data as T
}

// The NestJS @OptionalAuth endpoints can work for authenticated users or guests.
// A logged-in user must send their bearer token or the backend will create a guest preference.
function userToken() {
  const session = readSession()
  return session?.user.role === 'USER' ? session.accessToken : undefined
}

export const listPerfumes = () => request<Perfume[]>('/user/perfumes')
export const getRecommendations = (payload: RecommendationRequest) =>
  request<RecommendationResponse>('/user/recommendations', {
    method: 'POST', token: userToken(), body: JSON.stringify(payload),
  })

export const createGuestOrder = (payload: CreateOrderRequest, guestToken?: string) =>
  request<CreatedOrder>('/user/orders', {
    method: 'POST', token: userToken(), guestToken, body: JSON.stringify(payload),
  })

export const uploadGiftVoice = (orderId: string, file: File, guestToken?: string) => {
  const form = new FormData()
  form.append('file', file)
  return request<{ orderId: string; type: string; voiceReady: boolean }>(
    `/user/orders/${encodeURIComponent(orderId)}/personalization/voice`,
    { method: 'POST', token: userToken(), guestToken, body: form },
  )
}

export const trackOrder = (token: string) =>
  request<TrackingOrder>(`/track/${encodeURIComponent(token)}`)

export const listUserOrders = () =>
  request<TrackingOrder[]>('/user/orders', { token: userToken() })

export interface PublicGift {
  recipientName: string | null
  type: 'NONE' | 'TEXT' | 'VOICE'
  messageText: string | null
  audioUrl: string | null
  brand: string
}
export const getPublicGift = (token: string) =>
  request<PublicGift>(`/gift/${encodeURIComponent(token)}`)

export const sendContactMessage = (payload: { name: string; email: string; subject: string; message: string }) =>
  request<unknown>('/contact', {
    method: 'POST', token: userToken(), body: JSON.stringify(payload),
  })

export const login = (email: string, password: string) =>
  request<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })

/**
 * Request revocation of the current Supabase session via NestJS.
 * Local credentials are always cleared (including on network failures).
 * Returns false when server-side session revocation could not be confirmed.
 */
export async function signOutAccount(): Promise<boolean> {
  const accessToken = readSession()?.accessToken
  if (!accessToken) {
    clearSession()
    return true
  }

  try {
    const result = await request<{ success: boolean }>('/auth/logout', {
      method: 'POST',
      token: accessToken,
    })
    return result?.success === true
  } catch {
    return false
  } finally {
    clearSession()
  }
}

// Customer authentication is handled by the existing NestJS/Supabase endpoints.
export interface RegistrationResponse {
  user: import('./types').AuthUser
  accessToken: string | null
  refreshToken: string | null
  expiresAt?: number
  emailConfirmationRequired: boolean
  message?: string
}
export const registerAccount = (payload: { name: string; email: string; password: string }) =>
  request<RegistrationResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) })
export const verifyEmail = (email: string, code: string) =>
  request<AuthSession>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ email, code }) })
export const resendVerification = (email: string) =>
  request<{ success: boolean; message: string }>('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email }) })
export const forgotPassword = (email: string) =>
  request<{ success: boolean; message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
export const resetPassword = (tokenHash: string, newPassword: string) =>
  request<{ success: boolean; message: string }>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ tokenHash, newPassword }) })

export const getAdminDashboard = (token: string) =>
  request<AdminDashboardResponse>('/admin/dashboard', { token })

export function listAdminPerfumes(token: string, search = '') {
  const params = new URLSearchParams({ status: 'all', page: '1', limit: '100' })
  if (search.trim()) params.set('search', search.trim())
  return request<AdminPerfumesResponse>(`/admin/perfumes?${params.toString()}`, { token })
}
export const createAdminPerfume = (token: string, payload: AdminPerfumePayload) =>
  request<{ success: boolean; perfume: Perfume }>('/admin/perfumes', {
    token, method: 'POST', body: JSON.stringify(payload),
  })
export const updateAdminPerfume = (token: string, id: string, payload: Partial<AdminPerfumePayload>) =>
  request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}`, {
    token, method: 'PATCH', body: JSON.stringify(payload),
  })
export const setAdminPerfumeActive = (token: string, id: string, active: boolean) =>
  request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/${active ? 'activate' : 'deactivate'}`, {
    token, method: 'PATCH',
  })
export function uploadAdminPerfumeImage(token: string, id: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/image`, {
    token, method: 'POST', body: form,
  })
}
export const removeAdminPerfumeImage = (token: string, id: string) =>
  request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/image`, {
    token, method: 'DELETE',
  })
export const apiConfig = { API_URL }
