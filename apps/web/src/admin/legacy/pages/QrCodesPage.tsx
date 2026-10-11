import '../../qr-delete-polish.css';
// @ts-nocheck
import { useCallback, useState } from 'react';
import { FileDown, QrCode, Trash2 } from '../icons';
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
  const [backgroundColor, setBackgroundColor] = useState('#F3C1C7');
  const qrColors = ['#F3C1C7','#FFF8F2','#F6DFCF','#FFFFFF','#DDEBDF','#DCE9FA','#E8DDF5','#2B1420','#000000'];
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [selected, setSelected] = useState([]);
  const [deleteTargets, setDeleteTargets] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function confirmDelete() {
    if (!deleteTargets.length || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      // A single backend request, even when all visible QR codes are selected.
      const result = await adminApi.qrCodes.removeBatch(deleteTargets);
      const deletedTokens = new Set(result.deleted || []);
      const failures = result.failed || [];
      setSelected(prev => prev.filter(token => !deletedTokens.has(token)));
      await reload();
      if (failures.length) {
        setDeleteError(`${deletedTokens.size} deleted. ${failures.length} could not be deleted (some may have been assigned). Refresh and try again.`);
        setDeleteTargets(failures.map(item => item.token));
      } else {
        setDeleteTargets([]);
      }
    } catch (err) {
      setDeleteError(getApiError(err));
    } finally {
      setDeleting(false);
    }
  }


  async function generate(e) {
    e.preventDefault();
    if (!/^#[0-9a-fA-F]{6}$/.test(backgroundColor)) { setFormError('Enter a valid 6-digit HEX color.'); return; }
    setBusy(true);
    setFormError('');
    try {
      const response = await adminApi.qrCodes.generatePdf({ quantity: Number(quantity), widthCm: Number(width), heightCm: Number(height), backgroundColor });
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

  const eligible = rows.filter(r => !r.assigned && !r.giftId && !r.assignedAt);
  const selectedOnPage = eligible.filter(r => selected.includes(r.token));
  const columns = [
    { label: <input type="checkbox" aria-label="Select all unused QR codes on this page" checked={eligible.length > 0 && selectedOnPage.length === eligible.length} onChange={e => setSelected(prev => e.target.checked ? [...new Set([...prev, ...eligible.map(r => r.token)])] : prev.filter(t => !eligible.some(r => r.token === t)))} />, render: r => <input type="checkbox" aria-label={`Select QR ${shortId(r.token, 14)}`} disabled={!!(r.assigned || r.giftId || r.assignedAt)} checked={selected.includes(r.token)} onChange={e => setSelected(prev => e.target.checked ? [...prev, r.token] : prev.filter(t => t !== r.token))} /> },
    { label: 'Token', render: (r) => <div className="primary-cell"><strong><code>{shortId(r.token, 14)}</code></strong><span>{r.publicUrl ? 'Public gift URL ready' : 'QR record'}</span></div> },
    { label: 'Assignment', render: (r) => <Badge>{r.assigned || r.giftId ? 'ASSIGNED' : 'UNASSIGNED'}</Badge> },
    { label: 'Gift / order', render: (r) => shortId(r.giftId || r.orderId, 12) },
    { label: 'Created', render: (r) => dateTime(r.createdAt) },
    { label: 'Actions', render: (r) => <Button variant="ghost" disabled={!!(r.assigned || r.giftId || r.assignedAt)} onClick={() => { setDeleteError(''); setDeleteTargets([r.token]); }}><Trash2 size={15} /> Delete</Button> },
  ];

  return (
    <div className="page-stack admin-identity admin-identity--qr-codes">
      <PageHeader title="Gift QR codes" description="Generate database-backed printable QR batches for physical PERFUMIA gift boxes." actions={<Button onClick={() => setOpen(true)}><FileDown size={16} /> Generate PDF batch</Button>} />
      {payload?.summary ? <div className="summary-strip"><span><strong>{payload.summary.total}</strong> total</span><span><strong>{payload.summary.assigned}</strong> assigned</span><span><strong>{payload.summary.unassigned}</strong> ready</span></div> : null}
      <Card>
        <FilterBar>
          <SearchInput value={params.search} onChange={(search) => patchParams({ search, page: 1 })} placeholder="Search token or gift ID" />
          <select value={params.status} onChange={(e) => patchParams({ status: e.target.value, page: 1 })}><option value="">All QR codes</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select>
        </FilterBar>
        {selectedOnPage.length > 0 ? (
          <div className="qr-delete-toolbar" role="status">
            <div className="qr-selection-copy">
              <span className="qr-selection-count">{selectedOnPage.length}</span>
              <span className="qr-selection-label">{selectedOnPage.length === 1 ? 'QR code selected' : 'QR codes selected'}</span>
            </div>
            <div className="qr-selection-actions">
              <button className="qr-clear-button" type="button" onClick={() => setSelected([])}>Clear selection</button>
              <button className="qr-bulk-delete-button" type="button" onClick={() => { setDeleteError(''); setDeleteTargets(selectedOnPage.map(r => r.token)); }}><Trash2 size={16} /> Delete selected</button>
            </div>
          </div>
        ) : null}
        {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={reload} /> : <><Table columns={columns} rows={rows} /><Pagination {...pagination} onPageChange={(page) => patchParams({ page })} /></>}
      </Card>

      <Modal open={deleteTargets.length > 0} onClose={() => { if (!deleting) { setDeleteTargets([]); setDeleteError(''); } }} title="Delete generated QR codes?" footer={<><Button variant="ghost" disabled={deleting} onClick={() => { setDeleteTargets([]); setDeleteError(''); }}>Cancel</Button><Button disabled={deleting} onClick={confirmDelete}><Trash2 size={16} /> {deleting ? 'Deleting…' : `Permanently delete ${deleteTargets.length}`}</Button></>}>
        <p>This permanently removes up to {deleteTargets.length} unused QR code(s) from the database. Printed QR codes will stop working. This cannot be undone.</p>
        <p>QR codes linked to gifts or orders are protected and cannot be deleted.</p>
        {deleteError ? <div className="inline-error">{deleteError}</div> : null}
      </Modal>

      <Modal open={open} onClose={() => setOpen(false)} title="Generate QR PDF batch" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="qr-form" disabled={busy}>{busy ? 'Generating…' : 'Generate & download PDF'}</Button></>}>
        <form id="qr-form" className="form-grid" onSubmit={generate}>
          <div className="qr-preview full-span qr-print-note"><QrCode size={54} /><div><strong>One QR page per physical box</strong><span>The backend creates real tokens before the PDF is downloaded.</span></div></div>
          <label className="field full-span"><span>Quantity</span><input type="number" min="1" max="500" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
          <label className="field"><span>Width (cm)</span><input type="number" min="1" step="0.1" value={width} onChange={(e) => setWidth(e.target.value)} required /></label>
          <label className="field"><span>Height (cm)</span><input type="number" min="1" step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} required /></label>
          <div className="field full-span qr-color-field"><span>PDF background color</span><div className="qr-color-swatches">{qrColors.map(color => <button key={color} type="button" className={backgroundColor.toLowerCase() === color.toLowerCase() ? 'selected' : ''} style={{backgroundColor:color}} aria-label={`Select ${color}`} title={color} onClick={() => setBackgroundColor(color)} />)}</div><div className="qr-custom-color"><input type="color" aria-label="Pick background color" value={backgroundColor} onChange={e => setBackgroundColor(e.target.value)} /><input type="text" aria-label="Hex background color" maxLength={7} value={backgroundColor} onChange={e => { if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) setBackgroundColor(e.target.value) }} /><div className="qr-color-preview" style={{background: /^#[0-9a-fA-F]{6}$/.test(backgroundColor) ? backgroundColor : '#F3C1C7'}}><QrCode size={32}/><strong>PERFUMIA</strong><small>PDF color preview</small></div></div><small>Choose a preset or any HEX color. The final PDF will use this background.</small></div>
          {formError ? <div className="inline-error full-span">{formError}</div> : null}
        </form>
      </Modal>
    </div>
  );
}
