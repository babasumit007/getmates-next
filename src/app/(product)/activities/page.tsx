import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import ActivityCard from "@/components/ActivityCard";
import ActivityFilterForm from "@/components/ActivityFilterForm";
import AppLoader from "@/components/AppLoader";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activityCategories } from "@/lib/validation";

type SearchValue = string | string[] | undefined;
type SearchParams = Promise<{
  q?: SearchValue;
  city?: SearchValue;
  category?: SearchValue;
  date?: SearchValue;
}>;

export default function ActivitiesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ActivityListFallback />}>
      <ActivityList searchParams={searchParams} />
    </Suspense>
  );
}

async function ActivityList({ searchParams }: { searchParams: SearchParams }) {
  const search = await searchParams;
  const t = await getTranslations("Activities");
  const value = (input: SearchValue) => (Array.isArray(input) ? input[0] : input) ?? "";
  const rawDate = value(search.date).trim();
  const filters = {
    q: value(search.q).trim().replace(/[%_*]/g, "").slice(0, 80),
    city: value(search.city).trim().replace(/[%_*]/g, "").slice(0, 80),
    category: value(search.category).slice(0, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "",
  };
  const supabase = await createSupabaseServerClient();
  await connection();

  let query = supabase
    .from("activities")
    .select("*")
    .eq("status", "published")
    .eq("visibility", "public")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(100);

  if (filters.city) query = query.ilike("city", `%${filters.city}%`);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.date) {
    query = query
      .gte("starts_at", `${filters.date}T00:00:00.000Z`)
      .lte("starts_at", `${filters.date}T23:59:59.999Z`);
  }

  const [{ data: fetchedActivities, error }, { data: categoryRows }] = await Promise.all([
    query,
    supabase.from("categories").select("name").eq("is_active", true).order("sort_order"),
  ]);
  if (error) throw error;

  const categories =
    categoryRows && categoryRows.length > 0
      ? categoryRows.map((c) => c.name)
      : [...activityCategories];

  const activities = fetchedActivities.filter((activity) => {
    if (!filters.q) return true;
    return `${activity.title} ${activity.description ?? ""} ${activity.city ?? ""}`
      .toLocaleLowerCase()
      .includes(filters.q.toLocaleLowerCase());
  });

  const ids = activities.map(({ id }) => id);
  const { data: members, error: membersError } = ids.length
    ? await supabase
        .from("activity_members")
        .select("activity_id, role")
        .in("activity_id", ids)
        .eq("status", "accepted")
    : { data: [], error: null };

  if (membersError) throw membersError;

  const counts = new Map<string, number>();
  const participantCounts = new Map<string, number>();
  for (const member of members) {
    counts.set(member.activity_id, (counts.get(member.activity_id) ?? 0) + 1);
    if (member.role === "participant") {
      participantCounts.set(member.activity_id, (participantCounts.get(member.activity_id) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#7c3aed]">Made for shared moments</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{t("discoverTitle")}</h1>
          <p className="mt-2 text-sm text-[#6b6880]">{t("discoverDescription")}</p>
        </div>
        <Link
          href="/activities/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#6d28d9]"
        >
          <Plus className="size-4" />
          {t("createAction")}
        </Link>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <ActivityFilterForm filters={filters} categories={categories} />
        </CardContent>
      </Card>

      {activities.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {activities.map((activity) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              memberCount={counts.get(activity.id) ?? 0}
              participantCount={participantCounts.get(activity.id) ?? 0}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-[#f1edff] text-[#7c3aed]">
              <Plus className="size-6" />
            </div>
            <h2 className="mt-4 text-lg font-extrabold">{t("noResults")}</h2>
            <p className="mt-1 max-w-sm text-sm text-[#6b6880]">{t("discoverDescription")}</p>
            <Link href="/activities/create" className="mt-4 text-sm font-bold text-[#6d28d9]">
              Create an activity
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ActivityListFallback() {
  return <AppLoader label="Loading activities..." />;
}
