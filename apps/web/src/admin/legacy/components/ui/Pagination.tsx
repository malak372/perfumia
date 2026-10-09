// @ts-nocheck
import { ChevronLeft, ChevronRight } from '../../icons';

export function Pagination({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) return <div className="pagination-single">{total ?? 0} records</div>;
  return (
    <div className="pagination">
      <span>{total ?? 0} records</span>
      <div className="pagination-controls">
        <button className="icon-button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft size={17} /></button>
        <strong>{page} / {totalPages}</strong>
        <button className="icon-button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}><ChevronRight size={17} /></button>
      </div>
    </div>
  );
}
