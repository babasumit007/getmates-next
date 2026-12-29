import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import AppLoader from "@/components/AppLoader";
import { MarkAllNotificationsRead } from "@/components/NotificationActions";
import NotificationRowCard from "@/components/NotificationRowCard";
import { Card, CardContent } from "@/components/ui/card";
import { getMemberDisplayName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { NotificationKind } from "@/types/database";

function describeNotification(kind: NotificationKind, actor: string): string {
  switch (kind) {
    case "activity_invitation":
      return `${actor} invited you to an activity.`;
    case "activity_join_request":
      return `${actor} requested to join your activity.`;
    case "activity_join_approved":
      return `${actor} approved your request to join an activity.`;
    case "activity_join_rejected":
      return `${actor} declined your request to join an activity.`;
    case "activity_merged":
      return `${actor} merged your activity into another plan.`;
    case "group_join_request":
      return `${actor} requested to join your group.`;
    case "group_join_approved":
      return `${actor} approved your request to join a group.`;
    case "group_invitation":
      return `${actor} invited you to join a group.`;
    case "group_proposal_created":
      return `${actor} proposed a new group outing.`;
    case "group_proposal_approved":
      return `${actor} approved a group outing proposal.`;
    case "group_proposal_rejected":
      return `${actor} rejected a group outing proposal.`;
  }
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<AppLoader label="Loading notifications..." />}>
      <NotificationsContent />
    </Suspense>
  );
}

async function NotificationsContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: notifications, error } = await supabase
    .from("notifications")
    .select(
      "id, actor_id, activity_id, invitation_id, group_id, group_invitation_id, group_join_request_id, kind, read_at, created_at",
    )
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  const actorIds = [...new Set(notifications.flatMap((item) => (item.actor_id ? [item.actor_id] : [])))];
  const activityIds = [...new Set(notifications.flatMap((item) => (item.activity_id ? [item.activity_id] : [])))];
  const groupIds = [...new Set(notifications.flatMap((item) => (item.group_id ? [item.group_id] : [])))];

  const [
    { data: profiles, error: profilesError },
    { data: activities, error: activitiesError },
    { data: groups, error: groupsError },
  ] = await Promise.all([
    actorIds.length
      ? supabase.from("profiles").select("id, display_name, username").in("id", actorIds)
      : Promise.resolve({ data: [], error: null }),
    activityIds.length
      ? supabase.from("activities").select("id, title").in("id", activityIds)
      : Promise.resolve({ data: [], error: null }),
    groupIds.length
      ? supabase.from("groups").select("id, name").in("id", groupIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (profilesError) throw profilesError;
  if (activitiesError) throw activitiesError;
  if (groupsError) throw groupsError;

  const names = new Map(
    profiles.map((profile) => [profile.id, getMemberDisplayName(profile, "A GetMates member")]),
  );
  const titles = new Map(activities.map((activity) => [activity.id, activity.title]));
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const hasUnread = notifications.some((item) => !item.read_at);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#7c3aed]">Stay in the loop</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">Notifications</h1>
        </div>
        {hasUnread && <MarkAllNotificationsRead userId={user.id} />}
      </div>
      {notifications.length ? (
        <ul className="space-y-3">
          {notifications.map((notification) => {
            const actor =
              (notification.actor_id ? names.get(notification.actor_id) : null) ??
              "A GetMates member";
            return (
              <NotificationRowCard
                key={notification.id}
                id={notification.id}
                kind={notification.kind}
                message={describeNotification(notification.kind, actor)}
                activityId={notification.activity_id}
                activityTitle={notification.activity_id ? titles.get(notification.activity_id) ?? null : null}
                groupId={notification.group_id}
                groupName={notification.group_id ? groupNames.get(notification.group_id) ?? null : null}
                groupInvitationId={notification.group_invitation_id}
                groupJoinRequestId={notification.group_join_request_id}
                isRead={Boolean(notification.read_at)}
                formattedDate={new Intl.DateTimeFormat("en", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(notification.created_at))}
              />
            );
          })}
        </ul>
      ) : (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center text-center">
            <Bell className="size-10 text-[#a78bfa]" />
            <h2 className="mt-3 font-extrabold">You’re all caught up</h2>
            <p className="mt-1 text-sm text-[#6b6880]">New activity and group updates will show up here.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
