import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Inbox } from "lucide-react";
import AppLoader from "@/components/AppLoader";
import InvitationResponse from "@/components/InvitationResponse";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function InvitationsPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading invitations..." />}>
      <InvitationsContent />
    </Suspense>
  );
}

async function InvitationsContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: invitations, error } = await supabase
    .from("activity_invitations")
    .select("id, activity_id, inviter_id, created_at")
    .eq("invitee_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const activityIds = [...new Set(invitations.map(({ activity_id }) => activity_id))];
  const inviterIds = [...new Set(invitations.map(({ inviter_id }) => inviter_id))];
  const [{ data: activities, error: activitiesError }, { data: inviters, error: invitersError }] =
    await Promise.all([
      activityIds.length
        ? supabase.from("activities").select("id, title, starts_at, timezone, city").in("id", activityIds)
        : Promise.resolve({ data: [], error: null }),
      inviterIds.length
        ? supabase.from("profiles").select("id, display_name, username").in("id", inviterIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

  if (activitiesError) throw activitiesError;
  if (invitersError) throw invitersError;

  const activityById = new Map(activities.map((activity) => [activity.id, activity]));
  const inviterById = new Map(inviters.map((inviter) => [inviter.id, inviter]));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-bold text-[#7c3aed]">People want you there</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Invitations</h1>
        <p className="mt-2 text-sm text-[#6b6880]">Accept an invite and join the plan.</p>
      </div>
      {invitations.length ? (
        <ul className="space-y-3">
          {invitations.map((invitation) => {
            const activity = activityById.get(invitation.activity_id);
            const inviter = inviterById.get(invitation.inviter_id);
            if (!activity) return null;
            return (
              <li key={invitation.id}>
                <Card>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#89859a]">
                        Invitation from {getMemberDisplayName(inviter, "a GetMates member")}
                      </p>
                      <Link href={`/activities/${activity.id}`} className="mt-1 block truncate text-lg font-extrabold hover:text-[#6d28d9]">
                        {activity.title}
                      </Link>
                      <p className="mt-2 flex items-center gap-2 text-sm text-[#6b6880]">
                        <CalendarDays className="size-4 text-[#7c3aed]" />
                        {formatActivityDate(activity.starts_at, activity.timezone)}
                        {activity.city ? ` · ${activity.city}` : ""}
                      </p>
                    </div>
                    <InvitationResponse invitationId={invitation.id} />
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center text-center">
            <Inbox className="size-10 text-[#a78bfa]" />
            <h2 className="mt-3 font-extrabold">No pending invitations</h2>
            <p className="mt-1 text-sm text-[#6b6880]">When someone invites you to a plan, it will appear here.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
