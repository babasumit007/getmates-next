import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Plus, Search, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SearchValue = string | string[] | undefined;
type SearchParams = Promise<{ q?: SearchValue }>;

export default function GroupsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<GroupsFallback />}>
      <GroupList searchParams={searchParams} />
    </Suspense>
  );
}

async function GroupList({ searchParams }: { searchParams: SearchParams }) {
  const search = await searchParams;
  const rawQuery = Array.isArray(search.q) ? search.q[0] : search.q;
  const query = (rawQuery ?? "").trim().replace(/[%_*]/g, "").slice(0, 80);
  const t = await getTranslations("Groups");
  const supabase = await createSupabaseServerClient();
  let groupsQuery = supabase
    .from("groups")
    .select("id, name, description, is_active")
    .order("created_at", { ascending: false })
    .limit(100);

  if (query) groupsQuery = groupsQuery.ilike("name", `%${query}%`);

  const { data: groups, error } = await groupsQuery;
  if (error) throw error;

  const groupIds = groups.map(({ id }) => id);
  const { data: members, error: membersError } = groupIds.length
    ? await supabase
        .from("group_members")
        .select("group_id, status")
        .in("group_id", groupIds)
        .eq("status", "active")
    : { data: [], error: null };

  if (membersError) throw membersError;

  const memberCounts = new Map<string, number>();
  for (const member of members) {
    memberCounts.set(member.group_id, (memberCounts.get(member.group_id) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#7c3aed]">Squad up</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{t("discoverTitle")}</h1>
          <p className="mt-2 text-sm text-[#6b6880]">{t("discoverDescription")}</p>
        </div>
        <Link
          href="/groups/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#c7f464] px-4 py-2.5 text-sm font-bold text-[#17152b] hover:bg-[#b8e84c]"
        >
          <Plus aria-hidden="true" className="size-4" />
          {t("createAction")}
        </Link>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form action="/groups" className="flex gap-2">
            <label className="relative flex-1">
              <span className="sr-only">{t("searchPlaceholder")}</span>
              <Search
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6b6880]"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                maxLength={80}
                placeholder={t("searchPlaceholder")}
                className="h-11 w-full rounded-xl border border-[#e5e2ed] bg-white pl-10 pr-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
              />
            </label>
            <button
              type="submit"
              className="rounded-xl bg-[#7c3aed] px-4 text-sm font-bold text-white hover:bg-[#6d28d9]"
            >
              {t("searchAction")}
            </button>
          </form>
        </CardContent>
      </Card>

      {groups.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => (
            <Link key={group.id} href={`/groups/${group.id}`} className="group">
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#f1edff] text-lg font-black text-[#6d28d9]">
                      {group.name.charAt(0).toUpperCase()}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        group.is_active
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-[#f7f6fb] text-[#6b6880]"
                      }`}
                    >
                      {group.is_active ? t("activeStatus") : t("gatheringStatus")}
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-extrabold group-hover:text-[#6d28d9]">
                    {group.name}
                  </h2>
                  <p className="mt-2 line-clamp-3 min-h-12 text-sm leading-6 text-[#6b6880]">
                    {group.description || t("discoverDescription")}
                  </p>
                  <div className="mt-auto flex items-center justify-between border-t border-[#ece9f4] pt-4 text-xs font-bold text-[#6d28d9]">
                    <span className="flex items-center gap-1.5">
                      <Users aria-hidden="true" className="size-4" />
                      {t("memberCount", { count: memberCounts.get(group.id) ?? 0 })}
                    </span>
                    <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#f1edff] text-[#7c3aed]">
              <Users aria-hidden="true" className="size-6" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold">{t("emptyTitle")}</h2>
            <p className="mt-1 max-w-sm text-sm text-[#6b6880]">
              {query ? t("emptyDescription") : t("emptyDefault")}
            </p>
            <Link href="/groups/create" className="mt-4 text-sm font-bold text-[#6d28d9]">
              {t("createFirst")}
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function GroupsFallback() {
  return (
    <Card>
      <CardContent className="py-12 text-center text-sm text-[#6b6880]">
        Loading groups...
      </CardContent>
    </Card>
  );
}
