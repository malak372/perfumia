// @ts-nocheck
function toneFor(value) {
  const status = String(value || '').toUpperCase();
  if (['ACTIVE', 'PAID', 'COMPLETED', 'DONE', 'RESOLVED', 'ENABLED', 'SUCCESS', 'READ'].includes(status)) return 'success';
  if (['FAILED', 'ERROR', 'CANCELLED', 'DELETED', 'DISABLED', 'CLOSED'].includes(status)) return 'danger';
  if (['PENDING', 'PENDING_PAYMENT', 'QUEUED', 'PROCESSING', 'IN_PROGRESS', 'OPEN', 'NEW'].includes(status)) return 'warning';
  return 'neutral';
}

export function Badge({ children, tone }) {
  return <span className={`badge badge-${tone || toneFor(children)}`}>{children ?? '—'}</span>;
}
