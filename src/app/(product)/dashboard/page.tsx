import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, Compass, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }
  if (!user) redirect("/");

  const { data: memberships, error: membershipsError } = await supabase
    .from("activity_members")
    .select("activity_id")
    .eq("user_id", user.id)
    .eq("status", "accepted");

  if (membershipsError) {
    throw membershipsError;
  }

  const activityIds = [...new Set(memberships.map(({ activity_id }) => activity_id))];
  const { data: activities, error: activitiesError } = activityIds.length
    ? await supabase
        .from("activities")
        .select("id, title, starts_at, timezone, city, location_name, status")
        .in("id", activityIds)
        .gte("starts_at", new Date().toISOString())
        .eq("status", "published")
        .order("starts_at")
        .limit(4)
    : { data: [], error: null };

  if (activitiesError) {
    throw activitiesError;
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-[#211d3d] via-[#34225b] to-[#7c3aed] p-6 text-white sm:p-9">
        <p className="text-sm font-bold text-[#c7f464]">Your next great story starts here</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">
          Good plans are better together.
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-white/75">
          Find your people, try something new, and make the most of your free time.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/activities"
            className="inline-flex items-center gap-2 rounded-xl bg-[#c7f464] px-4 py-2.5 text-sm font-bold text-[#17152b]"
          >
            <Compass className="size-4" />
            Explore activities
          </Link>
          <Link
            href="/activities/create"
            className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-bold text-white"
          >
            <CalendarPlus className="size-4" />
            Create a plan
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold">Your upcoming plans</h2>
            <p className="mt-1 text-sm text-[#6b6880]">Activities you’ve joined, all in one place.</p>
          </div>
          <Link href="/activities" className="text-sm font-bold text-[#6d28d9] hover:underline">
            Find more
          </Link>
        </div>
        {activities.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {activities.map((activity) => (
              <Link key={activity.id} href={`/activities/${activity.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardContent className="p-4">
                    <p className="text-sm font-bold">{activity.title}</p>
                    <p className="mt-2 text-xs text-[#6b6880]">
                      {formatActivityDate(activity.starts_at, activity.timezone)}
                    </p>
                    <p className="mt-2 flex items-center gap-1 text-xs text-[#6b6880]">
                      <MapPin className="size-3.5" />
                      {[activity.location_name, activity.city].filter(Boolean).join(" · ") || "Location to be shared"}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center py-10 text-center">
              <Users aria-hidden="true" className="size-9 text-[#a78bfa]" />
              <h3 className="mt-3 font-bold">Your calendar is open</h3>
              <p className="mt-1 max-w-md text-sm text-[#6b6880]">
                Join an activity and it will show up here.
              </p>
              <Link href="/activities" className="mt-4 text-sm font-bold text-[#6d28d9]">
                Browse activities
              </Link>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
