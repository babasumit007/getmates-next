"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function InvitationResponse({ invitationId }: { invitationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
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
      } else {
        setMessage(status === "accepted" ? "Invitation accepted." : "Invitation declined.");
        router.refresh();
      }
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not update this invitation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        disabled={busy}
        onClick={() => void respond("accepted")}
        className="h-9 rounded-lg bg-[#7c3aed] px-3 text-white hover:bg-[#6d28d9]"
      >
        <Check aria-hidden="true" />
        Accept
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void respond("declined")}
        className="h-9 rounded-lg px-3"
      >
        <X aria-hidden="true" />
        Decline
      </Button>
      {message && <span role="status" className="text-xs text-[#6b6880]">{message}</span>}
    </div>
  );
}
