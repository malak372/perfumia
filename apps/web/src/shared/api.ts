import { clearSession, readSession, saveSession } from './auth'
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

// The frontend is deployed on Firebase, while NestJS runs on Railway.
// Vite may inject a local-only VITE_API_URL from CI or an old .env file:
// never use localhost as the API from a public HTTPS website.
const PRODUCTION_API_URL = 'https://perfumia-production.up.railway.app'
const LOCAL_API_URL = 'http://localhost:3000'
const configuredOrigins = String(import.meta.env.VITE_API_URL || '')
  .split(',')
  .map((value: string) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean)
const localSite = typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
const isLocalOrigin = (url: string) => /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(url)
const remoteOrigin = configuredOrigins.find((url: string) => /^https:\/\//i.test(url) && !isLocalOrigin(url))
const localOrigin = configuredOrigins.find(isLocalOrigin)
// Local development keeps using the local backend, and production uses HTTPS.
const API_URL = localSite ? (localOrigin || remoteOrigin || LOCAL_API_URL)
  : (remoteOrigin || PRODUCTION_API_URL)
type RequestOptions = RequestInit & { token?: string; guestToken?: string }
type RefreshedTokens = { accessToken: string; refreshToken: string; expiresAt?: number }
let activeRefresh: Promise<string> | null = null

/** One refresh for all simultaneous requests; never log out on a network error. */
async function renewAccessToken(): Promise<string> {
  if (activeRefresh) return activeRefresh
  activeRefresh = (async () => {
    const initial = readSession()
    if (!initial?.refreshToken) {
      if (initial?.accessToken) clearSession()
      throw new Error('Your session has expired. Please sign in again.')
    }
    let response: Response
    try {
      response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: initial.refreshToken }),
      })
    } catch {
      throw new Error('Could not contact PERFUMIA to renew your session. Please check your connection and retry.')
    }
    if (!response.ok) {
      if (response.status === 400 || response.status === 401) {
        // Do not erase a newer login/refresh performed in another tab.
        if (readSession()?.refreshToken === initial.refreshToken) clearSession()
        throw new Error('Your session has expired. Please sign in again.')
      }
      throw new Error('Unable to renew your session right now. Please try again shortly.')
    }
    const refreshed = await response.json() as RefreshedTokens
    if (!refreshed?.accessToken || !refreshed.refreshToken) throw new Error('The session renewal response was incomplete.')
    const current = readSession()
    if (current?.refreshToken === initial.refreshToken) {
      saveSession({ ...current, accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken, expiresAt: refreshed.expiresAt })
      return refreshed.accessToken
    }
    // Another session has replaced this one while the refresh request was running.
    if (current?.accessToken) return current.accessToken
    throw new Error('The session changed. Please sign in again.')
  })()
  try { return await activeRefresh } finally { activeRefresh = null }
}

/** Refresh only when the server-issued expiry is approaching (epoch seconds). */
export async function ensureFreshSession(): Promise<void> {
  const session = readSession()
  if (!session?.accessToken || !session.expiresAt) return
  if (session.expiresAt * 1000 <= Date.now() + 60_000) await renewAccessToken()
}

/**
 * Shared authenticated transport for both current and legacy pages.
 * It refreshes a saved session before expiration and retries one 401 once.
 * A temporary network outage does not remove the saved login.
 */
export async function fetchWithSession(path: string, options: RequestOptions = {}): Promise<Response> {
  const { token, guestToken, headers, body, ...rest } = options
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  // The caller may have captured its token before an async refresh happened.
  const sessionBefore = readSession()
  const belongsToSession = !!token && token === sessionBefore?.accessToken
  let bearer = token
  if (belongsToSession) {
    await ensureFreshSession()
    const latest = readSession()
    bearer = latest?.user.id === sessionBefore?.user.id ? latest?.accessToken : undefined
    if (!bearer) throw new Error('Please sign in to continue.')
  }
  const send = (accessToken?: string) => fetch(`${API_URL}${path}`, {
    ...rest, body,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(guestToken ? { 'X-Guest-Token': guestToken } : {}),
      ...(headers || {}),
    },
  })
  let response: Response
  try {
    response = await send(bearer)
  } catch (cause) {
    // Fetch's generic "Failed to fetch" covers offline, DNS, and CORS errors.
    if (cause instanceof TypeError) {
      throw new Error('Could not reach the PERFUMIA server. Check your internet connection and the API/CORS configuration.')
    }
    throw cause
  }
  if (response.status === 401 && belongsToSession && readSession()?.user.id === sessionBefore?.user.id) {
    // The token may have been rotated by another request while this one ran.
    const latest = readSession()
    const replacement = latest?.accessToken && latest.accessToken !== bearer
      ? latest.accessToken : await renewAccessToken()
    response = await send(replacement)
  }
  return response
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetchWithSession(path, options)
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
  }).then(order => { window.dispatchEvent(new Event('perfumia-orders-updated')); return order })

export const createHostedCheckout = (orderId: string, guestToken?: string) =>
  request<{ url: string; paymentId: string; status: string }>(
    `/user/payments/orders/${encodeURIComponent(orderId)}/checkout`,
    { method: 'POST', token: userToken(), guestToken },
  )

export const suggestPersonalizedMessage = (payload: {
  recipientName: string; occasion?: string; personality?: string;
  personalStyle?: string; language: 'en' | 'ar';
  recipientAge?: number; personalDetails?: string;
  fragranceFamilies?: string[]; fragranceNotes?: string[];
  selectedPerfumeName?: string;
}) => request<{ message: string; source: 'AI' | 'TEMPLATE'; provider: string | null; model: string | null }>(
  '/user/personalization/suggest-message',
  { method: 'POST', token: userToken(), body: JSON.stringify(payload) },
)

export const createPaymentIntent = (orderId: string, guestToken?: string) =>
  request<{ clientSecret: string; paymentId: string; amount: number; currency: string }>(
    `/user/payments/orders/${encodeURIComponent(orderId)}/intent`,
    { method: 'POST', token: userToken(), guestToken },
  )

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

export const cancelUserOrder = (id: string) =>
  request<unknown>(`/user/orders/${encodeURIComponent(id)}/cancel`, { method: 'PATCH', token: userToken() })

export const listUserOrders = () =>
  request<unknown>('/user/orders', { token: userToken() }).then(result => unwrapItems<TrackingOrder>(result, 'orders'))

// Existing authenticated customer endpoints; the session token is never exposed to the UI.
export interface SupportTicket {
  id: string
  ticketNumber?: string
  subject: string
  category?: string
  status: string
  message: string
  orderId?: string | null
  createdAt: string
  updatedAt?: string
  adminReply?: string | null
  reply?: string | null
}
export interface CustomerInvoice {
  id: string
  invoiceNumber?: string
  orderId?: string | null
  orderNumber?: string | null
  status?: string
  amount?: number | string | null
  total?: number | string | null
  subtotal?: number | string | null
  currency?: string | null
  createdAt?: string
  issuedAt?: string | null
  paidAt?: string | null
  order?: { id?: string; orderNumber?: string; unitPrice?: number | string; status?: string } | null
}

/** Handle either an array or a paginated NestJS response without synthesizing records. */
export function unwrapItems<T>(value: unknown, key: string): T[] {
  if (Array.isArray(value)) return value as T[]
  if (!value || typeof value !== 'object') return []
  const record = value as Record<string, unknown>
  for (const candidate of [record[key], record.items, record.data, record.results]) {
    if (Array.isArray(candidate)) return candidate as T[]
    if (candidate && typeof candidate === 'object') {
      const nested = candidate as Record<string, unknown>
      if (Array.isArray(nested[key])) return nested[key] as T[]
      if (Array.isArray(nested.items)) return nested.items as T[]
    }
  }
  return []
}

export const listSupportTickets = () =>
  request<unknown>('/user/support', { token: userToken() }).then(result => unwrapItems<SupportTicket>(result, 'tickets'))
export function unwrapItem<T>(value: unknown, key: string): T {
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (record[key] && typeof record[key] === 'object') return record[key] as T
    if (record.data && typeof record.data === 'object') {
      const data = record.data as Record<string, unknown>
      if (data[key] && typeof data[key] === 'object') return data[key] as T
      return record.data as T
    }
  }
  return value as T
}
export const getSupportTicket = (id: string) =>
  request<unknown>(`/user/support/${encodeURIComponent(id)}`, { token: userToken() }).then(value => unwrapItem<SupportTicket>(value, 'ticket'))
export const createSupportTicket = (payload: { subject: string; category: string; message: string; orderId?: string }) =>
  request<unknown>('/user/support', { method: 'POST', token: userToken(), body: JSON.stringify(payload) }).then(value => unwrapItem<SupportTicket>(value, 'ticket'))
export const listUserInvoices = () =>
  request<unknown>('/user/invoices', { token: userToken() }).then(result => unwrapItems<CustomerInvoice>(result, 'invoices'))
export const getUserInvoice = (id: string) =>
  request<unknown>(`/user/invoices/${encodeURIComponent(id)}`, { token: userToken() }).then(value => unwrapItem<CustomerInvoice>(value, 'invoice'))

// Signed-in customer profile and notification endpoints (NestJS user modules).
export interface CustomerPreferences {
  emailNotifications?: boolean
  pushNotifications?: boolean
  orderUpdates?: boolean
  paymentUpdates?: boolean
  supportUpdates?: boolean
  marketingNotifications?: boolean
  language?: 'en' | 'ar'
}
export interface CustomerProfile {
  id: string
  name?: string | null
  email: string
  role?: string
  createdAt?: string
  settings?: CustomerPreferences | null
}
export interface CustomerNotification {
  id: string
  title: string
  message: string
  type: 'ORDER' | 'PAYMENT' | 'SUPPORT' | 'SYSTEM' | 'PROMOTION' | string
  read: boolean
  createdAt: string
  orderId?: string | null
}
export const getCustomerProfile = () =>
  request<CustomerProfile>('/user/profile', { token: userToken() })
export const updateCustomerProfile = (name: string) =>
  request<CustomerProfile>('/user/profile', { method: 'PATCH', token: userToken(), body: JSON.stringify({ name }) })
export const updateCustomerPreferences = (settings: CustomerPreferences) =>
  request<CustomerPreferences>('/user/profile/settings', { method: 'PATCH', token: userToken(), body: JSON.stringify(settings) })
export const listCustomerNotifications = () =>
  request<unknown>('/user/notifications', { token: userToken() }).then(result => unwrapItems<CustomerNotification>(result, 'notifications'))
export const markCustomerNotificationRead = (id: string) =>
  request<unknown>(`/user/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', token: userToken() })
export const markAllCustomerNotificationsRead = () =>
  request<unknown>('/user/notifications/read-all', { method: 'PATCH', token: userToken() })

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

export const changeCustomerPassword = (currentPassword: string, newPassword: string) =>
  request<{success: boolean; message?: string}>('/auth/change-password', { method: 'POST', token: userToken(), body: JSON.stringify({ currentPassword, newPassword }) })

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
export const generateAdminPerfumeArabic = (token: string, id: string) =>
  request<{ success: boolean; descriptionAr: string; provider: string | null }>(
    `/admin/perfumes/${encodeURIComponent(id)}/generate-arabic-description`,
    { method: 'POST', token },
  )

export const createAdminPerfume = (token: string, payload: AdminPerfumePayload) =>
  request<{ success: boolean; perfume: Perfume; translationWarning?: string | null }>('/admin/perfumes', {
    token, method: 'POST', body: JSON.stringify(payload),
  })
export const updateAdminPerfume = (token: string, id: string, payload: Partial<AdminPerfumePayload>) =>
  request<{ success: boolean; perfume: Perfume; translationWarning?: string | null }>(`/admin/perfumes/${id}`, {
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

/** AI-written, optional gift note using the configured backend TEXT_GENERATION model. */
export const generateGiftMessage = (payload: { recipientName: string; occasion?: string; personality?: string; personalStyle?: string }) =>
  request<{ message: string }>('/user/recommendations/gift-message', {
    method: 'POST', token: userToken(), body: JSON.stringify(payload),
  })
