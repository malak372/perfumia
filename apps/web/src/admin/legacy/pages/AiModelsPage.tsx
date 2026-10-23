// @ts-nocheck
import { useCallback, useState } from 'react';
import { Plus, Pencil, Power, PowerOff } from '../icons';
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
import { AI_PROVIDERS, AI_PURPOSES } from '../constants/statuses';
import { useResourceList } from '../features/resources/useResourceList';
import { getApiError } from '../system/apiError';

const EMPTY = { name: '', provider: 'GOOGLE', modelIdentifier: '', purpose: 'PERFUME_RECOMMENDATION', priority: '1' };

export function AiModelsPage() {
  const loader = useCallback((params) => adminApi.aiModels.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const closeModal = () => { setOpen(false); setEditingId(null); setForm(EMPTY); setFormError(''); };
  const startCreate = () => { setEditingId(null); setForm(EMPTY); setFormError(''); setOpen(true); };
  const startEdit = (r) => { setEditingId(r.id); setForm({ name: r.name || '', provider: r.provider || 'GOOGLE', modelIdentifier: r.modelIdentifier || '', purpose: r.purpose || 'PERFUME_RECOMMENDATION', priority: String(r.priority ?? 1) }); setFormError(''); setOpen(true); };
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const change = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi.aiModels.create({ ...form, priority: Number(form.priority), enabled: true });
      setOpen(false);
      setForm(EMPTY);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(r) {
    setBusy(true);
    try {
      if (r.enabled) await adminApi.aiModels.disable(r.id);
      else await adminApi.aiModels.enable(r.id);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const supportedRows = rows.filter((r) => AI_PROVIDERS.includes(String(r.provider)));
  const columns = [
    { label: 'Model', render: (r) => <div className="primary-cell"><strong>{r.name}</strong><span>{r.modelIdentifier}</span></div> },
    { label: 'Provider', render: (r) => <Badge tone="purple">{r.provider}</Badge> },
    { label: 'Purpose', render: (r) => String(r.purpose || '—').replaceAll('_', ' ') },
    { label: 'Priority', key: 'priority' },
    { label: 'State', render: (r) => <Badge>{r.enabled ? 'ENABLED' : 'DISABLED'}</Badge> },
    { label: 'Actions', render: (r) => <div className="row-actions"><button onClick={() => startEdit(r)} disabled={busy} title="Edit model" aria-label="Edit model"><Pencil size={16} /></button><button onClick={() => toggle(r)} disabled={busy} title={r.enabled ? 'Disable' : 'Enable'}>{r.enabled ? <PowerOff size={16} /> : <Power size={16} />}</button></div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--ai-models">
      <PageHeader title="AI models" description="Configure the model registry used by PERFUMIA recommendation and text-generation workflows." actions={<Button onClick={startCreate}><Plus size={16} /> Add model</Button>} />
      <Card>
        <FilterBar><SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search model or provider" /><select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All states</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={supportedRows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={open} onClose={closeModal} title={editingId ? "Edit AI model" : "Add AI model"} footer={<><Button variant="ghost" onClick={closeModal}>Cancel</Button><Button type="submit" form="ai-form" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create model'}</Button></>}>
        <form id="ai-form" className="form-grid" onSubmit={save}>
          <label className="field full-span"><span>Display name</span><input value={form.name} onChange={change('name')} required /></label>
          <label className="field"><span>Provider</span><select value={form.provider} onChange={change('provider')}>{AI_PROVIDERS.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="field"><span>Priority</span><input type="number" min="1" value={form.priority} onChange={change('priority')} /></label>
          <label className="field full-span"><span>Model identifier</span><input value={form.modelIdentifier} onChange={change('modelIdentifier')} required placeholder="gemini-… / openrouter model slug" /></label>
          <label className="field full-span"><span>Purpose</span><select value={form.purpose} onChange={change('purpose')}>{AI_PURPOSES.map((x) => <option key={x}>{x}</option>)}</select></label>
          {formError ? <div className="inline-error full-span">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
