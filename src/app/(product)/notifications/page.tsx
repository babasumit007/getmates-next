import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, CalendarDays } from "lucide-react";
import NotificationReadButton from "@/components/NotificationReadButton";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) redirect("/");

  const { data: notifications, error } = await supabase
    .from("notifications")
    .select("id, actor_id, activity_id, invitation_id, kind, read_at, created_at")
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  const actorIds = [...new Set(notifications.flatMap((item) => item.actor_id ? [item.actor_id] : []))];
  const activityIds = [...new Set(notifications.flatMap((item) => item.activity_id ? [item.activity_id] : []))];
  const [{ data: profiles, error: profilesError }, { data: activities, error: activitiesError }] =
    await Promise.all([
      actorIds.length
        ? supabase.from("profiles").select("id, display_name").in("id", actorIds)
        : Promise.resolve({ data: [], error: null }),
      activityIds.length
        ? supabase.from("activities").select("id, title").in("id", activityIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
  if (profilesError) throw profilesError;
  if (activitiesError) throw activitiesError;
  const names = new Map(profiles.map((profile) => [profile.id, profile.display_name]));
  const titles = new Map(activities.map((activity) => [activity.id, activity.title]));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-bold text-[#7c3aed]">Stay in the loop</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Notifications</h1>
      </div>
      {notifications.length ? (
        <ul className="space-y-3">
          {notifications.map((notification) => {
            const actor = notification.actor_id ? names.get(notification.actor_id) : null;
            const activity = notification.activity_id ? titles.get(notification.activity_id) : null;
            return (
              <li key={notification.id}>
                <Card className={notification.read_at ? "opacity-75" : "border-[#c4b5fd]"}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1edff] text-[#7c3aed]">
                        {notification.kind === "activity_invitation" ? <CalendarDays className="size-5" /> : <Bell className="size-5" />}
                      </span>
                      <div>
                        <p className="font-bold">
                          {actor ?? "A GetMates member"} invited you to an activity.
                        </p>
                        {activity && (
                          <Link href={`/activities/${notification.activity_id}`} className="mt-1 inline-block text-sm font-semibold text-[#6d28d9]">
                            {activity}
                          </Link>
                        )}
                        <p className="mt-1 text-xs text-[#89859a]">
                          {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.created_at))}
                        </p>
                      </div>
                    </div>
                    {notification.read_at ? (
                      <span className="text-xs font-semibold text-[#89859a]">Read</span>
                    ) : (
                      <NotificationReadButton notificationId={notification.id} />
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card>
          <CardContent className="flex min-h-64 flex-col items-center justify-center text-center">
            <Bell className="size-10 text-[#a78bfa]" />
            <h2 className="mt-3 font-extrabold">You’re all caught up</h2>
            <p className="mt-1 text-sm text-[#6b6880]">New activity invitations will show up here.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
