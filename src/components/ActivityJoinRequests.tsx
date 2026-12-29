"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import ConfirmModal from "@/components/ConfirmModal";
import MemberAvatar from "@/components/MemberAvatar";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";

export type PendingActivityRequest = {
  id: string;
  requester_id: string;
  requesterName: string;
  requesterAvatarUrl?: string | null;
  message: string | null;
};

export default function ActivityJoinRequests({
  requests,
}: {
  requests: PendingActivityRequest[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState("");
  const [pendingDecision, setPendingDecision] = useState<{
    req: PendingActivityRequest;
    status: "approved" | "rejected";
  } | null>(null);
  const [feedback, setFeedback] = useState("");

  async function decide(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    setFeedback("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("activity_join_requests")
        .update({ status })
        .eq("id", id)
        .eq("status", "pending");
      if (error) throw error;
      const msg = status === "approved" ? "Request approved." : "Request rejected.";
      setFeedback(msg);
      toast.success(msg);
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update request.";
      setFeedback(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingDecision(null);
    }
  }

  if (!requests.length) return null;

  return (
    <div className="space-y-3">
      <h2 className="font-extrabold">Join requests ({requests.length})</h2>
      {feedback && <p role="status" className="text-xs text-[#6b6880]">{feedback}</p>}
      <ul className="space-y-2.5">
        {requests.map((req) => (
          <li key={req.id} className="rounded-xl bg-[#f7f6fb] p-3">
            <div className="flex items-center gap-2.5">
              <MemberAvatar
                name={req.requesterName}
                avatarUrl={req.requesterAvatarUrl}
                size="sm"
              />
              <p className="truncate text-sm font-bold">{req.requesterName}</p>
            </div>
            {req.message && <p className="mt-1 text-xs text-[#6b6880]">{req.message}</p>}
            <div className="mt-2.5 flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => setPendingDecision({ req, status: "approved" })}
                className="h-8 rounded-lg bg-[#7c3aed] px-3 text-white hover:bg-[#6d28d9]"
              >
                <Check aria-hidden="true" className="size-3.5" />
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busyId)}
                onClick={() => setPendingDecision({ req, status: "rejected" })}
                className="h-8 rounded-lg px-3"
              >
                <X aria-hidden="true" className="size-3.5" />
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmModal
        open={Boolean(pendingDecision)}
        title={
          pendingDecision?.status === "approved"
            ? "Approve join request?"
            : "Reject join request?"
        }
        description={
          pendingDecision
            ? pendingDecision.status === "approved"
              ? `Add ${pendingDecision.req.requesterName} to this activity?`
              : `Decline ${pendingDecision.req.requesterName}'s request to join this activity?`
            : undefined
        }
        confirmLabel={pendingDecision?.status === "approved" ? "Approve" : "Reject"}
        variant={pendingDecision?.status === "approved" ? "success" : "danger"}
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (pendingDecision) {
            return decide(pendingDecision.req.id, pendingDecision.status);
          }
        }}
        onCancel={() => setPendingDecision(null)}
      />
    </div>
  );
}
