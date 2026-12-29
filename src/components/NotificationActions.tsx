"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function MarkAllNotificationsRead({ userId }: { userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function markAll() {
    setBusy(true);
    try {
      await createSupabaseBrowserClient()
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("recipient_id", userId)
        .is("read_at", null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void markAll()} className="rounded-lg">
      <CheckCheck aria-hidden="true" className="size-4" />
      {busy ? "Updating..." : "Mark all as read"}
    </Button>
  );
}

export function InlineGroupNotificationAction({
  notificationId,
  groupInvitationId,
  groupJoinRequestId,
}: {
  notificationId: string;
  groupInvitationId?: string | null;
  groupJoinRequestId?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  async function act(accept: boolean) {
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (groupInvitationId) {
        const { error } = await supabase
          .from("group_invitations")
          .update({ status: accept ? "accepted" : "declined" })
          .eq("id", groupInvitationId)
          .eq("status", "pending");
        if (error) throw error;
      } else if (groupJoinRequestId) {
        const { error } = await supabase
          .from("group_join_requests")
          .update({ status: accept ? "approved" : "rejected" })
          .eq("id", groupJoinRequestId)
          .eq("status", "pending");
        if (error) throw error;
      }
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId);
      setDone(accept ? "Accepted" : "Declined");
      router.refresh();
    } catch (caught) {
      setDone(caught instanceof Error ? caught.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <span className="text-xs font-semibold text-[#6b6880]">{done}</span>;
  }

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => void act(true)}
        className="h-8 rounded-lg bg-[#7c3aed] px-3 text-white hover:bg-[#6d28d9]"
      >
        <Check aria-hidden="true" className="size-3.5" />
        {groupJoinRequestId ? "Approve" : "Accept"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => void act(false)}
        className="h-8 rounded-lg px-3"
      >
        <X aria-hidden="true" className="size-3.5" />
        {groupJoinRequestId ? "Reject" : "Decline"}
      </Button>
    </div>
  );
}
