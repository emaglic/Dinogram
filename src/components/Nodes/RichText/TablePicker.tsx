import { useState } from "react";

export default function TablePicker({ disabled, onInsert }: { disabled: boolean; onInsert: (rows: number, columns: number) => void }) {
  const [hover, setHover] = useState({ rows: 1, columns: 1 });
  const [rows, setRows] = useState(3), [columns, setColumns] = useState(3);
  const valid = Number.isInteger(rows) && rows > 0 && rows <= 20 && Number.isInteger(columns) && columns > 0 && columns <= 10;
  return <div className="rich-text-table-picker">
    <div className="rt-panel-heading">Insert table <span aria-live="polite">{hover.columns} x {hover.rows}</span></div>
    <div role="grid" aria-label="Table size" className="rt-table-grid" onKeyDown={event => {
      if (!(event.target instanceof HTMLButtonElement)) return;
      const row = Number(event.target.dataset.row), column = Number(event.target.dataset.column);
      const directions: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
      const delta = directions[event.key]; if (!delta) return;
      event.preventDefault(); event.stopPropagation();
      const nextRow = Math.max(1, Math.min(6, row + delta[0])), nextColumn = Math.max(1, Math.min(8, column + delta[1]));
      event.currentTarget.querySelector<HTMLButtonElement>(`[data-row="${nextRow}"][data-column="${nextColumn}"]`)?.focus();
    }}>
      {Array.from({ length: 6 }, (_, row) => <div role="row" key={row}>{Array.from({ length: 8 }, (_, column) => <button
        key={column} type="button" role="gridcell" data-row={row + 1} data-column={column + 1} tabIndex={row === 0 && column === 0 ? 0 : -1}
        aria-label={`Insert ${column + 1} by ${row + 1} table`} aria-selected={row < hover.rows && column < hover.columns} disabled={disabled}
        onMouseEnter={() => setHover({ rows: row + 1, columns: column + 1 })} onFocus={() => setHover({ rows: row + 1, columns: column + 1 })}
        onClick={() => onInsert(row + 1, column + 1)} />)}</div>)}
    </div>
    <div className="rt-table-dimensions"><label>Rows<input aria-label="Table rows" type="number" min="1" max="20" value={rows} onChange={event => setRows(Number(event.target.value))} /></label>
      <label>Columns<input aria-label="Table columns" type="number" min="1" max="10" value={columns} onChange={event => setColumns(Number(event.target.value))} /></label></div>
    <button type="button" className="rt-primary-button" aria-label="Insert table" disabled={disabled || !valid} onClick={() => onInsert(rows, columns)}>Insert table</button>
    {disabled && <small>Move outside the current table to insert another.</small>}
  </div>;
}
