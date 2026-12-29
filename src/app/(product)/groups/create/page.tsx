import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import AppLoader from "@/components/AppLoader";
import CreateGroupForm from "@/components/CreateGroupForm";

export default function CreateGroupPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading form..." />}>
      <CreateGroupContent />
    </Suspense>
  );
}

async function CreateGroupContent() {
  const t = await getTranslations("Groups");

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <Link href="/groups" className="text-sm font-bold text-[#6d28d9] hover:underline">
        ← {t("allGroups")}
      </Link>
      <p className="pt-3 text-sm font-bold text-[#7c3aed]">Squad hub</p>
      <h1 className="text-3xl font-black tracking-tight">{t("createTitle")}</h1>
      <p className="mb-6 text-sm text-[#6b6880]">{t("createDescription")}</p>
      <CreateGroupForm />
    </div>
  );
}
