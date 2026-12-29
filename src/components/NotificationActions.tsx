"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, X } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function MarkAllNotificationsRead({ userId }: { userId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function markAll() {
    setBusy(true);
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (error) throw error;
      toast.success("All notifications marked as read.");
      router.refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not update notifications.");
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
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmAccept, setConfirmAccept] = useState<boolean | null>(null);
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
      const msg = groupJoinRequestId
        ? accept
          ? "Request approved."
          : "Request rejected."
        : accept
          ? "Invitation accepted."
          : "Invitation declined.";
      setDone(msg);
      toast.success(msg);
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Failed";
      setDone(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
      setConfirmAccept(null);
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
        onClick={() => setConfirmAccept(true)}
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
        onClick={() => setConfirmAccept(false)}
        className="h-8 rounded-lg px-3"
      >
        <X aria-hidden="true" className="size-3.5" />
        {groupJoinRequestId ? "Reject" : "Decline"}
      </Button>
      <ConfirmModal
        open={confirmAccept !== null}
        title={
          groupJoinRequestId
            ? confirmAccept
              ? "Approve join request?"
              : "Reject join request?"
            : confirmAccept
              ? "Accept group invitation?"
              : "Decline group invitation?"
        }
        description={
          groupJoinRequestId
            ? confirmAccept
              ? "This member will be added to the group."
              : "This request to join the group will be declined."
            : confirmAccept
              ? "You'll be added to this group as a member."
              : "This group invitation will be declined."
        }
        confirmLabel={
          groupJoinRequestId
            ? confirmAccept
              ? "Approve"
              : "Reject"
            : confirmAccept
              ? "Accept"
              : "Decline"
        }
        variant={confirmAccept ? "success" : "danger"}
        busy={busy}
        onConfirm={() => {
          if (confirmAccept !== null) {
            return act(confirmAccept);
          }
        }}
        onCancel={() => setConfirmAccept(null)}
      />
    </div>
  );
}
