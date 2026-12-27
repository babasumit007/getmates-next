import Link from "next/link";
import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: group, error }, { data: members, error: membersError }] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, description, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("group_members")
      .select("group_id, status")
      .eq("group_id", id)
      .eq("status", "active"),
  ]);

  if (error) throw error;
  if (membersError) throw membersError;
  if (!group) notFound();

  const t = await getTranslations("Groups");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/groups" className="text-sm font-bold text-[#6d28d9] hover:underline">
        ← {t("allGroups")}
      </Link>
      <Card className="overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#7c3aed] via-[#ff5a5f] to-[#c7f464]" />
        <CardContent className="p-6 sm:p-8">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
              group.is_active
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[#f7f6fb] text-[#6b6880]"
            }`}
          >
            {group.is_active ? t("activeStatus") : t("gatheringStatus")}
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">{group.name}</h1>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#6b6880]">
            {group.description || t("discoverDescription")}
          </p>
          <div className="mt-6 flex items-center gap-2 border-t border-[#ece9f4] pt-5 text-sm font-semibold text-[#6b6880]">
            <Users aria-hidden="true" className="size-4 text-[#7c3aed]" />
            {t("memberCount", { count: members.length })}
          </div>
          {!group.is_active && (
            <p className="mt-4 rounded-xl bg-[#f7f6fb] px-4 py-3 text-sm text-[#6b6880]">
              {t("activationHint")}
            </p>
          )}
        </CardContent>
      </Card>
      <Link
        href="/groups/create"
        className="inline-flex items-center rounded-xl bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6d28d9]"
      >
        {t("createAnother")}
      </Link>
    </div>
  );
}
