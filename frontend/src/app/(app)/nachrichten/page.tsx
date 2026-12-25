"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { PageHeader, QueryView } from "@/components/app/states";
import { StudentPicker } from "@/components/domain/book-dialog";
import { MessageThread } from "@/components/domain/messages";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

interface Thread {
  student: { id: number; name: string; number: string };
  last_message: string;
  last_at: string;
  direction: string;
  unread: number;
}

export default function MessagesPage() {
  const { t, locale } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const [newChat, setNewChat] = useState(false);
  const q = useQuery({ queryKey: ["message-threads"], queryFn: async () => (await api<{ data: Thread[] }>("/message-threads")).data, refetchInterval: 30_000 });
  return (
    <>
      <PageHeader title={t("messages.title")} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <div className="panel">
          <div className="border-b px-4 py-3">
            <button type="button" className="link min-h-9" onClick={() => setNewChat((v) => !v)}>
              + {t("common.student")}
            </button>
            {newChat ? (
              <div className="mt-2">
                <StudentPicker value={active} onChange={(id) => { if (id) { setActive(id); setNewChat(false); } }} />
              </div>
            ) : null}
          </div>
          <QueryView query={q} isEmpty={(d) => d.length === 0} emptyText={t("messages.empty")} rows={6}>
            {(threads) => (
              <ul className="max-h-[36rem] divide-y overflow-y-auto">
                {threads.map((th) => (
                  <li key={th.student.id}>
                    <button
                      type="button"
                      onClick={() => setActive(th.student.id)}
                      aria-current={active === th.student.id ? "true" : undefined}
                      className={cn("w-full px-4 py-3 text-left hover:bg-muted", active === th.student.id && "bg-sign hover:bg-sign [&_.text-muted-foreground]:text-foreground")}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-lg leading-tight font-bold">{th.student.name}</span>
                        {th.unread ? <span className="grid h-6 min-w-6 place-items-center rounded-[4px] bg-destructive px-1.5 text-sm font-bold text-white">{th.unread}</span> : null}
                      </span>
                      <span className="line-clamp-1 text-muted-foreground">{th.last_message}</span>
                      <span className="text-xs text-muted-foreground">{dateTime(th.last_at, locale)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </QueryView>
        </div>
        {active ? (
          <MessageThread key={active} studentId={active} />
        ) : (
          <div className="grid min-h-[24rem] place-items-center max-lg:hidden"><p className="signpost signpost-back min-h-16 !pr-3 !pl-2 text-xl font-extrabold">{t("messages.choose")}</p></div>
        )}
      </div>
    </>
  );
}
