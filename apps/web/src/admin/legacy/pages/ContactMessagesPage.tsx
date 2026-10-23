// @ts-nocheck
import { useCallback, useState } from 'react';
import { Reply } from '../icons';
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
import { CONTACT_STATUSES } from '../constants/statuses';
import { useResourceList } from '../features/resources/useResourceList';
import { getApiError } from '../system/apiError';
import { dateTime } from '../system/formatters';

export function ContactMessagesPage() {
  const loader = useCallback((params) => adminApi.contactMessages.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [target, setTarget] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  async function updateStatus(row, status) {
    if (!status || status === row.status) return;
    setBusy(true);
    try {
      await adminApi.contactMessages.status(row.id, status);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    setSuccessNotice('');
    try {
      const response = await adminApi.contactMessages.reply(target.id, reply.trim());
      setSuccessNotice(response?.alreadySaved
        ? 'This exact reply was already saved. No additional email was sent. Change the reply text to send a new response.'
        : `Reply submitted by email to ${target.email}. The email provider accepted it for delivery.`);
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
    { label: 'Sender', render: (r) => <div className="primary-cell"><strong>{r.name}</strong><span>{r.email}</span></div> },
    { label: 'Subject', render: (r) => <div className="primary-cell"><strong>{r.subject}</strong><span>{String(r.message || '').slice(0, 70)}{String(r.message || '').length > 70 ? '…' : ''}</span></div> },
    { label: 'Customer', render: (r) => <Badge tone="neutral">{r.customerType || (r.userId ? 'registered' : 'guest')}</Badge> },
    { label: 'Status', render: (r) => <select className="table-select" value={r.status || ''} disabled={busy} onChange={(e) => updateStatus(r, e.target.value)}>{CONTACT_STATUSES.map((x) => <option key={x}>{x}</option>)}</select> },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
    { label: 'Reply', render: (r) => <div className="row-actions"><button title="Reply" onClick={() => { setTarget(r); setReply(r.adminReply || ''); setFormError(''); setSuccessNotice(''); }}><Reply size={16} /></button></div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--contact-messages">
      <PageHeader title="Contact messages" description="Reply to messages from guests and registered customers by email." />
      {successNotice && <div role="status" style={{ border: '1px solid #d4e4da', background: '#f4faf6', color: '#32644c', padding: '12px 16px', borderRadius: 12 }}>{successNotice}</div>}
      <Card>
        <FilterBar><SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search sender, subject, message…" /><select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All statuses</option>{CONTACT_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={Boolean(target)} onClose={() => { if (!busy) setTarget(null); }} title="Reply to contact message" footer={<><Button variant="ghost" onClick={() => setTarget(null)} disabled={busy}>Cancel</Button><Button type="submit" form="contact-reply" disabled={busy || !reply.trim()}>{busy ? 'Sending email…' : 'Send reply by email'}</Button></>}>
        <form id="contact-reply" className="form-stack" onSubmit={submit}>
          <div className="message-preview"><strong>{target?.subject}</strong><p>{target?.message}</p></div>
          <p style={{ fontSize: 13, color: '#755e67', margin: 0 }}>Send to: <strong>{target?.email}</strong> (the address provided in the contact form). The reply will also be saved in the admin panel.</p>
          <label className="field"><span>Admin reply</span><textarea rows="6" maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} required /></label>
          {formError ? <div className="inline-error">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
