"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { homeFor, login } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

const DEMO_PASSWORD = "Demo-Fahrschule-2026";
const DEMO = [
  { email: "demo-inhaber@gruenpfeil.example", role: "owner" },
  { email: "demo-buero@gruenpfeil.example", role: "office" },
  { email: "demo-fahrlehrer@gruenpfeil.example", role: "instructor" },
  { email: "demo-schueler@gruenpfeil.example", role: "student" },
] as const;

/** Signs in and opens the start page of the role, or the page the visitor came for. */
export function useSignIn() {
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function signIn(email: string, password: string) {
    setError(null);
    setBusy(email);
    try {
      const me = await login(email, password);
      qc.setQueryData(["me"], me);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : homeFor(me.role));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("common.error"));
      setBusy(null);
    }
  }
  return { signIn, error, busy };
}

/** Signpost at a crossing: one arm per role, one click signs in. */
export function DemoSigns({ auth, level: Heading = "h2" }: { auth: ReturnType<typeof useSignIn>; level?: "h2" | "h3" }) {
  const { t } = useI18n();
  return (
    <section className="signmast" aria-labelledby="demo-title">
      <div className="mast-top">
        <Heading id="demo-title">{t("login.demo.title")}</Heading>
        <p>{t("login.demo.text")}</p>
      </div>
      <ul>
        {DEMO.map(({ email, role }) => (
          <li key={email}>
            <button type="button" className="arm" disabled={auth.busy !== null} onClick={() => void auth.signIn(email, DEMO_PASSWORD)}>
              <span>
                {t(`login.demo.${role}`)}
                <small>{t(`demo.${role}`)}</small>
              </span>
              {auth.busy === email && <Loader2 className="size-6 animate-spin" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
      {auth.error && <p role="alert" className="mast-error">{auth.error}</p>}
    </section>
  );
}
