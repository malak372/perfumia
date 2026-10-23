// @ts-nocheck
import { useCallback, useState } from 'react';
import { RotateCcw, ShieldCheck, Trash2, Unlock } from '../icons';
import { adminApi } from '../api/admin.api';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingState } from '../components/common/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { SearchInput } from '../components/ui/SearchInput';
import { Table } from '../components/ui/Table';
import { Modal } from '../components/ui/Modal';
import { useResourceList } from '../features/resources/useResourceList';
import { dateTime, shortId } from '../system/formatters';

export function UsersPage() {
  const loader = useCallback((params) => adminApi.users.list(params), []);
  const { params, patchParams, rows, loading, error, reload } = useResourceList(loader, { search: '', status: 'all' });
  const [busyId, setBusyId] = useState('');
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('USER');
  const [editError, setEditError] = useState('');
  const openEdit = (row) => {
    setEditing(row);
    setEditName(row.name || '');
    setEditEmail(row.email || '');
    setEditPhone(row.phone || '');
    setEditRole(row.role || 'USER');
    setEditError('');
  };
  async function saveEdit(e) {
    e.preventDefault();
    if (!editing) return;
    const name = editName.trim();
    const email = editEmail.trim();
    if (!name || !email) { setEditError('Name and email are required.'); return; }
    const changes = {};
    if (name !== (editing.name || '')) changes.name = name;
    if (email !== (editing.email || '')) changes.email = email;
    if (editPhone.trim() !== (editing.phone || '')) changes.phone = editPhone.trim() || null;
    if (editRole !== editing.role) changes.role = editRole;
    if (!Object.keys(changes).length) { setEditing(null); return; }
    setBusyId(editing.id);
    setEditError('');
    try {
      await adminApi.users.update(editing.id, changes);
      setEditing(null);
      await reload();
    } catch (err) {
      setEditError(err?.response?.data?.message?.join?.(', ') || err?.response?.data?.message || err?.message || 'Could not save changes. Check that the API supports editing these fields.');
    } finally { setBusyId(''); }
  }

  async function run(id, action) {
    setBusyId(id);
    try {
      await action();
      await reload();
    } finally {
      setBusyId('');
    }
  }

  const columns = [
    { label: 'User', render: (row) => <div className="primary-cell"><strong>{row.name || 'Unnamed user'}</strong><span>{row.email}</span></div> },
    { label: 'Role', render: (row) => <Badge tone={row.role === 'ADMIN' ? 'purple' : undefined}>{row.role}</Badge> },
    { label: 'ID', render: (row) => <code>{shortId(row.id, 10)}</code> },
    { label: 'Status', render: (row) => <Badge>{row.deletedAt ? 'DELETED' : row.lockedUntil ? 'LOCKED' : 'ACTIVE'}</Badge> },
    { label: 'Created', render: (row) => dateTime(row.createdAt) },
    {
      label: 'Actions',
      render: (row) => (
        <div className="row-actions">
          <button type="button" onClick={() => openEdit(row)}>Edit</button>
          {row.lockedUntil ? <button title="Unlock" onClick={() => run(row.id, () => adminApi.users.unlock(row.id))} disabled={busyId === row.id}><Unlock size={16} /></button> : null}
          {row.deletedAt ? (
            <button title="Restore" onClick={() => run(row.id, () => adminApi.users.restore(row.id))} disabled={busyId === row.id}><RotateCcw size={16} /></button>
          ) : (
            <button className="danger-icon" title="Soft delete" onClick={() => { if (window.confirm('Soft-delete this account?')) void run(row.id, () => adminApi.users.remove(row.id)); }} disabled={busyId === row.id || row.role === 'ADMIN'}><Trash2 size={16} /></button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--users">
      <PageHeader title="Users" description="Manage customer accounts, roles, deleted accounts, and authentication locks." actions={<Button variant="secondary"><ShieldCheck size={16} /> Admin protected</Button>} />
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search })} placeholder="Search name, email, or ID" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value })}><option value="all">All accounts</option><option value="active">Active</option><option value="deleted">Deleted</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <Table columns={columns} rows={rows} />}
      </Card>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit user" footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="edit-user-form" disabled={!!busyId}>Save changes</Button></>}>
        <form id="edit-user-form" className="form-grid" onSubmit={saveEdit}>
          <label className="field full-span"><span>Full name</span><input value={editName} onChange={e => setEditName(e.target.value)} required maxLength={120} /></label>
          <label className="field full-span"><span>Email</span><input type="email" value={editEmail} onChange={e => setEditEmail(e.target.value)} required /></label>
          <label className="field full-span"><span>Phone number</span><input type="tel" value={editPhone} onChange={e => setEditPhone(e.target.value)} placeholder="Optional" /></label>
          <label className="field full-span"><span>Role</span><select value={editRole} onChange={e => setEditRole(e.target.value)} disabled={editing?.role === 'ADMIN'}><option value="USER">User</option><option value="ADMIN">Admin</option></select></label>
          {editing?.role === 'ADMIN' && <p className="full-span" style={{ margin: 0, fontSize: 12, opacity: 0.75 }}>Existing administrator roles are protected from changes here.</p>}
          <p className="full-span" style={{ margin: 0, fontSize: 12, opacity: 0.75 }}>Account restoration and unlocking remain available in the Actions column. Passwords should be reset through a secure account recovery flow.</p>
          {editError && <div className="inline-error full-span" role="alert">{String(editError)}</div>}
        </form>
      </Modal>
    </div>
  );
}
