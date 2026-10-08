import { useCallback } from 'react';
import { AlertTriangle, Boxes, CircleDollarSign, Headphones, PackageCheck, QrCode, ShoppingBag, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { adminApi } from '../api/admin.api';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingState } from '../components/common/LoadingState';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { useResourceList } from '../features/resources/useResourceList';

export function DashboardPage() {
  const loader = useCallback(() => adminApi.dashboard(), []);
  const { payload, loading, error, reload } = useResourceList(loader, {});

  if (loading) return <LoadingState label="Loading dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const s = payload?.statistics || {};
  const attention = [
    { label: 'Processing orders', value: s.orders?.processing || 0, path: '/admin/orders' },
    { label: 'Failed orders', value: s.orders?.failed || 0, path: '/admin/orders' },
    { label: 'Hardware errors', value: s.hardware?.errors || 0, path: '/admin/hardware-jobs' },
    { label: 'Open tickets', value: s.support?.openTickets || 0, path: '/admin/support-tickets' },
    { label: 'New messages', value: s.support?.newContactMessages || 0, path: '/admin/contact-messages' },
  ];

  return (
    <div className="page-stack">
      <PageHeader title="Control center" description="A live operational overview of PERFUMIA's digital and physical gifting workflow." />

      <div className="stats-grid">
        <StatCard icon={Users} label="Active users" value={s.users?.active || 0} hint={`${s.users?.total || 0} total accounts`} tone="purple" />
        <StatCard icon={Sparkles} label="Active perfumes" value={s.perfumes?.active || 0} hint={`${s.perfumes?.inactive || 0} inactive`} tone="rose" />
        <StatCard icon={Boxes} label="Inventory units" value={s.inventory?.totalQuantity || 0} hint={`${s.inventory?.totalReservedQuantity || 0} reserved`} tone="blue" />
        <StatCard icon={ShoppingBag} label="Orders" value={s.orders?.total || 0} hint={`${s.orders?.completed || 0} completed`} tone="gold" />
        <StatCard icon={CircleDollarSign} label="Paid payments" value={s.payments?.paid || 0} hint={`${s.payments?.pending || 0} pending`} tone="green" />
        <StatCard icon={PackageCheck} label="Hardware jobs" value={s.hardware?.totalJobs || 0} hint={`${s.hardware?.active || 0} active now`} tone="blue" />
        <StatCard icon={Headphones} label="Support tickets" value={s.support?.totalTickets || 0} hint={`${s.support?.openTickets || 0} need attention`} tone="rose" />
        <StatCard icon={QrCode} label="QR codes" value={s.qrCodes?.total || 0} hint={`${s.qrCodes?.unassigned || 0} ready to use`} tone="purple" />
      </div>

      <div className="dashboard-grid">
        <Card className="attention-card">
          <div className="card-heading"><div><p className="eyebrow">Operations</p><h3>Needs attention</h3></div><AlertTriangle size={19} /></div>
          <div className="attention-list">
            {attention.map((item) => (
              <Link key={item.label} to={item.path} className="attention-item">
                <span>{item.label}</span><strong>{item.value}</strong>
              </Link>
            ))}
          </div>
        </Card>

        <Card className="flow-card">
          <div className="card-heading"><div><p className="eyebrow">Automation flow</p><h3>Gift preparation pipeline</h3></div></div>
          <div className="flow-steps">
            <div><span>01</span><strong>Order & payment</strong><small>{s.orders?.processing || 0} currently processing</small></div>
            <div><span>02</span><strong>Inventory & retrieval</strong><small>{s.inventory?.bins || 0} configured bins</small></div>
            <div><span>03</span><strong>Hardware execution</strong><small>{s.hardware?.active || 0} active jobs</small></div>
            <div><span>04</span><strong>Gift QR handoff</strong><small>{s.qrCodes?.assigned || 0} assigned QR codes</small></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
