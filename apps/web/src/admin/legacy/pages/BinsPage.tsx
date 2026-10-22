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

// Stock is deliberately saved through the inventory adjustment endpoint,
// never through PATCH /admin/bins/:id (which only accepts bin metadata).
const EMPTY = {
  code: '',
  row: '',
  column: '',
  capacity: '',
  perfumeId: '',
  quantity: '0',
};

function isNonnegativeInteger(value) {
  return value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
}

export function BinsPage() {
  const loader = useCallback((params) => adminApi.bins.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, {
    search: '', assignment: 'all', stock: 'all', page: 1, limit: 20,
  });

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [originalPerfumeId, setOriginalPerfumeId] = useState('');
  const [originalQuantity, setOriginalQuantity] = useState(0);
  const [reservedQuantity, setReservedQuantity] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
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
          const pageInfo = extractPagination(result, page, 100);
          if (page >= pageInfo.totalPages || chunk.length === 0) break;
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

  function editBin(bin) {
    setEditingId(bin.id);
    setOriginalPerfumeId(bin.perfumeId ?? '');
    setOriginalQuantity(Number(bin.quantity ?? 0));
    setReservedQuantity(Number(bin.reservedQuantity ?? 0));
    setForm({
      code: bin.code ?? '',
      row: String(bin.row ?? ''),
      column: String(bin.column ?? ''),
      capacity: bin.capacity == null ? '' : String(bin.capacity),
      perfumeId: bin.perfumeId ?? '',
      quantity: String(bin.quantity ?? 0),
    });
    setFormError('');
    setOpen(true);
  }

  function addBin() {
    setEditingId(null);
    setOriginalPerfumeId('');
    setOriginalQuantity(0);
    setReservedQuantity(0);
    setForm({ ...EMPTY });
    setFormError('');
    setOpen(true);
  }

  const change = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  async function saveBin(event) {
    event.preventDefault();
    if (busy) return;
    setFormError('');

    const stock = Number(form.quantity);
    const capacity = form.capacity === '' ? null : Number(form.capacity);
    const hasCapacity = form.capacity !== '';
    const row = Number(form.row);
    const column = Number(form.column);

    // Validate BEFORE any API call to avoid partially applied changes.
    if (!form.code.trim() || !Number.isInteger(row) || row < 1 || !Number.isInteger(column) || column < 1) {
      setFormError('Enter a valid bin code, row and column (row/column start at 1).');
      return;
    }
    if (hasCapacity && (!Number.isInteger(capacity) || capacity < 1)) {
      setFormError('Capacity must be a whole number of at least 1.');
      return;
    }
    if (!isNonnegativeInteger(form.quantity)) {
      setFormError('Current stock must be a whole number of 0 or more.');
      return;
    }
    if (hasCapacity && stock > capacity) {
      setFormError('Current stock cannot exceed the bin capacity.');
      return;
    }
    if (stock < reservedQuantity) {
      setFormError(`Current stock cannot be lower than the ${reservedQuantity} reserved item(s).`);
      return;
    }
    if (stock > 0 && !form.perfumeId) {
      setFormError('Assign a perfume before adding physical stock to this bin.');
      return;
    }
    if (editingId && form.perfumeId !== originalPerfumeId && (originalQuantity > 0 || reservedQuantity > 0)) {
      setFormError('This bin still has physical or reserved stock. Keep its perfume assigned; first set its current stock to 0 and save, then change the perfume. Reserved stock must be released before clearing.');
      return;
    }

    setBusy(true);
    try {
      const metadata = {
        code: form.code.trim(),
        row,
        column,
        ...(hasCapacity ? { capacity } : {}),
      };

      if (editingId) {
        // Fetch fresh quantities to avoid silently overwriting changes made
        // by another admin/order while this modal was open.
        const currentResult = await adminApi.bins.one(editingId);
        const current = currentResult?.bin ?? currentResult;
        if (!current ||
            Number(current.quantity ?? 0) !== originalQuantity ||
            Number(current.reservedQuantity ?? 0) !== reservedQuantity ||
            (current.perfumeId ?? '') !== originalPerfumeId) {
          throw new Error('This bin changed while you were editing. Close the form, refresh the list and try again.');
        }

        const needsAdjustment = stock !== originalQuantity;
        // If reducing capacity below the OLD stock value, remove the excess
        // stock first; otherwise the metadata endpoint would reject the change.
        const adjustBeforeMetadata = needsAdjustment && hasCapacity && capacity < originalQuantity;

        if (adjustBeforeMetadata) {
          await adminApi.inventory.adjust(editingId, {
            quantity: stock,
            note: 'Physical stock updated from Storage Bins editor',
          });
        }

        await adminApi.bins.update(editingId, metadata);

        if (form.perfumeId !== originalPerfumeId) {
          if (form.perfumeId) await adminApi.bins.assign(editingId, form.perfumeId);
          else await adminApi.bins.unassign(editingId);
        }

        if (needsAdjustment && !adjustBeforeMetadata) {
          await adminApi.inventory.adjust(editingId, {
            quantity: stock,
            note: 'Physical stock updated from Storage Bins editor',
          });
        }
      } else {
        const result = await adminApi.bins.create({
          ...metadata,
          ...(form.perfumeId ? { perfumeId: form.perfumeId } : {}),
        });
        const created = result?.bin ?? result;
        if (stock > 0) {
          if (!created?.id) throw new Error('Bin was created but its ID was not returned. Open Inventory to set the stock.');
          await adminApi.inventory.adjust(created.id, {
            quantity: stock,
            note: 'Initial physical stock entered from Storage Bins editor',
          });
        }
      }

      setOpen(false);
      setForm({ ...EMPTY });
      await reload();
    } catch (err) {
      // Metadata/assignment/stock are separate existing API endpoints.
      // Keep the modal open so the administrator can see any failure.
      setFormError(getApiError(err) || String(err));
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function unassign(bin) {
    setBusy(true);
    try {
      await adminApi.bins.unassign(bin.id);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const enteredStock = isNonnegativeInteger(form.quantity) ? Number(form.quantity) : null;
  const available = enteredStock === null ? '—' : Math.max(0, enteredStock - reservedQuantity);

  const columns = [
    { label: 'Bin', render: (r) => <div className="primary-cell"><strong>{r.code}</strong><span>Row {r.row} · Column {r.column}</span></div> },
    { label: 'Assigned perfume', render: (r) => r.perfume?.name || r.perfumeId || <span className="muted">Unassigned</span> },
    { label: 'Stock', render: (r) => <strong>{r.quantity ?? 0} / {r.capacity ?? '∞'}</strong> },
    { label: 'Reserved', key: 'reservedQuantity' },
    { label: 'Available', render: (r) => r.availableQuantity ?? Math.max(0, Number(r.quantity || 0) - Number(r.reservedQuantity || 0)) },
    { label: 'State', render: (r) => <Badge>{r.perfumeId ? 'ASSIGNED' : 'UNASSIGNED'}</Badge> },
    { label: 'Actions', render: (r) => <div className="row-actions"><button type="button" onClick={() => editBin(r)}>Edit</button>{r.perfumeId ? <button type="button" title="Unassign perfume" onClick={() => unassign(r)} disabled={busy || Number(r.quantity || 0) > 0 || Number(r.reservedQuantity || 0) > 0}><Link2Off size={16} /></button> : null}</div> },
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

      <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={editingId ? 'Edit storage bin' : 'Create storage bin'} footer={<><Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" form="bin-form" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create bin'}</Button></>}>
        <form id="bin-form" className="form-grid" onSubmit={saveBin}>
          <label className="field full-span"><span>Bin code</span><input value={form.code} onChange={change('code')} required placeholder="R1-C1" /></label>
          <label className="field"><span>Row</span><input type="number" min="1" step="1" value={form.row} onChange={change('row')} required /></label>
          <label className="field"><span>Column</span><input type="number" min="1" step="1" value={form.column} onChange={change('column')} required /></label>
          <label className="field"><span>Capacity (maximum)</span><input type="number" min="1" step="1" value={form.capacity} onChange={change('capacity')} placeholder="Optional" /></label>
          <label className="field"><span>Current stock (physical)</span><input type="number" min="0" step="1" max={form.capacity === '' ? undefined : form.capacity} value={form.quantity} onChange={change('quantity')} required /></label>
          <div className="full-span muted" style={{ fontSize: 12 }} aria-live="polite">
            Reserved: <strong>{reservedQuantity}</strong> · Available after saving: <strong>{available}</strong>.
            Available stock is calculated as current stock minus reserved stock.
          </div>
          <label className="field full-span"><span>Perfume name</span><select value={form.perfumeId} onChange={change('perfumeId')} disabled={perfumesLoading || !!perfumesError}>
            <option value="">{perfumesLoading ? 'Loading perfumes…' : 'No perfume (unassigned)'}</option>
            {form.perfumeId && !perfumes.some((p) => p.id === form.perfumeId) && <option value={form.perfumeId}>Current perfume (name unavailable)</option>}
            {perfumes.map((p) => <option key={p.id} value={p.id}>{p.name || 'Unnamed perfume'}</option>)}
          </select></label>
          {perfumesError ? <div className="inline-error full-span">Could not load perfumes: {perfumesError}</div> : null}
          {formError ? <div className="inline-error full-span" role="alert">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
