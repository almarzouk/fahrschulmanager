"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AccountSummary, Lesson, Progress } from "@/lib/types";

export interface PortalOverview {
  student: { id: number; number: string; name: string; status: string; license_class: string; instructor: { id: number; name: string } | null; branch: string };
  progress: Progress;
  account: AccountSummary;
  next_lessons: Lesson[];
  rules: { cancel_deadline_hours: number; late_cancel_fee_percent: number; max_open_bookings: number; booking_horizon_days: number; min_lead_hours: number };
}

export function usePortal() {
  return useQuery({ queryKey: ["portal-overview"], queryFn: async () => (await api<{ data: PortalOverview }>("/portal/overview")).data });
}
