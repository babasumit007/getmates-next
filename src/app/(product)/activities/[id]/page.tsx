import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, MapPin, Users } from "lucide-react";
import ActivityActions from "@/components/ActivityActions";
import InviteMemberForm from "@/components/InviteMemberForm";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default function ActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ActivityDetailFallback />}>
      <ActivityDetails params={params} />
    </Suspense>
  );
}

async function ActivityDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: activity, error } = await supabase
    .from("activities")
    .select("*")
    .eq("id", id)
    .single();
  if (error?.code === "PGRST116") notFound();
  if (error) throw error;

  const [{ data: members, error: membersError }, { data: host, error: hostError }, { data: ownMembership, error: ownMembershipError }] =
    await Promise.all([
      supabase
        .from("activity_members")
        .select("user_id, role, joined_at")
        .eq("activity_id", id)
        .eq("status", "accepted")
        .order("joined_at"),
      supabase
        .from("profiles")
        .select("id, display_name, username")
        .eq("id", activity.created_by)
        .single(),
      supabase
        .from("activity_members")
        .select("role, status")
        .eq("activity_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  if (membersError) throw membersError;
  if (hostError) throw hostError;
  if (ownMembershipError) throw ownMembershipError;

  const memberIds = [...new Set(members.map(({ user_id }) => user_id))];
  const { data: profiles, error: profilesError } = memberIds.length
    ? await supabase
        .from("profiles")
        .select("id, display_name, username")
        .in("id", memberIds)
    : { data: [], error: null };
  if (profilesError) throw profilesError;

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const participantCount = members.filter(({ role }) => role === "participant").length;
  const isFull =
    activity.max_participants !== null && participantCount >= activity.max_participants;
  const isHost = activity.created_by === user.id;
  const date = formatActivityDate(activity.starts_at, activity.timezone, "en", "full");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/activities" className="text-sm font-bold text-[#6d28d9] hover:underline">
        ← All activities
      </Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-[#7c3aed] via-[#ff5a5f] to-[#c7f464]" />
            <CardContent className="p-6 sm:p-8">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#f1edff] px-3 py-1 text-xs font-bold text-[#6d28d9]">
                  {activity.category}
                </span>
                {activity.visibility === "invite_only" && (
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                    Invite only
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{activity.title}</h1>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#6b6880]">
                {activity.description || "The host hasn’t added a description yet."}
              </p>
              <div className="mt-6 grid gap-3 border-t border-[#ece9f4] pt-5 sm:grid-cols-2">
                <DetailItem icon={<CalendarDays className="size-4" />} label="When" value={date} />
                <DetailItem
                  icon={<MapPin className="size-4" />}
                  label="Where"
                  value={[activity.location_name, activity.city].filter(Boolean).join(" · ") || "Location to be shared"}
                />
                <DetailItem
                  icon={<Users className="size-4" />}
                  label="People"
                  value={`${members.length} going${activity.max_participants ? ` · ${participantCount}/${activity.max_participants} participant spots` : ""}`}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <h2 className="text-lg font-extrabold">People going</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {members.map((member) => {
                  const profile = profilesById.get(member.user_id);
                  if (!profile) return null;
                  return (
                    <li key={member.user_id} className="flex items-center gap-3 rounded-xl bg-[#f7f6fb] p-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8defd] font-bold text-[#6d28d9]">
                        {profile.display_name.slice(0, 1).toLocaleUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">
                          {profile.display_name}{member.role === "organizer" ? " · Host" : ""}
                        </span>
                        {profile.username && <span className="block truncate text-xs text-[#6b6880]">@{profile.username}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#89859a]">Hosted by</p>
              <p className="mt-2 text-lg font-extrabold">{host.display_name}</p>
              {host.username && <p className="text-sm text-[#6b6880]">@{host.username}</p>}
              <div className="mt-5">
                <ActivityActions
                  activityId={activity.id}
                  userId={user.id}
                  status={activity.status}
                  visibility={activity.visibility}
                  currentMemberRole={ownMembership?.role ?? null}
                  currentMemberStatus={ownMembership?.status ?? null}
                  isFull={isFull}
                />
              </div>
            </CardContent>
          </Card>
          {isHost && activity.status === "published" && (
            <Card>
              <CardContent className="p-5">
                <h2 className="font-extrabold">Invite someone</h2>
                <p className="mt-1 mb-4 text-sm text-[#6b6880]">
                  Invite a member to join your activity.
                </p>
                <InviteMemberForm activityId={activity.id} userId={user.id} />
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex gap-3 rounded-xl bg-[#f7f6fb] p-3">
      <span className="mt-0.5 text-[#7c3aed]">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs text-[#89859a]">{label}</span>
        <span className="mt-0.5 block text-sm font-semibold">{value}</span>
      </span>
    </div>
  );
}

function ActivityDetailFallback() {
  return (
    <Card>
      <CardContent className="py-12 text-center text-sm text-[#6b6880]">
        Loading activity...
      </CardContent>
    </Card>
  );
}
