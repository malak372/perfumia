import { useCallback, useState } from 'react';
import { ImagePlus, Plus, Power, PowerOff } from 'lucide-react';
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
import { useResourceList } from '../features/resources/useResourceList';
import { getApiError } from '../system/apiError';
import { money } from '../system/formatters';

const EMPTY = {
  sku: '', name: '', brand: '', price: '', fragranceFamily: '', notes: '', tags: '', intensity: 'MEDIUM', longevity: 'MODERATE', description: '',
};

export function PerfumesPage() {
  const loader = useCallback((params) => adminApi.perfumes.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: 'all', page: 1, limit: 20 });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const change = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function createPerfume(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      await adminApi.perfumes.create({
        ...form,
        price: Number(form.price),
        notes: form.notes.split(',').map((v) => v.trim()).filter(Boolean),
        tags: form.tags.split(',').map((v) => v.trim()).filter(Boolean),
      });
      setOpen(false);
      setForm(EMPTY);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row) {
    setBusy(true);
    try {
      if (row.active) await adminApi.perfumes.deactivate(row.id);
      else await adminApi.perfumes.activate(row.id);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function upload(row, file) {
    if (!file) return;
    setBusy(true);
    try {
      await adminApi.perfumes.uploadImage(row.id, file);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { label: 'Perfume', render: (r) => <div className="primary-cell"><strong>{r.name}</strong><span>{r.brand} · {r.sku}</span></div> },
    { label: 'Family', key: 'fragranceFamily' },
    { label: 'Price', render: (r) => money(r.price) },
    { label: 'Intensity', render: (r) => <Badge>{r.intensity || '—'}</Badge> },
    { label: 'Status', render: (r) => <Badge>{r.active ? 'ACTIVE' : 'INACTIVE'}</Badge> },
    {
      label: 'Actions', render: (r) => <div className="row-actions">
        <label className="icon-upload" title="Upload image"><ImagePlus size={16} /><input type="file" accept="image/*" hidden onChange={(e) => upload(r, e.target.files?.[0])} /></label>
        <button title={r.active ? 'Deactivate' : 'Activate'} onClick={() => toggle(r)} disabled={busy}>{r.active ? <PowerOff size={16} /> : <Power size={16} />}</button>
      </div>,
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader title="Perfume catalog" description="Manage the catalog used by recommendations and physical inventory." actions={<Button onClick={() => setOpen(true)}><Plus size={16} /> Add perfume</Button>} />
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search perfume, brand, family…" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Add perfume" wide footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="perfume-form" disabled={busy}>{busy ? 'Saving…' : 'Create perfume'}</Button></>}>
        <form id="perfume-form" className="form-grid" onSubmit={createPerfume}>
          <label className="field"><span>SKU</span><input value={form.sku} onChange={change('sku')} required /></label>
          <label className="field"><span>Name</span><input value={form.name} onChange={change('name')} required /></label>
          <label className="field"><span>Brand</span><input value={form.brand} onChange={change('brand')} required /></label>
          <label className="field"><span>Price</span><input type="number" min="0" step="0.01" value={form.price} onChange={change('price')} required /></label>
          <label className="field"><span>Fragrance family</span><input value={form.fragranceFamily} onChange={change('fragranceFamily')} required /></label>
          <label className="field"><span>Intensity</span><select value={form.intensity} onChange={change('intensity')}><option>LIGHT</option><option>MEDIUM</option><option>STRONG</option></select></label>
          <label className="field"><span>Longevity</span><select value={form.longevity} onChange={change('longevity')}><option>SHORT</option><option>MODERATE</option><option>LONG</option></select></label>
          <label className="field full-span"><span>Notes (comma separated)</span><input value={form.notes} onChange={change('notes')} placeholder="Vanilla, Rose, Musk" /></label>
          <label className="field full-span"><span>Tags (comma separated)</span><input value={form.tags} onChange={change('tags')} placeholder="romantic, floral, evening" /></label>
          <label className="field full-span"><span>Description</span><textarea rows="4" value={form.description} onChange={change('description')} /></label>
          {formError ? <div className="inline-error full-span">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
