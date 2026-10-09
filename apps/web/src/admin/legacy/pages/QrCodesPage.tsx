// @ts-nocheck
import { useCallback, useState } from 'react';
import { FileDown, QrCode } from '../icons';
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
import { dateTime, shortId } from '../system/formatters';
import { downloadBlob } from '../utils/download';

export function QrCodesPage() {
  const loader = useCallback((params) => adminApi.qrCodes.list(params), []);
  const { params, patchParams, rows, pagination, payload, loading, error, reload } = useResourceList(loader, { search: '', status: '', page: 1, limit: 20 });
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState('16');
  const [width, setWidth] = useState('15');
  const [height, setHeight] = useState('15');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  async function generate(e) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      const response = await adminApi.qrCodes.generatePdf({ quantity: Number(quantity), widthCm: Number(width), heightCm: Number(height) });
      const disposition = response.headers?.['content-disposition'] || '';
      const match = disposition.match(/filename="?([^";]+)"?/i);
      downloadBlob(response.data, match?.[1] || `perfumia-qr-${width}x${height}.pdf`);
      setOpen(false);
      await reload();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  }

  const columns = [
    { label: 'Token', render: (r) => <div className="primary-cell"><strong><code>{shortId(r.token, 14)}</code></strong><span>{r.publicUrl ? 'Public gift URL ready' : 'QR record'}</span></div> },
    { label: 'Assignment', render: (r) => <Badge>{r.assigned || r.giftId ? 'ASSIGNED' : 'UNASSIGNED'}</Badge> },
    { label: 'Gift / order', render: (r) => shortId(r.giftId || r.orderId, 12) },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
  ];

  return (
    <div className="page-stack">
      <PageHeader title="Gift QR codes" description="Generate database-backed printable QR batches for physical PERFUMIA gift boxes." actions={<Button onClick={() => setOpen(true)}><FileDown size={16} /> Generate PDF batch</Button>} />
      {payload?.summary ? <div className="summary-strip"><span><strong>{payload.summary.total}</strong> total</span><span><strong>{payload.summary.assigned}</strong> assigned</span><span><strong>{payload.summary.unassigned}</strong> ready</span></div> : null}
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search token or gift ID" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All QR codes</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select>
        </FilterBar>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Generate QR PDF batch" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="qr-form" disabled={busy}>{busy ? 'Generating…' : 'Generate & download PDF'}</Button></>}>
        <form id="qr-form" className="form-grid" onSubmit={generate}>
          <div className="qr-preview full-span"><QrCode size={54} /><div><strong>One QR page per physical box</strong><span>The backend creates real tokens before the PDF is downloaded.</span></div></div>
          <label className="field full-span"><span>Quantity</span><input type="number" min="1" max="500" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          <label className="field"><span>Width (cm)</span><input type="number" min="1" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} required /></label>
          <label className="field"><span>Height (cm)</span><input type="number" min="1" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} required /></label>
          {formError ? <div className="inline-error full-span">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
