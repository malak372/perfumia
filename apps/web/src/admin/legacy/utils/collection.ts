// @ts-nocheck
export function extractList(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  const candidates = ['data', 'items', 'results', 'users', 'perfumes', 'bins', 'orders', 'payments', 'jobs', 'models', 'tickets', 'messages', 'settings', 'movements', 'inventory'];
  for (const key of candidates) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

export function extractPagination(payload, fallbackPage = 1, fallbackLimit = 20) {
  const p = payload?.pagination || payload?.meta || {};
  const total = Number(p.total ?? payload?.count ?? extractList(payload).length ?? 0);
  const page = Number(p.page ?? fallbackPage);
  const limit = Number(p.limit ?? fallbackLimit);
  const totalPages = Number(p.totalPages ?? Math.max(1, Math.ceil(total / Math.max(1, limit))));
  return { total, page, limit, totalPages };
}
