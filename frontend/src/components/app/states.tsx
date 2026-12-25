"use client";

import { RotateCw } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { WarnSign } from "@/components/road/signs";

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-4xl leading-none font-black tracking-tight sm:text-[2.75rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-[70ch] text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadingState({ rows = 5 }: { rows?: number }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{t("common.loading")}</span>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

/** A road without traffic: nothing to see here yet. */
function EmptyRoad() {
  return (
    <svg viewBox="0 0 240 74" className="w-56" aria-hidden>
      <path d="M0 74 104 6h32l104 68z" className="fill-road" />
      <path d="M120 10v7M120 24v10M120 43v16" stroke="#fff" strokeWidth="4" />
      <path d="M0 6h240" className="stroke-kerb" strokeWidth="2" />
    </svg>
  );
}

export function EmptyState({ text, action }: { text?: string; action?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-xl bg-card px-6 py-12 text-center">
      <EmptyRoad />
      <p className="text-lg font-bold">{text ?? t("common.empty")}</p>
      {action}
    </div>
  );
}

export function ForbiddenState() {
  const { t } = useI18n();
  return (
    <div role="alert" className="panel flex flex-col items-center gap-2 px-6 py-14 text-center">
      <svg viewBox="0 0 64 64" className="mb-3 size-20" aria-hidden>
        <circle cx="32" cy="32" r="31" fill="#fff" />
        <circle cx="32" cy="32" r="29" className="fill-destructive" />
        <rect x="12" y="26" width="40" height="12" rx="1.5" fill="#fff" />
      </svg>
      <h2 className="text-3xl font-black">{t("common.forbidden.title")}</h2>
      <p className="text-muted-foreground">{t("common.forbidden.text")}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  if (error instanceof ApiError && error.status === 403) return <ForbiddenState />;
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl bg-card px-6 py-10 text-center">
      <WarnSign className="size-14" />
      <p className="text-lg font-bold">{notFound ? t("common.notfound") : t("common.error")}</p>
      {error instanceof Error && !notFound ? <p className="text-sm text-muted-foreground">{error.message}</p> : null}
      {onRetry && !notFound ? (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden /> {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

/** Renders the loading, error/403 and empty states of a query, then children with the data. */
export function QueryView<T>({
  query,
  children,
  isEmpty,
  emptyText,
  emptyAction,
  rows,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => React.ReactNode;
  isEmpty?: (data: T) => boolean;
  emptyText?: string;
  emptyAction?: React.ReactNode;
  rows?: number;
}) {
  if (query.isPending) return <LoadingState rows={rows} />;
  // A refresh that fails leaves the figures on screen; the note beside them says how old they are.
  if (query.isError && query.data === undefined) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (isEmpty?.(query.data as T)) return <EmptyState text={emptyText} action={emptyAction} />;
  return <>{children(query.data as T)}</>;
}
