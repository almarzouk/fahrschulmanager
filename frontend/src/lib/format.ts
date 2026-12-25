const TZ = "Europe/Berlin";

const loc = (l: string) => (l === "en" ? "en-GB" : "de-DE");

export function euro(cents: number | null | undefined, locale = "de"): string {
  return new Intl.NumberFormat(loc(locale), { style: "currency", currency: "EUR" }).format((cents ?? 0) / 100);
}

export function date(value: string | null | undefined, locale = "de"): string {
  if (!value) return "–";
  const d = value.length === 10 ? new Date(value + "T12:00:00Z") : new Date(value);
  return new Intl.DateTimeFormat(loc(locale), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }).format(d);
}

export function dateTime(value: string | null | undefined, locale = "de"): string {
  if (!value) return "–";
  return new Intl.DateTimeFormat(loc(locale), {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ,
  }).format(new Date(value));
}

export function time(value: string | null | undefined, locale = "de"): string {
  if (!value) return "–";
  return new Intl.DateTimeFormat(loc(locale), { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(value));
}

export function weekday(value: string | Date, locale = "de", style: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat(loc(locale), { weekday: style, timeZone: TZ }).format(typeof value === "string" ? new Date(value) : value);
}

export function dayMonth(value: string | Date, locale = "de"): string {
  return new Intl.DateTimeFormat(loc(locale), { day: "2-digit", month: "2-digit", timeZone: TZ }).format(typeof value === "string" ? new Date(value) : value);
}

/** YYYY-MM-DD of a date in Berlin time. */
export function isoDay(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts;
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function startOfWeek(d: Date): Date {
  const c = new Date(d);
  const day = (c.getDay() + 6) % 7;
  c.setDate(c.getDate() - day);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function percent(value: number | null | undefined, locale = "de"): string {
  if (value === null || value === undefined) return "–";
  return new Intl.NumberFormat(loc(locale), { maximumFractionDigits: 1 }).format(value) + " %";
}

/** A count with thousands separators. */
export function count(value: number, locale = "de"): string {
  return new Intl.NumberFormat(loc(locale), { useGrouping: "always" }).format(value);
}

/** Minutes since midnight in Berlin for an ISO timestamp. */
export function minutesOfDay(value: string): number {
  const [h, m] = time(value).split(":").map(Number);
  return h * 60 + m;
}

/** Minutes as hours with one decimal, e.g. 495 → "8,3". */
export function hours(minutes: number, locale = "de"): string {
  return new Intl.NumberFormat(loc(locale), { maximumFractionDigits: 1 }).format(minutes / 60);
}

/** "Mittwoch, 23. Dezember" */
export function longDay(value: string | Date, locale = "de"): string {
  const d = typeof value === "string" ? new Date(value.length === 10 ? value + "T12:00:00Z" : value) : value;
  return new Intl.DateTimeFormat(loc(locale), { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(d);
}

export function monthName(month: string, locale = "de", style: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat(loc(locale), { month: style, timeZone: TZ, ...(style === "long" ? { year: "numeric" } : {}) }).format(new Date(`${month}-15T12:00:00Z`));
}

/** Whole euros for charts and headlines. */
export function euroRound(cents: number, locale = "de"): string {
  return new Intl.NumberFormat(loc(locale), { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);
}

/** A day from the address bar: anything that is not a real calendar day becomes the fallback. */
export function dayOr(value: string, fallback: string): string {
  return /^\d{4}-\d\d-\d\d$/.test(value) && isoDay(new Date(value + "T12:00:00")) === value ? value : fallback;
}

/** ISO date moved by whole days. */
export function shiftDay(day: string, n: number): string {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
