"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QueryView } from "@/components/app/states";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { toastError } from "@/lib/form-errors";
import { useI18n } from "@/lib/i18n";

interface Msg {
  id: number;
  body: string;
  direction: "to_student" | "to_office";
  sender: string | null;
  created_at: string;
}

export function MessageThread({ studentId, asStudent = false }: { studentId: number; asStudent?: boolean }) {
  const { t, locale } = useI18n();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const q = useQuery({
    queryKey: ["messages", studentId],
    queryFn: async () => (await api<{ data: Msg[] }>(`/students/${studentId}/messages`)).data,
    refetchInterval: 30_000,
  });
  const send = useMutation({
    mutationFn: () => api(`/students/${studentId}/messages`, { method: "POST", json: { body } }),
    onSuccess: () => {
      setBody("");
      qc.invalidateQueries({ queryKey: ["messages", studentId] });
      qc.invalidateQueries({ queryKey: ["message-threads"] });
    },
    onError: (e) => toastError(e, t("common.error")),
  });
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [q.data?.length]);

  const mine = asStudent ? "to_office" : "to_student";
  return (
    <div className="flex h-full min-h-[24rem] flex-col rounded-xl border bg-card">
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("messages.empty")} rows={3}>
          {(msgs) => (
            <>
              {msgs.map((m) => (
                <div key={m.id} className={cn("flex", m.direction === mine ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[80%] rounded-2xl px-3 py-2 text-sm", m.direction === mine ? "bg-primary text-primary-foreground" : "bg-muted")}>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    <p className={cn("mt-1 text-[11px]", m.direction === mine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                      {m.direction === "to_student" && asStudent ? t("messages.office") : m.sender} · {dateTime(m.created_at, locale)}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </>
          )}
        </QueryView>
      </div>
      <form
        className="flex gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) send.mutate();
        }}
      >
        <label htmlFor={`msg-${studentId}`} className="sr-only">
          {t("messages.placeholder")}
        </label>
        <Textarea
          id={`msg-${studentId}`}
          rows={2}
          value={body}
          maxLength={2000}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("messages.placeholder")}
          className="min-h-0 flex-1 resize-none"
        />
        <Button type="submit" disabled={!body.trim() || send.isPending} className="self-end">
          <Send aria-hidden /> {t("messages.send")}
        </Button>
      </form>
    </div>
  );
}
