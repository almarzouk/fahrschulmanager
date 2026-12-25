import {
  BarChart3, BookOpen, CalendarDays, Car, ClipboardCheck, Clock, CreditCard, FileText, GraduationCap,
  Inbox, LayoutDashboard, MessageSquare, Receipt, ScrollText, Settings, ShieldAlert, Sun, UserCog, Users, Wallet,
} from "lucide-react";
import type { MessageKey } from "@/lib/messages/de";
import type { Role } from "@/lib/types";

export interface NavItem {
  href: string;
  label: MessageKey;
  /** For the tab bar on phones, where long labels do not fit. */
  short?: MessageKey;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
  section?: MessageKey;
}

const OFFICE: Role[] = ["owner", "office"];

export const NAV: NavItem[] = [
  { href: "/buero", label: "nav.dashboard", icon: LayoutDashboard, roles: OFFICE, section: "nav.section.office" },
  { href: "/anmeldungen", label: "nav.enrollments", icon: Inbox, roles: OFFICE, section: "nav.section.office" },
  { href: "/schueler", label: "nav.students", icon: Users, roles: OFFICE, section: "nav.section.office" },
  { href: "/kalender", label: "nav.calendar", icon: CalendarDays, roles: OFFICE, section: "nav.section.office" },
  { href: "/theorie", label: "nav.theory", icon: BookOpen, roles: OFFICE, section: "nav.section.office" },
  { href: "/pruefungen", label: "nav.exams", icon: GraduationCap, roles: OFFICE, section: "nav.section.office" },
  { href: "/nachrichten", label: "nav.messages", icon: MessageSquare, roles: OFFICE, section: "nav.section.office" },
  { href: "/rechnungen", label: "nav.invoices", icon: Receipt, roles: OFFICE, section: "nav.section.finance" },
  { href: "/zahlungen", label: "nav.payments", icon: Wallet, roles: OFFICE, section: "nav.section.finance" },
  { href: "/mahnwesen", label: "nav.dunning", icon: ShieldAlert, roles: OFFICE, section: "nav.section.finance" },
  { href: "/personal", label: "nav.instructors", icon: UserCog, roles: OFFICE, section: "nav.section.resources" },
  { href: "/fahrzeuge", label: "nav.vehicles", icon: Car, roles: OFFICE, section: "nav.section.resources" },
  { href: "/kennzahlen", label: "nav.kpis", icon: BarChart3, roles: ["owner"], section: "nav.section.owner" },
  { href: "/einstellungen", label: "nav.settings", icon: Settings, roles: ["owner"], section: "nav.section.owner" },
  { href: "/protokoll", label: "nav.audit", icon: ScrollText, roles: ["owner"], section: "nav.section.owner" },

  { href: "/fahrlehrer", label: "nav.myday", icon: Sun, roles: ["instructor"] },
  { href: "/fahrlehrer/schueler", label: "nav.mystudents", icon: Users, roles: ["instructor"] },
  { href: "/fahrlehrer/arbeitszeiten", label: "nav.myhours", icon: Clock, roles: ["instructor"] },

  { href: "/portal", label: "nav.portal", icon: ClipboardCheck, roles: ["student"] },
  { href: "/portal/buchen", label: "nav.book", short: "nav.book.short", icon: CalendarDays, roles: ["student"] },
  { href: "/portal/termine", label: "nav.lessons", icon: Clock, roles: ["student"] },
  { href: "/portal/theorie", label: "nav.theory", icon: BookOpen, roles: ["student"] },
  { href: "/portal/konto", label: "nav.account", icon: CreditCard, roles: ["student"] },
  { href: "/portal/unterlagen", label: "nav.documents", icon: FileText, roles: ["student"] },
  { href: "/portal/nachrichten", label: "nav.messages", icon: MessageSquare, roles: ["student"] },
];

/** The four main places of each role, for the tab bar on phones. */
export const TABS: Record<Role, string[]> = {
  owner: ["/buero", "/kalender", "/schueler", "/kennzahlen"],
  office: ["/buero", "/kalender", "/schueler", "/nachrichten"],
  instructor: ["/fahrlehrer", "/fahrlehrer/schueler", "/fahrlehrer/arbeitszeiten"],
  student: ["/portal", "/portal/buchen", "/portal/termine", "/portal/theorie"],
};

/** Which roles may open a path. The API enforces the same on every request. */
export function rolesForPath(path: string): Role[] | null {
  if (path === "/konto") return ["owner", "office", "instructor", "student"];
  const match = NAV.filter((n) => path === n.href || path.startsWith(n.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
  return match ? match.roles : null;
}

export function isActive(path: string, href: string): boolean {
  if (href === "/fahrlehrer" || href === "/portal") return path === href;
  return path === href || path.startsWith(href + "/");
}
