// @ts-nocheck
import { useCallback, useState } from 'react';
import { MessageSquareReply } from '../icons';
import { adminApi } from '../api/admin.api';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingState } from '../components/common/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { Table } from '../components/ui/Table';
import { SUPPORT_STATUSES } from '../constants/statuses';
import { useResourceList } from '../features/resources/useResourceList';
import { getApiError } from '../system/apiError';
import { dateTime } from '../system/formatters';

export function SupportTicketsPage() {
  const loader = useCallback((params) => adminApi.supportTickets.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [target, setTarget] = useState(null);
  const [reply, setReply] = useState('');
  const [resolve, setResolve] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function updateStatus(row, status) {
    if (!status || status === row.status) return;
    setBusy(true);
    try {
      await adminApi.supportTickets.status(row.id, status);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi.supportTickets.reply(target.id, reply, resolve);
      setTarget(null);
      setReply('');
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { label: 'Ticket', render: (r) => <div className="primary-cell"><strong>{r.ticketNumber}</strong><span>{r.subject}</span></div> },
    { label: 'Requester', render: (r) => <div className="primary-cell"><strong>{r.requesterName || r.user?.name || 'Guest'}</strong><span>{r.requesterEmail || r.user?.email || '—'}</span></div> },
    { label: 'Category', render: (r) => <Badge tone="neutral">{r.category || 'GENERAL'}</Badge> },
    { label: 'Status', render: (r) => <select className="table-select" value={r.status || ''} disabled={busy} onChange={(e) => updateStatus(r, e.target.value)}>{SUPPORT_STATUSES.map((x) => <option key={x}>{x}</option>)}</select> },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
    { label: 'Reply', render: (r) => <div className="row-actions"><button title="Reply" onClick={() => { setTarget(r); setReply(r.adminReply || ''); }}><MessageSquareReply size={16} /></button></div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--support-tickets">
      <PageHeader title="Support tickets" description="Review customer issues, reply from the admin side, and control ticket resolution." />
      <Card>
        <FilterBar><SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search ticket, subject, email…" /><select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All statuses</option>{SUPPORT_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={`Reply to ${target?.ticketNumber || 'ticket'}`} footer={<><Button variant="ghost" onClick={() => setTarget(null)}>Cancel</Button><Button type="submit" form="support-reply" disabled={busy}>{busy ? 'Sending…' : 'Save reply'}</Button></>}>
        <form id="support-reply" className="form-stack" onSubmit={submit}>
          <div className="message-preview"><strong>{target?.subject}</strong><p>{target?.message}</p></div>
          <label className="field"><span>Admin reply</span><textarea rows="6" value={reply} onChange={(e) => setReply(e.target.value)} required /></label>
          <label className="checkbox-field"><input type="checkbox" checked={resolve} onChange={(e) => setResolve(e.target.checked)} /><span>Resolve the ticket after replying</span></label>
          {formError ? <div className="inline-error">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
