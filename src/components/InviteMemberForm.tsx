"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import UserSearchSelector from "@/components/UserSearchSelector";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";

export default function InviteMemberForm({
  activityId,
  userId,
}: {
  activityId: string;
  userId: string;
}) {
  const toast = useToast();
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  async function invite(inviteeId: string) {
    setBusy(inviteeId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("activity_invitations")
        .insert({ activity_id: activityId, invitee_id: inviteeId });
      if (error) throw error;
      setSentTo((current) => [...current, inviteeId]);
      toast.success("Invitation sent!");
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not send this invitation.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-3">
      <UserSearchSelector
        excludeUserId={userId}
        placeholder="Type 2+ letters to find a member..."
        renderAction={(candidate) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={Boolean(busy) || sentTo.includes(candidate.id)}
            onClick={() => void invite(candidate.id)}
            className="rounded-lg"
          >
            <UserPlus aria-hidden="true" />
            {sentTo.includes(candidate.id)
              ? "Invited"
              : busy === candidate.id
                ? "Sending..."
                : "Invite"}
          </Button>
        )}
      />
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
    </div>
  );
}
