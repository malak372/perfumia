// @ts-nocheck
import { useCallback, useState } from 'react';
import { Pencil } from '../icons';
import { adminApi } from '../api/admin.api';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingState } from '../components/common/LoadingState';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { Table } from '../components/ui/Table';
import { useResourceList } from '../features/resources/useResourceList';
import { getApiError } from '../system/apiError';
import { dateTime } from '../system/formatters';

function stringifyValue(value) {
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value, null, 2); } catch { return String(value ?? ''); }
}

function parseValue(value) {
  const text = value.trim();
  if (!text) return '';
  try { return JSON.parse(text); } catch { return value; }
}

export function SystemSettingsPage() {
  const loader = useCallback((params) => adminApi.settings.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', page: 1, limit: 50 });
  const [target, setTarget] = useState(null);
  const [value, setValue] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  function edit(row) {
    setTarget(row);
    setValue(stringifyValue(row.value));
    setDescription(row.description || '');
    setFormError('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi.settings.upsert(target.key, { value: parseValue(value), ...(description ? { description } : {}) });
      setTarget(null);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { label: 'Key', render: (r) => <code>{r.key}</code> },
    { label: 'Value', render: (r) => <div className="setting-value">{stringifyValue(r.value)}</div> },
    { label: 'Description', render: (r) => r.description || '—' },
    { label: 'Updated', render: (r) => dateTime(r.updatedAt || r.createdAt) },
    { label: 'Actions', render: (r) => <div className="row-actions"><button title="Edit" onClick={() => edit(r)}><Pencil size={16} /></button></div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--system-settings">
      <PageHeader title="System settings" description="Edit backend system configuration without mixing settings logic into page components." />
      <Card>
        <FilterBar><SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search settings" /></FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={`Edit ${target?.key || 'setting'}`} footer={<><Button variant="ghost" onClick={() => setTarget(null)}>Cancel</Button><Button type="submit" form="setting-form" disabled={busy}>{busy ? 'Saving…' : 'Save setting'}</Button></>}>
        <form id="setting-form" className="form-stack" onSubmit={submit}>
          <label className="field"><span>Value (JSON or text)</span><textarea rows="7" value={value} onChange={(e) => setValue(e.target.value)} required /></label>
          <label className="field"><span>Description</span><textarea rows="3" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          {formError ? <div className="inline-error">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
