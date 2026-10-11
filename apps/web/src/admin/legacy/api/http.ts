import { readSession } from '../../../shared/auth'
import { fetchWithSession } from '../../../shared/api'

type Opt = { params?: Record<string, unknown>; responseType?: 'blob'; headers?: Record<string, string> }

async function call(method: string, path: string, body?: unknown, config: Opt = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(config.params ?? {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const url = `${path}${query.size ? `?${query.toString()}` : ''}`
  const token = readSession()?.accessToken
  const form = typeof FormData !== 'undefined' && body instanceof FormData
  const res = await fetchWithSession(url, {
    method,
    token,
    // A browser supplies multipart/form-data's boundary automatically.
    headers: form ? undefined : config.headers,
    ...(body === undefined ? {} : { body: form ? body : JSON.stringify(body) }),
  })
  // Parse backend errors as JSON even when a PDF download was requested.
  const data = !res.ok
    ? await res.json().catch(() => null)
    : config.responseType === 'blob'
      ? await res.blob()
      : await res.json().catch(() => null)
  if (!res.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || data?.error || `Request failed (${res.status})`
    const error = new Error(String(message)) as Error & { response?: { data: unknown; status: number } }
    error.response = { data, status: res.status }
    throw error
  }
  return { data, headers: Object.fromEntries(res.headers.entries()) }
}
export const http = {
  get: (url: string, options?: Opt) => call('GET', url, undefined, options),
  post: (url: string, body?: unknown, options?: Opt) => call('POST', url, body, options),
  patch: (url: string, body?: unknown, options?: Opt) => call('PATCH', url, body, options),
  put: (url: string, body?: unknown, options?: Opt) => call('PUT', url, body, options),
  delete: (url: string, options?: Opt) => call('DELETE', url, undefined, options),
}
