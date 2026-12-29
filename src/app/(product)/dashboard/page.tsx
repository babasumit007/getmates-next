import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, Compass } from "lucide-react";
import AppLoader from "@/components/AppLoader";
import MyActivitiesTabs from "@/components/MyActivitiesTabs";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function DashboardPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading dashboard..." />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) redirect("/");

  const [
    { data: memberships, error: membershipsError },
    { data: createdActivities, error: createdError },
    { data: pendingInvites },
    { data: sentRequests },
  ] = await Promise.all([
    supabase
      .from("activity_members")
      .select("activity_id")
      .eq("user_id", user.id)
      .eq("status", "accepted"),
    supabase
      .from("activities")
      .select("id, title, starts_at, timezone, city, location_name, status, category")
      .eq("created_by", user.id)
      .order("starts_at", { ascending: false })
      .limit(24),
    supabase
      .from("activity_invitations")
      .select("id, activity_id, inviter_id")
      .eq("invitee_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase
      .from("activity_join_requests")
      .select("id, activity_id, status, created_at")
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  if (membershipsError) throw membershipsError;
  if (createdError) throw createdError;

  const joinedIds = [...new Set(memberships.map(({ activity_id }) => activity_id))];
  const inviteActivityIds = [...new Set((pendingInvites ?? []).map((i) => i.activity_id))];
  const requestActivityIds = [...new Set((sentRequests ?? []).map((r) => r.activity_id))];
  const inviterIds = [...new Set((pendingInvites ?? []).map((i) => i.inviter_id))];
  const relatedActivityIds = [...new Set([...joinedIds, ...inviteActivityIds, ...requestActivityIds])];

  const [{ data: relatedActivities }, { data: inviters }] = await Promise.all([
    relatedActivityIds.length
      ? supabase
          .from("activities")
          .select("id, title, starts_at, timezone, city, location_name, status, category")
          .in("id", relatedActivityIds)
          .order("starts_at")
      : Promise.resolve({ data: [] }),
    inviterIds.length
      ? supabase.from("profiles").select("id, display_name, username").in("id", inviterIds)
      : Promise.resolve({ data: [] }),
  ]);

  const activityById = new Map((relatedActivities ?? []).map((a) => [a.id, a]));
  const inviterById = new Map(
    (inviters ?? []).map((p) => [p.id, getMemberDisplayName(p, "A GetMates member")]),
  );
  const joinedSet = new Set(joinedIds);
  const joinedActivities = (relatedActivities ?? []).filter((a) => joinedSet.has(a.id));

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
            <h2 className="text-xl font-extrabold">My activities</h2>
            <p className="mt-1 text-sm text-[#6b6880]">Plans you created, joined, were invited to, or requested.</p>
          </div>
          <Link href="/activities" className="text-sm font-bold text-[#6d28d9] hover:underline">
            Find more
          </Link>
        </div>
        <MyActivitiesTabs
          created={createdActivities ?? []}
          joined={joinedActivities}
          pendingInvites={(pendingInvites ?? []).flatMap((inv) => {
            const act = activityById.get(inv.activity_id);
            if (!act) return [];
            return [
              {
                id: inv.id,
                activityId: act.id,
                activityTitle: act.title,
                inviterName: inviterById.get(inv.inviter_id) ?? "A GetMates member",
                startsAt: act.starts_at,
                timezone: act.timezone,
                city: act.city,
              },
            ];
          })}
          sentRequests={(sentRequests ?? []).flatMap((req) => {
            const act = activityById.get(req.activity_id);
            if (!act) return [];
            return [
              {
                id: req.id,
                activityId: act.id,
                activityTitle: act.title,
                status: req.status,
                createdAt: req.created_at,
              },
            ];
          })}
        />
      </section>
    </div>
  );
}
