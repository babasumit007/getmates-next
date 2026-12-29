"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GitMerge } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import ConfirmModal from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function ActivityMergeCard({
  sourceActivityId,
  targets,
}: {
  sourceActivityId: string;
  targets: { id: string; title: string }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [targetId, setTargetId] = useState(targets[0]?.id ?? "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (!targets.length) return null;

  async function merge() {
    if (!targetId) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("merge_activities", {
        p_source_activity_id: sourceActivityId,
        p_target_activity_id: targetId,
      });
      if (error) throw error;
      toast.success("Activities merged.");
      router.push(`/activities/${targetId}`);
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not merge activities.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
      setConfirmOpen(false);
    }
  }

  const targetTitle = targets.find((target) => target.id === targetId)?.title ?? "the selected activity";

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center gap-2">
          <GitMerge aria-hidden="true" className="size-4 text-[#7c3aed]" />
          <h2 className="font-extrabold">Merge into another plan</h2>
        </div>
        <p className="text-xs text-[#6b6880]">
          Moves accepted participants to the target plan and closes this one.
        </p>
        <select
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
          className="h-10 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none"
        >
          {targets.map((target) => (
            <option key={target.id} value={target.id}>
              {target.title}
            </option>
          ))}
        </select>
        {message && <p role="alert" className="text-xs text-red-600">{message}</p>}
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => setConfirmOpen(true)}
          className="h-9 w-full rounded-xl"
        >
          {busy ? "Merging..." : "Merge activity"}
        </Button>
        <ConfirmModal
          open={confirmOpen}
          title="Merge this activity?"
          description={`All accepted participants will be moved into "${targetTitle}" and this activity will be closed permanently.`}
          confirmLabel="Merge activity"
          variant="warning"
          busy={busy}
          onConfirm={merge}
          onCancel={() => setConfirmOpen(false)}
        />
      </CardContent>
    </Card>
  );
}
