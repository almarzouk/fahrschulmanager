"use client";

import { AlertTriangle, Inbox, Lock, RotateCw } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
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

export function EmptyState({ text, action }: { text?: string; action?: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center text-muted-foreground">
      <Inbox className="size-8" aria-hidden />
      <p>{text ?? t("common.empty")}</p>
      {action}
    </div>
  );
}

export function ForbiddenState() {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col items-center gap-2 rounded-xl border px-6 py-12 text-center">
      <Lock className="size-8 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">{t("common.forbidden.title")}</h2>
      <p className="text-sm text-muted-foreground">{t("common.forbidden.text")}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  if (error instanceof ApiError && error.status === 403) return <ForbiddenState />;
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-10 text-center">
      <AlertTriangle className="size-8 text-destructive" aria-hidden />
      <p className="font-medium">{notFound ? t("common.notfound") : t("common.error")}</p>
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
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (isEmpty?.(query.data)) return <EmptyState text={emptyText} action={emptyAction} />;
  return <>{children(query.data)}</>;
}
