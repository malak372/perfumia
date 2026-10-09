// @ts-nocheck
export const money = (value, currency = 'USD') => {
  const number = Number(value || 0);
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(number);
};

export const dateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

export const compact = (value) => new Intl.NumberFormat('en-US', { notation: 'compact' }).format(Number(value || 0));

export const shortId = (value, size = 8) => {
  if (!value) return '—';
  const text = String(value);
  return text.length > size ? `${text.slice(0, size)}…` : text;
};
