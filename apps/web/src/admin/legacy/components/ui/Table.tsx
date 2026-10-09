// @ts-nocheck
export function Table({ columns, rows, getKey = (row, index) => row.id || row.token || row.key || index, emptyText = 'No records found.' }) {
  return (
    <div className="table-shell">
      <table className="data-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.key || column.label}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row, index) => (
            <tr key={getKey(row, index)}>
              {columns.map((column) => <td key={column.key || column.label}>{column.render ? column.render(row) : row[column.key] ?? '—'}</td>)}
            </tr>
          )) : (
            <tr><td colSpan={columns.length}><div className="empty-row">{emptyText}</div></td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
