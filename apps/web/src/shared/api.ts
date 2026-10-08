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

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

type RequestOptions = RequestInit & { token?: string }

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token, headers, body, ...rest } = options
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    body,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || data?.error || `Request failed (${response.status})`
    throw new Error(message)
  }
  return data as T
}

export function listPerfumes() {
  return request<Perfume[]>('/user/perfumes')
}

export function getRecommendations(payload: RecommendationRequest) {
  return request<RecommendationResponse>('/user/recommendations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function createGuestOrder(payload: CreateOrderRequest, guestToken: string) {
  return request<CreatedOrder>('/user/orders', {
    method: 'POST',
    headers: { 'x-guest-token': guestToken },
    body: JSON.stringify(payload),
  })
}

export function trackOrder(token: string) {
  return request<TrackingOrder>(`/track/${encodeURIComponent(token)}`)
}

export function login(email: string, password: string) {
  return request<AuthSession>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function getAdminDashboard(token: string) {
  return request<AdminDashboardResponse>('/admin/dashboard', { token })
}

export function listAdminPerfumes(token: string, search = '') {
  const params = new URLSearchParams({ status: 'all', page: '1', limit: '100' })
  if (search.trim()) params.set('search', search.trim())
  return request<AdminPerfumesResponse>(`/admin/perfumes?${params.toString()}`, { token })
}

export function createAdminPerfume(token: string, payload: AdminPerfumePayload) {
  return request<{ success: boolean; perfume: Perfume }>('/admin/perfumes', {
    token,
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAdminPerfume(token: string, id: string, payload: Partial<AdminPerfumePayload>) {
  return request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}`, {
    token,
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function setAdminPerfumeActive(token: string, id: string, active: boolean) {
  return request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/${active ? 'activate' : 'deactivate'}`, {
    token,
    method: 'PATCH',
  })
}

export function uploadAdminPerfumeImage(token: string, id: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  return request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/image`, {
    token,
    method: 'POST',
    body: form,
  })
}

export function removeAdminPerfumeImage(token: string, id: string) {
  return request<{ success: boolean; perfume: Perfume }>(`/admin/perfumes/${id}/image`, {
    token,
    method: 'DELETE',
  })
}

export const apiConfig = { API_URL }
