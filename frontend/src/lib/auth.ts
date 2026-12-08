"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, ensureCsrf } from "./api";
import type { Me, Meta, Role } from "./types";

export function useMe() {
  return useQuery<Me | null>({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api<{ data: Me }>("/me")).data;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}

export function useMeta(enabled = true) {
  return useQuery<Meta>({
    queryKey: ["meta"],
    queryFn: async () => (await api<{ data: Meta }>("/meta")).data,
    staleTime: 10 * 60_000,
    enabled,
  });
}

export async function login(email: string, password: string): Promise<Me> {
  await ensureCsrf(true);
  const res = await api<{ data: Me }>("/auth/login", { method: "POST", json: { email, password } });
  await ensureCsrf(true); // the session was regenerated
  return res.data;
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      qc.clear();
      window.location.assign("/login"); // full reload drops all cached data of the old session
    }
  };
}

export function homeFor(role: Role): string {
  switch (role) {
    case "instructor":
      return "/fahrlehrer";
    case "student":
      return "/portal";
    default:
      return "/buero";
  }
}
