"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export type PendingActivityRequest = {
  id: string;
  requester_id: string;
  requesterName: string;
  message: string | null;
};

export default function ActivityJoinRequests({
  requests,
}: {
  requests: PendingActivityRequest[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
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
      setFeedback(status === "approved" ? "Request approved." : "Request rejected.");
      router.refresh();
    } catch (caught) {
      setFeedback(caught instanceof Error ? caught.message : "Could not update request.");
    } finally {
      setBusyId("");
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
            <p className="text-sm font-bold">{req.requesterName}</p>
            {req.message && <p className="mt-1 text-xs text-[#6b6880]">{req.message}</p>}
            <div className="mt-2.5 flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => void decide(req.id, "approved")}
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
                onClick={() => void decide(req.id, "rejected")}
                className="h-8 rounded-lg px-3"
              >
                <X aria-hidden="true" className="size-3.5" />
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
