import type {
  CreateOrderRequest,
  CreatedOrder,
  Perfume,
  RecommendationRequest,
  RecommendationResponse,
} from '../types/perfumia'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      data?.message && Array.isArray(data.message)
        ? data.message.join(', ')
        : data?.message || data?.error || 'Something went wrong. Please try again.'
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
    headers: {
      'x-guest-token': guestToken,
    },
    body: JSON.stringify(payload),
  })
}

export const apiConfig = { API_URL }
