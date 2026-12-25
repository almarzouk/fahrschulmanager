'use client';

import { useId, useState, type ReactNode } from 'react';
import { cx, useNow } from './core';

export interface Option<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** A row of choices, one of which is on. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly Option<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="vz-choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <small>{o.count}</small>}
        </button>
      ))}
    </div>
  );
}

interface PanelProps {
  title: string;
  /** What the reader should take from it, or what is counted. */
  note?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
  /** The same data as a table. Every chart gets one. */
  table?: { head: string[]; rows: (string | number)[][] };
  tableLabel?: string;
  chartLabel?: string;
}

export function Panel({ title, note, aside, className, children, table, tableLabel = 'Tabelle', chartLabel = 'Diagramm' }: PanelProps) {
  const id = useId();
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cx('vz-panel', className)} aria-labelledby={id}>
      <header>
        <div>
          <h2 id={id}>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        <div className="vz-panel-side">
          {aside}
          {table && (
            <button type="button" className="vz-swap" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
              {asTable ? chartLabel : tableLabel}
            </button>
          )}
        </div>
      </header>
      {table && asTable ? (
        <div className="vz-table" tabIndex={0} role="region" aria-labelledby={id}>
          <table>
            <thead>
              <tr>
                {table.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/** States how fresh the figures are and fetches them again on demand. */
export function Live({ updatedAt, busy, onRefresh, ago, refresh }: { updatedAt: number; busy: boolean; onRefresh: () => void; ago: (seconds: number) => string; refresh: string }) {
  const now = useNow(5000);
  const seconds = now === null || !updatedAt ? 0 : Math.max(0, Math.round((now - updatedAt) / 1000));
  return (
    <button type="button" className={cx('vz-live', busy && 'vz-on')} onClick={onRefresh} title={refresh}>
      <i aria-hidden />
      <span>{ago(seconds)}</span>
      <span className="vz-sr">{refresh}</span>
    </button>
  );
}
