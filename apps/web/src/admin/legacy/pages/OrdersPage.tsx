// @ts-nocheck
import { useCallback, useState } from 'react';
import { RefreshCw } from '../icons';
import { adminApi } from '../api/admin.api';
import { ErrorState } from '../components/common/ErrorState';
import { FilterBar } from '../components/common/FilterBar';
import { LoadingState } from '../components/common/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchInput } from '../components/ui/SearchInput';
import { Table } from '../components/ui/Table';
import { ORDER_STATUSES } from '../constants/statuses';
import { useResourceList } from '../features/resources/useResourceList';
import { dateTime, money, shortId } from '../system/formatters';

export function OrdersPage() {
  const loader = useCallback((params) => adminApi.orders.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [busy, setBusy] = useState('');

  async function updateStatus(row, status) {
    if (!status || status === row.status) return;
    setBusy(row.id);
    try {
      await adminApi.orders.status(row.id, status);
      await reload();
    } finally {
      setBusy('');
    }
  }

  const columns = [
    { label: 'Order', render: (r) => <div className="primary-cell"><strong>{r.orderNumber || shortId(r.id, 10)}</strong><span>{r.contactEmail || r.user?.email || r.customer?.email || '—'}</span></div> },
    { label: 'Source', render: (r) => <Badge tone="neutral">{r.source || (r.userId ? 'USER' : 'GUEST')}</Badge> },
    { label: 'Perfume', render: (r) => r.selectedPerfume?.name || r.perfume?.name || shortId(r.selectedPerfumeId, 9) },
    { label: 'Total', render: (r) => money(r.unitPrice ?? r.totalAmount ?? r.total ?? r.amount ?? 0) },
    { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
    { label: 'Transition', render: (r) => <select className="table-select" value={r.status || ''} disabled={busy === r.id} onChange={(e) => updateStatus(r, e.target.value)}>{ORDER_STATUSES.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--orders">
      <PageHeader title="Orders" description="Monitor customer orders and control allowed backend status transitions." actions={<button className="icon-button" onClick={reload} title="Refresh"><RefreshCw size={17} /></button>} />
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search order, email, ID…" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All statuses</option>{ORDER_STATUSES.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>
    </div>
  );
}
