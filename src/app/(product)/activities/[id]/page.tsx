import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, MapPin, Sparkles, Users } from "lucide-react";
import ActivityActions from "@/components/ActivityActions";
import ActivityDiscussion from "@/components/ActivityDiscussion";
import ActivityJoinRequests from "@/components/ActivityJoinRequests";
import ActivityMergeCard from "@/components/ActivityMergeCard";
import AppLoader from "@/components/AppLoader";
import InviteMemberForm from "@/components/InviteMemberForm";
import MemberAvatar from "@/components/MemberAvatar";
import ParticipantAttendanceRatings from "@/components/ParticipantAttendanceRatings";
import ReportBlockModal from "@/components/ReportBlockModal";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import { scoreSimilarActivities } from "@/lib/matching";
import { getMemberDisplayName } from "@/lib/profile";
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

  const isHost = activity.created_by === user.id;

  const [
    { data: members, error: membersError },
    { data: host, error: hostError },
    { data: ownMembership, error: ownMembershipError },
    { data: ownRequest },
    { data: pendingRequests },
    { data: myRatings },
    { data: mergeTargets },
    { data: similarCandidates },
  ] = await Promise.all([
    supabase
      .from("activity_members")
      .select("user_id, role, attendance_status, joined_at")
      .eq("activity_id", id)
      .eq("status", "accepted")
      .order("joined_at"),
    supabase
      .from("profiles")
      .select("id, display_name, username, avatar_url")
      .eq("id", activity.created_by)
      .single(),
    supabase
      .from("activity_members")
      .select("role, status, attendance_status")
      .eq("activity_id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("activity_join_requests")
      .select("id")
      .eq("activity_id", id)
      .eq("requester_id", user.id)
      .eq("status", "pending")
      .maybeSingle(),
    isHost
      ? supabase
          .from("activity_join_requests")
          .select("id, requester_id, message")
          .eq("activity_id", id)
          .eq("status", "pending")
          .order("created_at")
      : Promise.resolve({ data: [] }),
    supabase
      .from("ratings")
      .select("ratee_id")
      .eq("activity_id", id)
      .eq("rater_id", user.id),
    isHost && activity.status === "published"
      ? supabase
          .from("activities")
          .select("id, title")
          .eq("created_by", user.id)
          .eq("status", "published")
          .neq("id", id)
          .order("starts_at")
          .limit(20)
      : Promise.resolve({ data: [] }),
    supabase
      .from("activities")
      .select("id, title, category, starts_at, timezone, city, location_name")
      .eq("status", "published")
      .eq("category", activity.category)
      .neq("id", id)
      .limit(30),
  ]);

  if (membersError) throw membersError;
  if (hostError) throw hostError;
  if (ownMembershipError) throw ownMembershipError;

  const profileIds = [
    ...new Set([
      ...members.map(({ user_id }) => user_id),
      ...(pendingRequests ?? []).map(({ requester_id }) => requester_id),
    ]),
  ];
  const { data: profiles, error: profilesError } = profileIds.length
    ? await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", profileIds)
    : { data: [], error: null };
  if (profilesError) throw profilesError;

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const ratedByMeSet = new Set((myRatings ?? []).map((r) => r.ratee_id));
  const participantCount = members.filter(({ role }) => role === "participant").length;
  const isFull =
    activity.max_participants !== null && participantCount >= activity.max_participants;
  const isParticipant = isHost || ownMembership?.status === "accepted";
  const isTerminal =
    activity.status === "cancelled" ||
    activity.status === "completed" ||
    activity.status === "merged";
  const date = formatActivityDate(activity.starts_at, activity.timezone, "en", "full");
  const similarMatches = scoreSimilarActivities(activity, similarCandidates ?? [], 3);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/activities" className="text-sm font-bold text-[#6d28d9] hover:underline">
          ← All activities
        </Link>
        {!isHost && (
          <ReportBlockModal
            targetType="activity"
            targetId={activity.id}
            targetLabel={activity.title}
          />
        )}
      </div>

      {activity.status === "merged" && activity.merged_into_id && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          This plan was merged into another activity.{" "}
          <Link href={`/activities/${activity.merged_into_id}`} className="font-bold underline">
            Open merged activity →
          </Link>
        </div>
      )}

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
                {activity.visibility === "group_only" && (
                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">
                    Group only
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
                  value={
                    [activity.location_name, activity.city].filter(Boolean).join(" · ") ||
                    "Location to be shared"
                  }
                />
                <DetailItem
                  icon={<Users className="size-4" />}
                  label="People"
                  value={`${members.length} going${activity.min_participants ? ` · min ${activity.min_participants}` : ""}${activity.max_participants ? ` · ${participantCount}/${activity.max_participants} participant spots` : ""}`}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <h2 className="mb-4 text-lg font-extrabold">People going</h2>
              <ParticipantAttendanceRatings
                activityId={activity.id}
                activityStatus={activity.status}
                currentUserId={user.id}
                isHost={isHost}
                currentUserAttended={ownMembership?.attendance_status === "attended"}
                participants={members.map((member) => {
                  const profile = profilesById.get(member.user_id);
                  return {
                    userId: member.user_id,
                    displayName: getMemberDisplayName(profile),
                    username: profile?.username ?? null,
                    avatarUrl: profile?.avatar_url ?? null,
                    role: member.role,
                    attendanceStatus: member.attendance_status,
                    alreadyRatedByMe: ratedByMeSet.has(member.user_id),
                  };
                })}
              />
            </CardContent>
          </Card>

          {isParticipant && (
            <ActivityDiscussion
              activityId={activity.id}
              currentUserId={user.id}
              canPost={activity.status === "published"}
              isTerminal={isTerminal}
            />
          )}

          {similarMatches.length > 0 && (
            <Card>
              <CardContent className="space-y-3 p-6">
                <div className="flex items-center gap-2">
                  <Sparkles aria-hidden="true" className="size-4 text-[#7c3aed]" />
                  <h2 className="text-lg font-extrabold">Similar plans nearby</h2>
                </div>
                <ul className="grid gap-3 sm:grid-cols-3">
                  {similarMatches.map((match) => (
                    <li key={match.id}>
                      <Link
                        href={`/activities/${match.id}`}
                        className="block rounded-xl bg-[#f7f6fb] p-3.5 hover:bg-[#f1edff]"
                      >
                        <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#6d28d9]">
                          {match.label}
                        </span>
                        <p className="mt-2 truncate text-sm font-bold">{match.title}</p>
                        <p className="mt-1 text-xs text-[#6b6880]">
                          {formatActivityDate(match.starts_at, match.timezone)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="space-y-5">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#89859a]">Hosted by</p>
              <Link href={`/members/${host.id}`} className="mt-2.5 flex items-center gap-3 hover:text-[#6d28d9]">
                <MemberAvatar
                  name={getMemberDisplayName(host)}
                  avatarUrl={host.avatar_url}
                  size="lg"
                />
                <span className="min-w-0">
                  <span className="block truncate text-lg font-extrabold">
                    {getMemberDisplayName(host)}
                  </span>
                  {host.display_name?.trim() && host.username && (
                    <span className="block truncate text-sm text-[#6b6880]">@{host.username}</span>
                  )}
                </span>
              </Link>
              <div className="mt-5">
                <ActivityActions
                  activityId={activity.id}
                  userId={user.id}
                  status={activity.status}
                  visibility={activity.visibility}
                  currentMemberRole={ownMembership?.role ?? null}
                  currentMemberStatus={ownMembership?.status ?? null}
                  isFull={isFull}
                  hasPendingJoinRequest={Boolean(ownRequest)}
                />
              </div>
            </CardContent>
          </Card>

          {isHost && (pendingRequests ?? []).length > 0 && (
            <Card>
              <CardContent className="p-5">
                <ActivityJoinRequests
                  requests={(pendingRequests ?? []).map((req) => ({
                    id: req.id,
                    requester_id: req.requester_id,
                    requesterName: getMemberDisplayName(profilesById.get(req.requester_id)),
                    requesterAvatarUrl: profilesById.get(req.requester_id)?.avatar_url ?? null,
                    message: req.message,
                  }))}
                />
              </CardContent>
            </Card>
          )}

          {isHost && activity.status === "published" && (
            <>
              <Card>
                <CardContent className="p-5">
                  <h2 className="font-extrabold">Invite someone</h2>
                  <p className="mt-1 mb-4 text-sm text-[#6b6880]">
                    Invite a member to join your activity.
                  </p>
                  <InviteMemberForm activityId={activity.id} userId={user.id} />
                </CardContent>
              </Card>
              <ActivityMergeCard
                sourceActivityId={activity.id}
                targets={mergeTargets ?? []}
              />
            </>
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
  return <AppLoader label="Loading activity..." />;
}
