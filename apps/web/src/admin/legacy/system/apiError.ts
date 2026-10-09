// @ts-nocheck
export function getApiError(error, fallback = 'Something went wrong.') {
  const data = error?.response?.data;
  if (Array.isArray(data?.message)) return data.message.join(', ');
  return data?.message || data?.error || error?.message || fallback;
}
