import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { CalendarDays, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import AppLoader from "@/components/AppLoader";
import {
  GroupEditForm,
  GroupInviteMember,
  GroupMemberList,
  GroupMembershipButton,
  GroupPendingRequests,
} from "@/components/GroupControls";
import GroupProposals from "@/components/GroupProposals";
import ReportBlockModal from "@/components/ReportBlockModal";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { activityCategories } from "@/lib/validation";

export default function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AppLoader label="Loading group..." />}>
      <GroupDetails params={params} />
    </Suspense>
  );
}

async function GroupDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  await connection();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const [
    { data: group, error },
    { data: members, error: membersError },
    { data: ownPendingRequest },
    { data: groupActivities },
    { data: categoryRows },
  ] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, description, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("group_members")
      .select("group_id, user_id, role, status, joined_at")
      .eq("group_id", id)
      .eq("status", "active")
      .order("joined_at"),
    supabase
      .from("group_join_requests")
      .select("id")
      .eq("group_id", id)
      .eq("requester_id", user.id)
      .eq("status", "pending")
      .maybeSingle(),
    supabase
      .from("activities")
      .select("id, title, starts_at, timezone, city, category")
      .eq("group_id", id)
      .eq("status", "published")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(10),
    supabase.from("categories").select("name").eq("is_active", true).order("sort_order"),
  ]);

  if (error) throw error;
  if (membersError) throw membersError;
  if (!group) notFound();

  const currentMember = members.find((m) => m.user_id === user.id);
  const isMember = Boolean(currentMember);
  const isAdmin = currentMember?.role === "admin";
  const activeAdminCount = members.filter((m) => m.role === "admin").length;
  const isOnlyAdmin = isAdmin && activeAdminCount <= 1;

  const [{ data: pendingRequests }, { data: proposals }] = await Promise.all([
    isAdmin
      ? supabase
          .from("group_join_requests")
          .select("id, requester_id")
          .eq("group_id", id)
          .eq("status", "pending")
          .order("created_at")
      : Promise.resolve({ data: [] }),
    isMember
      ? supabase
          .from("activity_proposals")
          .select("id, title, description, category, starts_at, timezone, location_name, city, min_participants, status, activity_id")
          .eq("group_id", id)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
  ]);

  const proposalIds = (proposals ?? []).map((p) => p.id);
  const { data: interests } = proposalIds.length
    ? await supabase
        .from("proposal_interests")
        .select("proposal_id, user_id")
        .in("proposal_id", proposalIds)
    : { data: [] };

  const profileIds = [
    ...new Set([
      ...members.map((m) => m.user_id),
      ...(pendingRequests ?? []).map((r) => r.requester_id),
    ]),
  ];
  const { data: profiles } = profileIds.length
    ? await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", profileIds)
    : { data: [] };
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const interestCounts = new Map<string, number>();
  const userInterestedSet = new Set<string>();
  for (const row of interests ?? []) {
    interestCounts.set(row.proposal_id, (interestCounts.get(row.proposal_id) ?? 0) + 1);
    if (row.user_id === user.id) userInterestedSet.add(row.proposal_id);
  }

  const categories =
    categoryRows && categoryRows.length > 0
      ? categoryRows.map((c) => c.name)
      : [...activityCategories];

  const t = await getTranslations("Groups");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/groups" className="text-sm font-bold text-[#6d28d9] hover:underline">
          ← {t("allGroups")}
        </Link>
        {!isAdmin && (
          <ReportBlockModal targetType="group" targetId={group.id} targetLabel={group.name} />
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="h-2 bg-gradient-to-r from-[#7c3aed] via-[#ff5a5f] to-[#c7f464]" />
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                    group.is_active
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-[#f7f6fb] text-[#6b6880]"
                  }`}
                >
                  {group.is_active ? t("activeStatus") : t("gatheringStatus")}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <GroupEditForm
                      groupId={group.id}
                      initialName={group.name}
                      initialDescription={group.description ?? ""}
                    />
                  )}
                  <GroupMembershipButton
                    groupId={group.id}
                    isMember={isMember}
                    hasPendingRequest={Boolean(ownPendingRequest)}
                    isOnlyAdmin={isOnlyAdmin}
                    otherMembers={members
                      .filter((m) => m.user_id !== user.id)
                      .map((m) => ({
                        userId: m.user_id,
                        displayName: getMemberDisplayName(profileMap.get(m.user_id)),
                      }))}
                  />
                </div>
              </div>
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

          <Card>
            <CardContent className="p-6">
              <GroupMemberList
                groupId={group.id}
                currentUserId={user.id}
                isAdmin={isAdmin}
                members={members.map((m) => ({
                  userId: m.user_id,
                  role: m.role,
                  displayName: getMemberDisplayName(profileMap.get(m.user_id)),
                  username: profileMap.get(m.user_id)?.username ?? null,
                  avatarUrl: profileMap.get(m.user_id)?.avatar_url ?? null,
                }))}
              />
            </CardContent>
          </Card>

          {isMember && (
            <GroupProposals
              groupId={group.id}
              isAdmin={isAdmin}
              categories={categories}
              proposals={(proposals ?? []).map((p) => ({
                ...p,
                interestCount: interestCounts.get(p.id) ?? 0,
                userInterested: userInterestedSet.has(p.id),
              }))}
            />
          )}
        </div>

        <aside className="space-y-5">
          {isAdmin && (pendingRequests ?? []).length > 0 && (
            <Card>
              <CardContent className="p-5">
                <GroupPendingRequests
                  requests={(pendingRequests ?? []).map((req) => ({
                    id: req.id,
                    requesterId: req.requester_id,
                    requesterName: getMemberDisplayName(profileMap.get(req.requester_id)),
                    requesterAvatarUrl: profileMap.get(req.requester_id)?.avatar_url ?? null,
                  }))}
                />
              </CardContent>
            </Card>
          )}

          {isMember && (
            <Card>
              <CardContent className="p-5">
                <GroupInviteMember groupId={group.id} currentUserId={user.id} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-extrabold">Upcoming group activities</h2>
              {(groupActivities ?? []).length ? (
                <ul className="space-y-2.5">
                  {(groupActivities ?? []).map((activity) => (
                    <li key={activity.id}>
                      <Link
                        href={`/activities/${activity.id}`}
                        className="block rounded-xl bg-[#f7f6fb] p-3 hover:bg-[#f1edff]"
                      >
                        <p className="text-sm font-bold">{activity.title}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6b6880]">
                          <CalendarDays className="size-3.5 text-[#7c3aed]" />
                          {formatActivityDate(activity.starts_at, activity.timezone)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#6b6880]">No upcoming group activities yet.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
