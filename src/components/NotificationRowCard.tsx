"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, Users } from "lucide-react";
import {
  InlineGroupNotificationAction,
} from "@/components/NotificationActions";
import NotificationReadButton from "@/components/NotificationReadButton";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Props = {
  id: string;
  kind: string;
  message: string;
  activityId: string | null;
  activityTitle: string | null;
  groupId: string | null;
  groupName: string | null;
  groupInvitationId: string | null;
  groupJoinRequestId: string | null;
  isRead: boolean;
  formattedDate: string;
};

export default function NotificationRowCard(props: Props) {
  const router = useRouter();
  const [read, setRead] = useState(props.isRead);
  const [marking, setMarking] = useState(false);

  const destination = props.activityId
    ? `/activities/${props.activityId}`
    : props.groupId
      ? `/groups/${props.groupId}`
      : null;

  async function markAsRead() {
    if (read || marking) return;
    setMarking(true);
    setRead(true);
    try {
      await createSupabaseBrowserClient()
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", props.id)
        .is("read_at", null);
      router.refresh();
    } catch {
      setRead(false);
    } finally {
      setMarking(false);
    }
  }

  function handleRowClick(event: React.MouseEvent<HTMLLIElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) {
      return;
    }
    void markAsRead();
    if (destination) {
      router.push(destination);
    }
  }

  const isGroupAction =
    !read &&
    ((props.kind === "group_invitation" && props.groupInvitationId) ||
      (props.kind === "group_join_request" && props.groupJoinRequestId));

  return (
    <li onClick={handleRowClick} className={destination || !read ? "cursor-pointer" : undefined}>
      <Card
        className={`transition-colors ${
          read ? "opacity-75" : "border-[#c4b5fd] hover:border-[#7c3aed]"
        }`}
      >
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1edff] text-[#7c3aed]">
              {props.kind.startsWith("group_") ? (
                <Users className="size-5" />
              ) : props.kind.startsWith("activity_") ? (
                <CalendarDays className="size-5" />
              ) : (
                <Bell className="size-5" />
              )}
              {!read && (
                <span
                  aria-label="Unread"
                  className="absolute -right-1 -top-1 size-2.5 rounded-full bg-[#ff5a5f]"
                />
              )}
            </span>
            <div>
              <p className="font-bold">{props.message}</p>
              {props.activityId && props.activityTitle && (
                <Link
                  href={`/activities/${props.activityId}`}
                  onClick={() => {
                    void markAsRead();
                  }}
                  className="mt-1 inline-block text-sm font-semibold text-[#6d28d9] hover:underline"
                >
                  {props.activityTitle}
                </Link>
              )}
              {props.groupId && props.groupName && (
                <Link
                  href={`/groups/${props.groupId}`}
                  onClick={() => {
                    void markAsRead();
                  }}
                  className="mt-1 inline-block text-sm font-semibold text-[#6d28d9] hover:underline"
                >
                  {props.groupName}
                </Link>
              )}
              <p className="mt-1 text-xs text-[#89859a]">{props.formattedDate}</p>
            </div>
          </div>
          {isGroupAction ? (
            <InlineGroupNotificationAction
              notificationId={props.id}
              groupInvitationId={props.groupInvitationId}
              groupJoinRequestId={props.groupJoinRequestId}
            />
          ) : read ? (
            <span className="text-xs font-semibold text-[#89859a]">Read</span>
          ) : (
            <NotificationReadButton notificationId={props.id} />
          )}
        </CardContent>
      </Card>
    </li>
  );
}
