// @ts-nocheck
import { useCallback, useEffect, useState } from 'react';
import { Link2Off, Plus } from '../icons';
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
import { extractList, extractPagination } from '../utils/collection';
import { getApiError } from '../system/apiError';

const EMPTY = { code: '', row: '', column: '', capacity: '', perfumeId: '' };

export function BinsPage() {
  const loader = useCallback((params) => adminApi.bins.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', assignment: 'all', stock: 'all', page: 1, limit: 20 });
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [originalPerfumeId, setOriginalPerfumeId] = useState('');
  const [perfumes, setPerfumes] = useState([]);
  const [perfumesLoading, setPerfumesLoading] = useState(false);
  const [perfumesError, setPerfumesError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    async function loadPerfumes() {
      setPerfumesLoading(true);
      setPerfumesError('');
      try {
        let all = [];
        for (let page = 1; page <= 100; page++) {
          const result = await adminApi.perfumes.list({ page, limit: 100, status: 'all' });
          const chunk = extractList(result);
          all = all.concat(chunk);
          const pagination = extractPagination(result, page, 100);
          if (page >= pagination.totalPages || chunk.length === 0) break;
        }
        if (!cancelled) setPerfumes(all.sort((a, b) => (a.name || '').localeCompare(b.name || '')));
      } catch (err) {
        if (!cancelled) setPerfumesError(getApiError(err));
      } finally {
        if (!cancelled) setPerfumesLoading(false);
      }
    }
    loadPerfumes();
    return () => { cancelled = true; };
  }, [open]);
  const editBin = (r) => { setEditingId(r.id);setOriginalPerfumeId(r.perfumeId ?? ''); setForm({code:r.code ?? '',row:String(r.row ?? ''),column:String(r.column ?? ''),capacity:String(r.capacity ?? ''),perfumeId:r.perfumeId ?? ''});setFormError('');setOpen(true); };
  const addBin = () => {setEditingId(null);setOriginalPerfumeId('');setForm(EMPTY);setFormError('');setOpen(true);};
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const change = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      if (editingId) {
        await adminApi.bins.update(editingId, {
          code: form.code,
          row: Number(form.row),
          column: Number(form.column),
          ...(form.capacity !== '' ? { capacity: Number(form.capacity) } : {}),
        });
        if (form.perfumeId !== originalPerfumeId) {
          if (form.perfumeId) await adminApi.bins.assign(editingId, form.perfumeId);
          else await adminApi.bins.unassign(editingId);
        }
      } else {
        await adminApi.bins.create({
          code: form.code,
          row: Number(form.row),
          column: Number(form.column),
          ...(form.capacity !== '' ? { capacity: Number(form.capacity) } : {}),
          ...(form.perfumeId ? { perfumeId: form.perfumeId } : {}),
        });
      }
      setOpen(false);
      setForm(EMPTY);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function unassign(row) {
    setBusy(true);
    try {
      await adminApi.bins.unassign(row.id);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { label: 'Bin', render: (r) => <div className="primary-cell"><strong>{r.code}</strong><span>Row {r.row} · Column {r.column}</span></div> },
    { label: 'Assigned perfume', render: (r) => r.perfume?.name || r.perfumeId || <span className="muted">Unassigned</span> },
    { label: 'Stock', render: (r) => <strong>{r.quantity ?? 0} / {r.capacity ?? '∞'}</strong> },
    { label: 'Reserved', key: 'reservedQuantity' },
    { label: 'Available', render: (r) => r.availableQuantity ?? Math.max(0, Number(r.quantity || 0) - Number(r.reservedQuantity || 0)) },
    { label: 'State', render: (r) => <Badge>{r.perfumeId ? 'ASSIGNED' : 'UNASSIGNED'}</Badge> },
    { label: 'Actions', render: (r) => <div className="row-actions"><button type="button" onClick={() => editBin(r)}>Edit</button>{r.perfumeId ? <button title="Unassign perfume" onClick={() => unassign(r)} disabled={busy || Number(r.quantity || 0) > 0}><Link2Off size={16} /></button> : null}</div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--bins">
      <PageHeader title="Storage bins" description="Configure the physical rack positions used by the automated retrieval system." actions={<Button onClick={addBin}><Plus size={16} /> Add bin</Button>} />
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search bin code" />
          <select value={params.assignment} onChange={(e) => patchParams({ assignment: e.target.value, page: 1 })}><option value="all">All assignments</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select>
          <select value={params.stock} onChange={(e) => patchParams({ stock: e.target.value, page: 1 })}><option value="all">All stock</option><option value="available">Available</option><option value="full">Full</option><option value="empty">Empty</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? "Edit storage bin" : "Create storage bin"} footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="bin-form" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create bin'}</Button></>}>
        <form id="bin-form" className="form-grid" onSubmit={create}>
          <label className="field full-span"><span>Bin code</span><input value={form.code} onChange={change('code')} required placeholder="R1-C1" /></label>
          <label className="field"><span>Row</span><input type="number" min="0" value={form.row} onChange={change('row')} required /></label>
          <label className="field"><span>Column</span><input type="number" min="0" value={form.column} onChange={change('column')} required /></label>
          <label className="field"><span>Capacity</span><input type="number" min="0" value={form.capacity} onChange={change('capacity')} placeholder="Optional" /></label>
          <label className="field"><span>Perfume name</span><select value={form.perfumeId} onChange={change('perfumeId')} disabled={perfumesLoading || !!perfumesError}>
            <option value="">{perfumesLoading ? 'Loading perfumes…' : 'No perfume (unassigned)'}</option>
            {form.perfumeId && !perfumes.some((p) => p.id === form.perfumeId) && <option value={form.perfumeId}>Current perfume (name unavailable)</option>}
            {perfumes.map((p) => <option key={p.id} value={p.id}>{p.name || "Unnamed perfume"}</option>)}
          </select></label>
          {perfumesError ? <div className="inline-error full-span">Could not load perfumes: {perfumesError}</div> : null}
          {formError ? <div className="inline-error full-span">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
