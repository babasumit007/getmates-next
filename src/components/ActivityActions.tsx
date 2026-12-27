"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, LogOut, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

type Props = {
  activityId: string;
  userId: string;
  status: "draft" | "published" | "cancelled" | "completed";
  visibility: "public" | "invite_only";
  currentMemberRole: "organizer" | "participant" | null;
  currentMemberStatus: "accepted" | "left" | null;
  isFull: boolean;
};

export default function ActivityActions(props: Props) {
  const router = useRouter();
  const t = useTranslations("Activities");
  const [memberStatus, setMemberStatus] = useState(props.currentMemberStatus);
  const [memberRole, setMemberRole] = useState(props.currentMemberRole);
  const [activityStatus, setActivityStatus] = useState(props.status);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function perform(action: "join" | "leave" | "cancel") {
    setPending(true);
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      if (action === "cancel") {
        const { data, error } = await supabase
          .from("activities")
          .update({ status: "cancelled" })
          .eq("id", props.activityId)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("This activity could not be found.");
        setActivityStatus("cancelled");
        setMessage(t("cancelled"));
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
        setMessage(nextStatus === "left" ? t("left") : t("joined"));
      } else {
        const { error } = await supabase
          .from("activity_members")
          .insert({ activity_id: props.activityId });
        if (error) throw error;
        setMemberStatus("accepted");
        setMemberRole("participant");
        setMessage(t("joined"));
      }

      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this activity.");
    } finally {
      setPending(false);
    }
  }

  if (activityStatus === "cancelled" || activityStatus === "completed") {
    return (
      <p className="rounded-xl bg-[#f7f6fb] px-4 py-3 text-sm font-semibold text-[#6b6880]">
        {activityStatus === "cancelled" ? t("statusCancelled") : t("statusCompleted")}
      </p>
    );
  }

  if (memberRole === "organizer") {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <Check aria-hidden="true" className="size-4" /> {t("hosting")}
        </p>
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={() => void perform("cancel")}
          className="h-10 rounded-xl"
        >
          <XCircle aria-hidden="true" />
          {pending ? t("cancelling") : t("cancel")}
        </Button>
        {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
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
          onClick={() => void perform("leave")}
          className="h-10 rounded-xl"
        >
          <LogOut aria-hidden="true" />
          {pending ? t("updating") : t("leave")}
        </Button>
        {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
      </div>
    );
  }

  if (props.visibility === "invite_only") {
    return (
      <p className="rounded-xl bg-[#f7f6fb] px-4 py-3 text-sm text-[#6b6880]">
        {t("inviteOnly")}
      </p>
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
        {pending ? t("joining") : props.isFull ? t("full") : memberStatus === "left" ? t("rejoin") : t("join")}
      </Button>
      {message && <p role="status" className="text-sm text-[#6b6880]">{message}</p>}
    </div>
  );
}
