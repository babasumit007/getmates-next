"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, CheckCircle2, LogOut, Send, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import ConfirmModal from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";

type Props = {
  activityId: string;
  userId: string;
  status: "draft" | "published" | "cancelled" | "completed" | "merged";
  visibility: "public" | "invite_only" | "group_only";
  currentMemberRole: "organizer" | "participant" | null;
  currentMemberStatus: "accepted" | "left" | null;
  isFull: boolean;
  hasPendingJoinRequest?: boolean;
};

export default function ActivityActions(props: Props) {
  const router = useRouter();
  const t = useTranslations("Activities");
  const toast = useToast();
  const [memberStatus, setMemberStatus] = useState(props.currentMemberStatus);
  const [memberRole, setMemberRole] = useState(props.currentMemberRole);
  const [activityStatus, setActivityStatus] = useState(props.status);
  const [requested, setRequested] = useState(Boolean(props.hasPendingJoinRequest));
  const [requestNote, setRequestNote] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"leave" | "cancel" | "complete" | null>(null);
  const [message, setMessage] = useState("");

  async function perform(action: "join" | "leave" | "cancel" | "complete" | "request") {
    setPending(true);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (action === "cancel" || action === "complete") {
        const nextStatus = action === "cancel" ? "cancelled" : "completed";
        const { data, error } = await supabase
          .from("activities")
          .update({ status: nextStatus })
          .eq("id", props.activityId)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("This activity could not be found.");
        setActivityStatus(nextStatus);
        const msg = nextStatus === "cancelled" ? t("cancelled") : "Activity marked as completed.";
        setMessage(msg);
        toast.success(msg);
      } else if (action === "request") {
        const { error } = await supabase
          .from("activity_join_requests")
          .insert({
            activity_id: props.activityId,
            message: requestNote.trim() || null,
          });
        if (error) throw error;
        setRequested(true);
        const msg = "Join request sent to the host.";
        setMessage(msg);
        toast.success(msg);
      } else if (action === "leave" || memberStatus === "left") {
        const nextStatus = action === "leave" ? "left" : "accepted";
        const { data, error } = await supabase
          .from("activity_members")
          .update({ status: nextStatus })
          .eq("activity_id", props.activityId)
          .eq("user_id", props.userId)
          .select("activity_id")
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Your membership could not be found.");
        setMemberStatus(nextStatus);
        setMemberRole("participant");
        const msg = nextStatus === "left" ? t("left") : t("joined");
        setMessage(msg);
        toast.success(msg);
      } else {
        const { error } = await supabase
          .from("activity_members")
          .insert({ activity_id: props.activityId });
        if (error) throw error;
        setMemberStatus("accepted");
        setMemberRole("participant");
        setMessage(t("joined"));
        toast.success(t("joined"));
      }

      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not update this activity.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setPending(false);
      setConfirmAction(null);
    }
  }

  if (activityStatus === "cancelled" || activityStatus === "completed" || activityStatus === "merged") {
    return (
      <p className="rounded-xl bg-[#f7f6fb] px-4 py-3 text-sm font-semibold text-[#6b6880]">
        {activityStatus === "cancelled"
          ? t("statusCancelled")
          : activityStatus === "merged"
            ? "This activity was merged into another plan."
            : t("statusCompleted")}
      </p>
    );
  }

  if (memberRole === "organizer") {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <Check aria-hidden="true" className="size-4" /> {t("hosting")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={pending}
            onClick={() => setConfirmAction("complete")}
            className="h-10 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <CheckCircle2 aria-hidden="true" />
            {pending ? t("updating") : "Mark complete"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => setConfirmAction("cancel")}
            className="h-10 rounded-xl"
          >
            <XCircle aria-hidden="true" />
            {pending ? t("cancelling") : t("cancel")}
          </Button>
        </div>
        {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
        <ConfirmModal
          open={confirmAction === "complete"}
          title="Mark activity as completed?"
          description="This closes the discussion and lets participants rate attendance."
          confirmLabel="Mark complete"
          variant="success"
          busy={pending}
          onConfirm={() => perform("complete")}
          onCancel={() => setConfirmAction(null)}
        />
        <ConfirmModal
          open={confirmAction === "cancel"}
          title="Cancel this activity?"
          description="Participants will no longer be able to join or post messages in this plan."
          confirmLabel="Cancel activity"
          variant="danger"
          busy={pending}
          onConfirm={() => perform("cancel")}
          onCancel={() => setConfirmAction(null)}
        />
      </div>
    );
  }

  if (memberStatus === "accepted") {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <Check aria-hidden="true" className="size-4" /> {t("going")}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setConfirmAction("leave")}
          className="h-10 rounded-xl"
        >
          <LogOut aria-hidden="true" />
          {pending ? t("updating") : t("leave")}
        </Button>
        {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
        <ConfirmModal
          open={confirmAction === "leave"}
          title="Leave this activity?"
          description="Your spot will be freed up for other members."
          confirmLabel="Leave activity"
          variant="danger"
          busy={pending}
          onConfirm={() => perform("leave")}
          onCancel={() => setConfirmAction(null)}
        />
      </div>
    );
  }

  if (props.visibility === "invite_only" || props.visibility === "group_only") {
    if (requested) {
      return (
        <p className="rounded-xl bg-[#f1edff] px-4 py-3 text-sm font-semibold text-[#6d28d9]">
          Join request pending host approval.
        </p>
      );
    }

    return (
      <div className="space-y-3">
        <p className="rounded-xl bg-[#f7f6fb] px-4 py-3 text-xs text-[#6b6880]">
          {props.visibility === "group_only"
            ? "This activity is for group members."
            : t("inviteOnly")}
        </p>
        <textarea
          value={requestNote}
          onChange={(event) => setRequestNote(event.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Optional note for the host..."
          className="w-full resize-none rounded-xl border border-[#e5e2ed] bg-white px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
        />
        <Button
          type="button"
          disabled={pending || props.isFull}
          onClick={() => void perform("request")}
          className="h-10 w-full rounded-xl bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
        >
          <Send aria-hidden="true" className="size-4" />
          {pending ? "Sending..." : props.isFull ? t("full") : "Request to join"}
        </Button>
        {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        disabled={pending || props.isFull}
        onClick={() => void perform("join")}
        className="h-11 w-full rounded-xl bg-[#7c3aed] text-white hover:bg-[#6d28d9]"
      >
        {pending && <ButtonSpinner />}
        {pending ? t("joining") : props.isFull ? t("full") : memberStatus === "left" ? t("rejoin") : t("join")}
      </Button>
      {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
    </div>
  );
}
