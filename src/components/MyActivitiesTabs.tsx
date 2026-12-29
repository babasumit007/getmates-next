"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";
import InvitationResponse from "@/components/InvitationResponse";
import { Card, CardContent } from "@/components/ui/card";
import { formatActivityDate } from "@/lib/dates";

export type MyActivitySummary = {
  id: string;
  title: string;
  starts_at: string;
  timezone: string;
  city: string | null;
  location_name: string | null;
  status: string;
  category: string;
};

export type PendingInviteSummary = {
  id: string;
  activityId: string;
  activityTitle: string;
  inviterName: string;
  startsAt: string;
  timezone: string;
  city: string | null;
};

export type RequestSentSummary = {
  id: string;
  activityId: string;
  activityTitle: string;
  status: string;
  createdAt: string;
};

type TabKey = "created" | "joined" | "invites" | "requests";

export default function MyActivitiesTabs({
  created,
  joined,
  pendingInvites,
  sentRequests,
}: {
  created: MyActivitySummary[];
  joined: MyActivitySummary[];
  pendingInvites: PendingInviteSummary[];
  sentRequests: RequestSentSummary[];
}) {
  const [tab, setTab] = useState<TabKey>("joined");

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "joined", label: "Joined", count: joined.length },
    { key: "created", label: "Created by me", count: created.length },
    { key: "invites", label: "Pending invites", count: pendingInvites.length },
    { key: "requests", label: "Requests sent", count: sentRequests.length },
  ];

  const renderActivityGrid = (items: MyActivitySummary[], emptyText: string) =>
    items.length ? (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((activity) => (
          <Link key={activity.id} href={`/activities/${activity.id}`}>
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#f1edff] px-2.5 py-0.5 text-[11px] font-bold text-[#6d28d9]">
                    {activity.category}
                  </span>
                  <span className="rounded-full bg-[#f7f6fb] px-2 py-0.5 text-[10px] font-bold capitalize text-[#6b6880]">
                    {activity.status}
                  </span>
                </div>
                <p className="mt-2.5 text-sm font-bold">{activity.title}</p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#6b6880]">
                  <CalendarDays className="size-3.5 text-[#7c3aed]" />
                  {formatActivityDate(activity.starts_at, activity.timezone)}
                </p>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#6b6880]">
                  <MapPin className="size-3.5 text-[#7c3aed]" />
                  {[activity.location_name, activity.city].filter(Boolean).join(" · ") || "Location TBD"}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    ) : (
      <Card>
        <CardContent className="flex flex-col items-center py-10 text-center">
          <Users aria-hidden="true" className="size-8 text-[#a78bfa]" />
          <p className="mt-3 text-sm text-[#6b6880]">{emptyText}</p>
          <Link href="/activities" className="mt-3 text-sm font-bold text-[#6d28d9]">
            Browse activities
          </Link>
        </CardContent>
      </Card>
    );

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === item.key
                ? "bg-[#7c3aed] text-white"
                : "bg-white text-[#6b6880] border border-[#ece9f4] hover:text-[#17152b]"
            }`}
          >
            {item.label}
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                tab === item.key ? "bg-white/20 text-white" : "bg-[#f7f6fb] text-[#6b6880]"
              }`}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {tab === "joined" && renderActivityGrid(joined, "Join an activity and it will appear here.")}
      {tab === "created" && renderActivityGrid(created, "You haven’t hosted any activities yet.")}
      {tab === "invites" &&
        (pendingInvites.length ? (
          <ul className="space-y-3">
            {pendingInvites.map((invite) => (
              <li key={invite.id}>
                <Card>
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#89859a]">
                        From {invite.inviterName}
                      </p>
                      <Link href={`/activities/${invite.activityId}`} className="font-extrabold hover:text-[#6d28d9]">
                        {invite.activityTitle}
                      </Link>
                      <p className="mt-1 text-xs text-[#6b6880]">
                        {formatActivityDate(invite.startsAt, invite.timezone)}
                        {invite.city ? ` · ${invite.city}` : ""}
                      </p>
                    </div>
                    <InvitationResponse invitationId={invite.id} />
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#6b6880]">
              No pending invitations right now.
            </CardContent>
          </Card>
        ))}

      {tab === "requests" &&
        (sentRequests.length ? (
          <ul className="space-y-3">
            {sentRequests.map((req) => (
              <li key={req.id}>
                <Card>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <Link href={`/activities/${req.activityId}`} className="truncate font-bold hover:text-[#6d28d9]">
                        {req.activityTitle}
                      </Link>
                      <p className="mt-0.5 text-xs text-[#89859a]">
                        Sent {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(req.createdAt))}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#f7f6fb] px-2.5 py-1 text-xs font-bold capitalize text-[#6b6880]">
                      {req.status}
                    </span>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#6b6880]">
              You haven’t sent any join requests yet.
            </CardContent>
          </Card>
        ))}
    </div>
  );
}
