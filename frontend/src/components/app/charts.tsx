"use client";

import { TYPE_ORDER, typeColor } from "@/components/road/signs";
import { Panel, Trend, countTicks } from "@/components/viz";
import { count as number, dayMonth, shiftDay } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { TrendWeek } from "@/lib/types";

const sum = (o: Record<string, number>) => Object.values(o).reduce((s, n) => s + n, 0);

/** Driven lessons per week, stacked by type in the colours of the road. */
export function LessonsPerWeek({ weeks, busy, onPick, note, className, only }: { weeks: TrendWeek[]; busy?: boolean; onPick?: (week: string) => void; note?: string; className?: string; only?: string }) {
  const { t, locale } = useI18n();
  const types = TYPE_ORDER.filter((c) => (!only || c === only) && (c === only || weeks.some((w) => w.types[c])));
  const count = (w: TrendWeek) => (only ? (w.types[only] ?? 0) : sum(w.types));
  const total = weeks.reduce((s, w) => s + count(w), 0);
  const full = weeks.slice(0, -1); // the current week is not over yet
  const average = Math.round(full.reduce((s, w) => s + count(w), 0) / Math.max(1, full.length));
  return (
    <Panel
      className={className}
      title={t("dash.lessons")}
      note={note}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("dash.week"), ...types.map((c) => t(`type.${c}`)), t("dash.total")], rows: weeks.map((w) => [dayMonth(w.week + "T12:00:00Z", locale), ...types.map((c) => w.types[c] ?? 0), count(w)]) }}
    >
      <p className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <strong className="figure">{number(total, locale)}</strong>
        <span className="text-sm text-muted-foreground">{t("dash.lessons.sum", { n: weeks.length, avg: average })}</span>
      </p>
      <Trend
        label={t("dash.lessons")}
        kind="stacked"
        height={264}
        x={weeks.map((w) => dayMonth(w.week + "T12:00:00Z", locale))}
        xLong={weeks.map((w) => t("dash.week.span", { from: dayMonth(w.week + "T12:00:00Z", locale), to: dayMonth(shiftDay(w.week, 6) + "T12:00:00Z", locale) }))}
        series={types.map((c) => ({ key: c, label: t(`type.${c}`), color: typeColor(c), values: weeks.map((w) => w.types[c] ?? 0) }))}
        format={String}
        ticks={countTicks}
        totalLabel={t("dash.total")}
        onPick={onPick && ((i) => onPick(weeks[i].week))}
        busy={busy}
      />
    </Panel>
  );
}

const LOST = [
  ["cancelled", "var(--viz-6)"],
  ["late_cancelled", "var(--viz-4)"],
  ["no_show", "var(--viz-5)"],
] as const;

/** Lessons that did not take place, by reason. */
export function LostLessons({ weeks, busy, className }: { weeks: TrendWeek[]; busy?: boolean; className?: string }) {
  const { t, locale } = useI18n();
  const lost = weeks.reduce((s, w) => s + sum(w.lost), 0);
  const all = lost + weeks.reduce((s, w) => s + sum(w.types), 0);
  const kinds = LOST.filter(([k]) => weeks.some((w) => w.lost[k]));
  return (
    <Panel
      className={className}
      title={t("dash.lost")}
      note={t("dash.lost.note")}
      tableLabel={t("viz.table")}
      chartLabel={t("viz.chart")}
      table={{ head: [t("dash.week"), ...LOST.map(([k]) => t(`lesson.status.${k}`))], rows: weeks.map((w) => [dayMonth(w.week + "T12:00:00Z", locale), ...LOST.map(([k]) => w.lost[k] ?? 0)]) }}
    >
      <p className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <strong className="figure">{lost}</strong>
        <span className="text-sm text-muted-foreground">{t("dash.lost.share", { p: all ? Math.round((lost / all) * 100) : 0 })}</span>
      </p>
      {kinds.length > 0 ? (
        <Trend
          label={t("dash.lost")}
          kind="stacked"
          height={348}
          x={weeks.map((w) => dayMonth(w.week + "T12:00:00Z", locale))}
          xLong={weeks.map((w) => t("dash.week.span", { from: dayMonth(w.week + "T12:00:00Z", locale), to: dayMonth(shiftDay(w.week, 6) + "T12:00:00Z", locale) }))}
          series={kinds.map(([k, color]) => ({ key: k, label: t(`lesson.status.${k}`), color, values: weeks.map((w) => w.lost[k] ?? 0) }))}
          format={String}
          ticks={countTicks}
          totalLabel={kinds.length > 1 ? t("dash.total") : undefined}
          busy={busy}
        />
      ) : (
        <p className="py-8 text-muted-foreground">{t("dash.lost.none")}</p>
      )}
    </Panel>
  );
}
