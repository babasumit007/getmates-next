"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function InvitationResponse({ invitationId }: { invitationId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<"accepted" | "declined" | null>(null);
  const [message, setMessage] = useState("");

  async function respond(status: "accepted" | "declined") {
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("activity_invitations")
        .update({ status })
        .eq("id", invitationId)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        setMessage("This invitation is no longer available.");
        toast.info("This invitation is no longer available.");
      } else {
        const msg = status === "accepted" ? "Invitation accepted." : "Invitation declined.";
        setMessage(msg);
        toast.success(msg);
        router.refresh();
      }
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update this invitation.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
      setConfirmStatus(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        disabled={busy}
        onClick={() => setConfirmStatus("accepted")}
        className="h-9 rounded-lg bg-[#7c3aed] px-3 text-white hover:bg-[#6d28d9]"
      >
        <Check aria-hidden="true" />
        Accept
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => setConfirmStatus("declined")}
        className="h-9 rounded-lg px-3"
      >
        <X aria-hidden="true" />
        Decline
      </Button>
      {message && <span role="status" className="text-xs text-[#6b6880]">{message}</span>}
      <ConfirmModal
        open={Boolean(confirmStatus)}
        title={
          confirmStatus === "accepted"
            ? "Accept invitation?"
            : "Decline invitation?"
        }
        description={
          confirmStatus === "accepted"
            ? "You'll be added to this activity as a participant."
            : "This invitation will be marked as declined."
        }
        confirmLabel={confirmStatus === "accepted" ? "Accept" : "Decline"}
        variant={confirmStatus === "accepted" ? "success" : "danger"}
        busy={busy}
        onConfirm={() => {
          if (confirmStatus) {
            return respond(confirmStatus);
          }
        }}
        onCancel={() => setConfirmStatus(null)}
      />
    </div>
  );
}
