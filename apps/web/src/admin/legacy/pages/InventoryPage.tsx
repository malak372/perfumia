// @ts-nocheck
import { useCallback, useState } from 'react';
import { ArrowDownToLine, SlidersHorizontal } from '../icons';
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

export function InventoryPage() {
  const loader = useCallback((params) => adminApi.inventory.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [target, setTarget] = useState(null);
  const [action, setAction] = useState('restock');
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    setFormError('');
    try {
      const body = { quantity: Number(quantity), ...(note ? { note } : {}) };
      if (action === 'restock') await adminApi.inventory.restock(target.id, body);
      if (action === 'reserve') await adminApi.inventory.reserve(target.id, body);
      if (action === 'release') await adminApi.inventory.release(target.id, body);
      if (action === 'pick') await adminApi.inventory.pick(target.id, body);
      if (action === 'adjust') await adminApi.inventory.adjust(target.id, body);
      setTarget(null);
      setNote('');
      setQuantity('1');
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  function openAction(row, nextAction) {
    setTarget(row);
    setAction(nextAction);
    setQuantity('1');
    setNote('');
    setFormError('');
  }

  const columns = [
    { label: 'Location', render: (r) => <div className="primary-cell"><strong>{r.code}</strong><span>R{r.row} · C{r.column}</span></div> },
    { label: 'Perfume', render: (r) => r.perfume ? <div className="primary-cell"><strong>{r.perfume.name}</strong><span>{r.perfume.brand}</span></div> : <span className="muted">Unassigned</span> },
    { label: 'Physical', key: 'quantity' },
    { label: 'Reserved', key: 'reservedQuantity' },
    { label: 'Available', render: (r) => <strong>{r.availableQuantity ?? 0}</strong> },
    { label: 'Capacity', render: (r) => r.capacity ?? '∞' },
    { label: 'State', render: (r) => <Badge>{(r.availableQuantity ?? 0) > 0 ? 'IN-STOCK' : 'OUT-OF-STOCK'}</Badge> },
    { label: 'Actions', render: (r) => <div className="row-actions"><button title="Restock" onClick={() => openAction(r, 'restock')}><ArrowDownToLine size={16} /></button><button title="Adjust" onClick={() => openAction(r, 'adjust')}><SlidersHorizontal size={16} /></button></div> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--inventory">
      <PageHeader title="Inventory" description="Track physical stock and reserved quantities across the automated 4×4 storage rack." />
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search bin, perfume, SKU…" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All inventory</option><option value="in-stock">In stock</option><option value="out-of-stock">Out of stock</option><option value="reserved">Reserved</option><option value="full">Full bins</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={`${action.charAt(0).toUpperCase() + action.slice(1)} inventory`} footer={<><Button variant="ghost" onClick={() => setTarget(null)}>Cancel</Button><Button type="submit" form="inventory-form" disabled={busy}>{busy ? 'Saving…' : 'Apply'}</Button></>}>
        <form id="inventory-form" className="form-stack" onSubmit={submit}>
          <div className="notice-box">Bin <strong>{target?.code}</strong> · {target?.perfume?.name || 'No perfume assigned'}</div>
          <label className="field"><span>Operation</span><select value={action} onChange={(e) => setAction(e.target.value)}><option value="restock">Restock</option><option value="reserve">Reserve</option><option value="release">Release</option><option value="pick">Pick</option><option value="adjust">Adjust absolute quantity</option></select></label>
          <label className="field"><span>Quantity</span><input type="number" min={action === 'adjust' ? '0' : '1'} value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          <label className="field"><span>Note</span><textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional inventory note" /></label>
          {formError ? <div className="inline-error">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
