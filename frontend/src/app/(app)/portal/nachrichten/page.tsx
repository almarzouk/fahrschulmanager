"use client";

import { PageHeader, LoadingState } from "@/components/app/states";
import { MessageThread } from "@/components/domain/messages";
import { useMe } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function PortalMessagesPage() {
  const { t } = useI18n();
  const me = useMe();
  return (
    <>
      <PageHeader title={t("messages.title")} />
      {me.data?.student_id ? <MessageThread studentId={me.data.student_id} asStudent /> : <LoadingState />}
    </>
  );
}
