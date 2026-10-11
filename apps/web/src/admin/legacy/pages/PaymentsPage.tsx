// @ts-nocheck
import { useCallback } from 'react';
import { CreditCard, Clock3, CheckCircle2, AlertTriangle } from 'lucide-react';
import { StatCard } from '../components/ui/StatCard';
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
import { useResourceList } from '../features/resources/useResourceList';
import { dateTime, money, shortId } from '../system/formatters';

export function PaymentsPage() {
  const loader = useCallback((params) => adminApi.payments.list(params), []);
  const { params, patchParams, rows, pagination, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });

  const columns = [
    { label: 'Payment', render: (r) => <div className="primary-cell"><strong>{shortId(r.id, 12)}</strong><span>{r.provider || '—'} · {r.customerType || (r.userId ? 'registered' : 'guest')}</span></div> },
    { label: 'Order', render: (r) => r.order?.orderNumber || shortId(r.orderId, 10) },
    { label: 'Customer', render: (r) => r.user?.email || r.order?.contactEmail || 'Guest' },
    { label: 'Amount', render: (r) => money(r.amount ?? r.total ?? 0, r.currency || 'USD') },
    { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--payments">
      <PageHeader title="Payments" description="Read-only payment monitoring with provider and order context from the backend." />
      <div className="stats-grid" aria-label="Current page payment summary">
        <StatCard icon={CreditCard} label="Visible payments" value={rows.length} hint="Loaded on this page" />
        <StatCard icon={CheckCircle2} label="Paid" value={rows.filter(r => String(r.status).toUpperCase() === 'PAID').length} hint="Within visible results" tone="green" />
        <StatCard icon={Clock3} label="Pending" value={rows.filter(r => ['PENDING','PROCESSING'].includes(String(r.status).toUpperCase())).length} hint="Within visible results" tone="gold" />
        <StatCard icon={AlertTriangle} label="Failed" value={rows.filter(r => String(r.status).toUpperCase() === 'FAILED').length} hint="Within visible results" tone="rose" />
      </div>
      <Card>
        <div className="card-heading"><div><p className="eyebrow">TRANSACTIONS</p><h3>Payment records</h3><p className="page-description">Live payment information from your backend</p></div></div>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search payment or order…" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All statuses</option><option>PAID</option><option>PENDING</option><option>PROCESSING</option><option>FAILED</option><option>REFUNDED</option><option>PARTIALLY_REFUNDED</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>
    </div>
  );
}
