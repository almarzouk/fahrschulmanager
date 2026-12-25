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
import { DemoBanner, LanguageSwitch, Logo } from "./bits";
import { NAV, TABS, isActive, rolesForPath, type NavItem } from "./nav";
import { ForbiddenState, LoadingState } from "./states";

const itemsFor = (me: Me) => NAV.filter((n) => n.roles.includes(me.role));

/** The pages of a section; the current one is the direction sign. */
function PageRow({ items, path }: { items: NavItem[]; path: string }) {
  const { t } = useI18n();
  return (
    <ul className="flex flex-wrap items-center gap-x-1">
      {items.map((item) => {
        const active = isActive(path, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={active ? "signpost" : "inline-flex min-h-10 items-center rounded-md px-3.5 font-semibold text-foreground transition-colors hover:bg-muted"}
            >
              {t(item.label)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function MenuList({ me, onNavigate }: { me: Me; onNavigate: () => void }) {
  const { t } = useI18n();
  const path = usePathname();
  const items = itemsFor(me);
  return (
    <nav aria-label={t("nav.menu")}>
      <ul>
        {items.map((item, i) => {
          const active = isActive(path, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              {item.section && item.section !== items[i - 1]?.section ? <p className="mt-5 mb-1 text-sm font-semibold text-muted-foreground first:mt-0">{t(item.section)}</p> : null}
              <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 items-center gap-3 text-lg font-bold", active ? "signpost" : "rounded-md px-2 hover:bg-muted")}>
                <Icon className="size-5" aria-hidden />
                {t(item.label)}
              </Link>
            </li>
          );
        })}
      </ul>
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

/** The API names portal pages in English, the pages themselves have German addresses. */
const LINKS: Record<string, string> = { "/portal/messages": "/portal/nachrichten", "/portal/account": "/portal/konto", "/portal/lessons": "/portal/termine", "/portal/book": "/portal/buchen" };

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
          <Button variant="ghost" size="icon" className="relative hover:bg-foreground/10" aria-label={unread ? `${t("nav.notifications")}: ${unread > 9 ? "9+" : unread}` : t("nav.notifications")} />
        }
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 ? (
          <span className="absolute top-0 right-0 grid h-5 min-w-5 place-items-center rounded-[4px] bg-destructive px-1 text-xs font-bold text-white">{unread > 9 ? "9+" : unread}</span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0 shadow-2xl ring-0">
        <div className="flex min-h-13 items-center justify-between border-b px-4 py-2">
          <p className="text-lg font-extrabold">{t("nav.notifications")}</p>
          {unread > 0 ? (
            <Button variant="link" size="xs" onClick={() => markRead.mutate()}>
              {t("notifications.mark_read")}
            </Button>
          ) : null}
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {(q.data?.data ?? []).length === 0 ? (
            <li className="px-4 py-8 text-center text-muted-foreground">{t("notifications.empty")}</li>
          ) : (
            q.data!.data.map((n) => (
              <li key={n.id} className={cn("border-b px-4 py-3 last:border-0", !n.read_at && "bg-accent")}>
                {n.link ? (
                  <Link href={LINKS[n.link] ?? n.link} className="font-bold hover:underline">
                    {n.title}
                  </Link>
                ) : (
                  <p className="font-bold">{n.title}</p>
                )}
                {n.body ? <p className="text-sm">{n.body}</p> : null}
                <p className="mt-0.5 text-xs text-muted-foreground">{dateTime(n.created_at, locale)}</p>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** The header is a yellow direction sign: sections on the plate, pages of the section below. Phones get tabs at the bottom. */
function Header({ user, path, onMenu }: { user: Me; path: string; onMenu: () => void }) {
  const { t } = useI18n();
  const logout = useLogout();
  const items = itemsFor(user);
  const current = items.filter((i) => isActive(path, i.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const sections = [...new Set(items.map((i) => i.section).filter((s) => s !== undefined))];
  const section = current?.section ?? sections[0];
  return (
    <>
      <header className="sticky top-0 z-30 bg-sign text-ink">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 sm:px-6 lg:gap-3 xl:gap-6">
          <Link href="/" className="flex shrink-0">
            <Logo />
          </Link>
          {sections.length > 0 ? (
            <nav aria-label={t("nav.sections")} className="hidden self-stretch lg:block">
              <ul className="flex h-full items-center gap-1">
                {sections.map((s) => (
                  <li key={s}>
                    <Link
                      href={items.find((i) => i.section === s)!.href}
                      aria-current={s === section ? "true" : undefined}
                      className={cn("flex h-10 items-center rounded-md px-3 text-[1.1875rem] xl:px-4 font-extrabold transition-colors", s === section ? "bg-white shadow-[inset_0_0_0_2px_#1b1f24]" : "hover:bg-foreground/10")}
                    >
                      {t(s)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : (
            <p className="hidden text-lg font-semibold lg:block">{user.school?.name}</p>
          )}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <LanguageSwitch className="hidden sm:inline-flex" />
            <Notifications />
            <Link href="/konto" className="hidden min-h-10 items-center gap-2.5 rounded-md px-3 leading-tight hover:bg-foreground/10 md:flex">
              <UserRound className="size-5" aria-hidden />
              <span>
                <span className="block max-w-48 truncate text-sm font-bold">{user.name}</span>
                <span className="block text-xs">{t(`role.${user.role}`)}</span>
              </span>
            </Link>
            <Button variant="ghost" size="icon" className="hidden hover:bg-foreground/10 md:inline-flex" onClick={logout} aria-label={t("nav.logout")} title={t("nav.logout")}>
              <LogOut className="size-5" aria-hidden />
            </Button>
            <Button variant="ghost" size="icon" className="hover:bg-foreground/10 lg:hidden" aria-label={t("nav.menu")} onClick={onMenu}>
              <Menu className="size-6" aria-hidden />
            </Button>
          </div>
        </div>
        <div className="mx-1.5 h-[2.5px] rounded-full bg-foreground lg:-mt-1.5" aria-hidden />
        <div className="hidden h-1.5 lg:block" aria-hidden />
      </header>
      <div className="hidden bg-card lg:block">
        <nav aria-label={t("nav.menu")} className="mx-auto flex max-w-[90rem] items-center justify-between gap-6 px-3 py-1.5">
          <PageRow items={sections.length ? items.filter((i) => i.section === section) : items} path={path} />
          {sections.length ? <p className="shrink-0 px-3 text-sm font-semibold text-muted-foreground max-xl:hidden">{user.school?.name}</p> : null}
        </nav>
      </div>
    </>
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
      <div className="flex min-h-screen flex-col">
        <div className="h-16 bg-sign" />
        <div className="mx-auto w-full max-w-[90rem] p-6">
          <LoadingState rows={6} />
        </div>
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
  const tabs = TABS[user.role].map((href) => NAV.find((n) => n.href === href)!);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link signpost">
        {t("skip")}
      </a>
      <DemoBanner />
      <Header user={user} path={path} onMenu={() => setOpen(true)} />
      <main id="main" className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 pb-28 sm:px-6 lg:py-8 lg:pb-16" lang={locale}>
        {forbidden ? <ForbiddenState /> : children}
      </main>
      <nav aria-label={t("nav.tabs")} className="fixed inset-x-0 bottom-0 z-30 bg-card shadow-[0_-1px_0_var(--border)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((item) => {
            const active = isActive(path, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link href={item.href} aria-current={active ? "page" : undefined} className="flex flex-col items-center gap-0.5 px-1 pt-2 pb-1.5 text-xs font-bold">
                  <span className={cn("grid h-8 w-14 place-items-center rounded-md", active && "bg-sign shadow-[inset_0_0_0_2px_#1b1f24]")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{t(item.short ?? item.label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="gap-0 overflow-y-auto">
          <SheetHeader className="bg-sign p-5">
            <SheetTitle>{t("nav.menu")}</SheetTitle>
            <p className="font-semibold text-ink">{user.school?.name}</p>
          </SheetHeader>
          <div className="px-5 pt-4 pb-8">
            <MenuList me={user} onNavigate={() => setOpen(false)} />
            <div className="mt-6 grid gap-1 border-t pt-4">
              <Link href="/konto" onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-3 rounded-md px-2 text-lg font-bold hover:bg-muted">
                <UserRound className="size-5" aria-hidden /> {t("nav.profile")}
              </Link>
              <button type="button" onClick={logout} className="flex min-h-12 items-center gap-3 rounded-md px-2 text-left text-lg font-bold hover:bg-muted">
                <LogOut className="size-5" aria-hidden /> {t("nav.logout")}
              </button>
              <LanguageSwitch className="mt-2" />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
