"use client";

import { PageHeader, LoadingState } from "@/components/app/states";
import { AccountPanel } from "@/components/domain/account";
import { useMe } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function PortalAccountPage() {
  const { t } = useI18n();
  const me = useMe();
  return (
    <>
      <PageHeader title={t("nav.account")} />
      {me.data?.student_id ? <AccountPanel studentId={me.data.student_id} canPay /> : <LoadingState />}
    </>
  );
}
