import Link from "next/link";
import { WarnSign } from "@/components/road/signs";

export interface BoardRow {
  label: string;
  value: React.ReactNode;
  href: string;
  /** Second line, for example the amount behind a count. */
  note?: string;
}

/** Yellow distance board as at the roadside: places on the left, figures on the right. Every line leads to its list. */
export function Board({ title, note, rows, children }: { title: string; note?: string; rows: BoardRow[]; children?: React.ReactNode }) {
  return (
    <section className="flex flex-col" aria-label={title}>
      <div className="board">
        <h2>{title}</h2>
        {note && <p>{note}</p>}
        <ul>
          {rows.map((r) => (
            <li key={r.label}>
              <Link href={r.href}>
                <span>
                  {r.label}
                  {r.note && <small>{r.note}</small>}
                </span>
                <b>{r.value}</b>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {children}
    </section>
  );
}

/** The white plate that hangs under a sign and says what to watch out for. */
export function BoardExtra({ items }: { items: { key: string; text: string; href: string }[] }) {
  return (
    <div className="board-extra">
      <WarnSign className="w-11 shrink-0" />
      <ul>
        {items.map((i) => (
          <li key={i.key}>
            <Link href={i.href}>{i.text}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
