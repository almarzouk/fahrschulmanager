"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, UserRound } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api } from "@/lib/api";
import { useLogout, useMe } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Me } from "@/lib/types";
import { DemoBanner, LanguageSwitch, Logo, Pill } from "./bits";
import { NAV, isActive, rolesForPath } from "./nav";
import { ForbiddenState, LoadingState } from "./states";

function NavList({ me, onNavigate }: { me: Me; onNavigate?: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const items = NAV.filter((n) => n.roles.includes(me.role));
  return (
    <nav aria-label={t("nav.menu")} className="flex flex-col gap-0.5">
      {items.map((item, i) => {
        const header = item.section && item.section !== items[i - 1]?.section ? item.section : undefined;
        const active = isActive(path, item.href);
        const Icon = item.icon;
        return (
          <div key={item.href}>
            {header ? <p className="mt-4 mb-1 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(header)}</p> : null}
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary/10 font-medium text-teal-900" : "text-foreground/80 hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t(item.label)}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

interface Notification {
  id: number;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

function Notifications() {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ data: Notification[]; meta: { unread: number } }>("/me/notifications"),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: () => api("/me/notifications/read", { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const unread = q.data?.meta.unread ?? 0;
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `${t("nav.notifications")}: ${unread > 9 ? "9+" : unread}` : t("nav.notifications")} />
        }
      >
        <Bell aria-hidden />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">{t("nav.notifications")}</p>
          {unread > 0 ? (
            <Button variant="link" size="xs" onClick={() => markRead.mutate()}>
              {t("notifications.mark_read")}
            </Button>
          ) : null}
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {(q.data?.data ?? []).length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("notifications.empty")}</li>
          ) : (
            q.data!.data.map((n) => (
              <li key={n.id} className={cn("border-b px-3 py-2 last:border-0", !n.read_at && "bg-primary/5")}>
                {n.link ? (
                  <Link href={n.link} className="text-sm font-medium hover:underline">
                    {n.title}
                  </Link>
                ) : (
                  <p className="text-sm font-medium">{n.title}</p>
                )}
                {n.body ? <p className="text-xs text-muted-foreground">{n.body}</p> : null}
                <p className="mt-0.5 text-[11px] text-muted-foreground">{dateTime(n.created_at, locale)}</p>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (me.data === null) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [me.data, path, router]);

  // Use the language saved on the account the first time after sign-in.
  useEffect(() => {
    if (me.data && !window.localStorage.getItem("fsm.locale")) setLocale(me.data.locale);
  }, [me.data, setLocale]);

  if (me.isPending || me.data === null) {
    return (
      <div className="mx-auto w-full max-w-5xl p-6">
        <LoadingState rows={6} />
      </div>
    );
  }
  if (me.isError) {
    return (
      <div className="mx-auto w-full max-w-xl p-6">
        <p role="alert">{t("common.error")}</p>
        <Button className="mt-3" onClick={() => me.refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  const user = me.data;
  const allowed = rolesForPath(path);
  const forbidden = allowed !== null && !allowed.includes(user.role);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link rounded-md bg-primary px-3 py-2 text-primary-foreground">
        {t("skip")}
      </a>
      <DemoBanner />
      <div className="flex flex-1">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r bg-sidebar px-3 py-4 lg:flex">
          <Link href="/" className="mb-4 px-3">
            <Logo />
          </Link>
          <p className="mb-2 px-3 text-xs text-muted-foreground">{user.school?.name}</p>
          <NavList me={user} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("nav.menu")} onClick={() => setOpen(true)}>
              <Menu aria-hidden />
            </Button>
            <Link href="/" className="lg:hidden">
              <Logo className="text-sm" />
            </Link>
            <div className="ml-auto flex items-center gap-2">
              {user.is_demo ? <Pill tone="amber" className="hidden sm:inline-flex">{t("demo.readonly")}</Pill> : null}
              <LanguageSwitch />
              <Notifications />
              <Link
                href="/konto"
                className="hidden items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-muted sm:flex"
                title={t("nav.profile")}
              >
                <UserRound className="size-4" aria-hidden />
                <span className="max-w-40 truncate">{user.name}</span>
                <span className="text-xs text-muted-foreground">· {t(`role.${user.role}`)}</span>
              </Link>
              <Button variant="ghost" size="icon" onClick={logout} aria-label={t("nav.logout")} title={t("nav.logout")}>
                <LogOut aria-hidden />
              </Button>
            </div>
          </header>
          <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8" lang={locale}>
            {forbidden ? <ForbiddenState /> : children}
          </main>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              <Logo />
            </SheetTitle>
          </SheetHeader>
          <div className="px-3 pb-6">
            <p className="mb-2 px-3 text-xs text-muted-foreground">{user.school?.name}</p>
            <NavList me={user} onNavigate={() => setOpen(false)} />
            <div className="mt-4 border-t pt-4">
              <Link href="/konto" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted">
                <UserRound className="size-4" aria-hidden /> {t("nav.profile")}
              </Link>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
