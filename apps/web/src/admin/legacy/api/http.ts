import { readSession } from '../../../shared/auth'

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')
type Opt = { params?: Record<string, unknown>; responseType?: 'blob'; headers?: Record<string, string> }

async function call(method: string, path: string, body?: unknown, config: Opt = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(config.params ?? {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const url = `${BASE}${path}${query.size ? `?${query.toString()}` : ''}`
  const token = readSession()?.accessToken
  const form = body instanceof FormData
  const res = await fetch(url, {
    method,
    headers: {
      ...(form || body === undefined ? {} : {'Content-Type': 'application/json'}),
      ...(token ? {Authorization: `Bearer ${token}`} : {}),
      ...(config.headers && !form ? config.headers : {}),
    },
    ...(body === undefined ? {} : {body: form ? body : JSON.stringify(body)}),
  })
  const data = config.responseType === 'blob' ? await res.blob() : await res.json().catch(() => null)
  if (!res.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message || data?.error || `Request failed (${res.status})`
    const error = new Error(String(message)) as Error & { response?: { data: unknown; status: number } }
    error.response = {data, status: res.status}
    throw error
  }
  return { data, headers: Object.fromEntries(res.headers.entries()) }
}
export const http = {
  get: (url: string, options?: Opt) => call('GET',url,undefined,options),
  post: (url: string, body?: unknown, options?: Opt) => call('POST',url,body,options),
  patch: (url: string, body?: unknown, options?: Opt) => call('PATCH',url,body,options),
  put: (url: string, body?: unknown, options?: Opt) => call('PUT',url,body,options),
  delete: (url: string, options?: Opt) => call('DELETE',url,undefined,options),
}
