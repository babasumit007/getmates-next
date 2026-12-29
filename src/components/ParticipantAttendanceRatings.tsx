"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Star, XCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import MemberAvatar from "@/components/MemberAvatar";
import { useToast } from "@/components/ToastProvider";
import { ratingSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";

export type ParticipantRow = {
  userId: string;
  displayName: string;
  username: string | null;
  avatarUrl?: string | null;
  role: "organizer" | "participant";
  attendanceStatus: "pending" | "attended" | "no_show";
  alreadyRatedByMe: boolean;
};

export default function ParticipantAttendanceRatings({
  activityId,
  activityStatus,
  currentUserId,
  isHost,
  currentUserAttended,
  participants,
}: {
  activityId: string;
  activityStatus: "draft" | "published" | "cancelled" | "completed" | "merged";
  currentUserId: string;
  isHost: boolean;
  currentUserAttended: boolean;
  participants: ParticipantRow[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState("");
  const [ratingTarget, setRatingTarget] = useState<string>("");
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");

  async function mark(userId: string, status: "attended" | "no_show") {
    setBusyId(userId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().rpc("mark_attendance", {
        p_activity_id: activityId,
        p_user_id: userId,
        p_status: status,
      });
      if (error) throw error;
      setMessage("Attendance updated.");
      toast.success("Attendance updated.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update attendance.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
    }
  }

  async function submitRating(rateeId: string) {
    setBusyId(rateeId);
    setMessage("");
    const parsed = ratingSchema.safeParse({ score, comment });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Invalid rating.");
      setBusyId("");
      return;
    }
    try {
      const { error } = await createSupabaseBrowserClient().from("ratings").insert({
        activity_id: activityId,
        ratee_id: rateeId,
        score: parsed.data.score,
        comment: parsed.data.comment || null,
      });
      if (error) throw error;
      setRatingTarget("");
      setComment("");
      setScore(5);
      setMessage("Thanks for rating!");
      toast.success("Rating submitted!");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not submit rating.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
    }
  }

  const canMarkAttendance = isHost && (activityStatus === "published" || activityStatus === "completed");

  return (
    <div className="space-y-4">
      {message && (
        <p role="status" className="rounded-xl bg-[#f7f6fb] px-3 py-2 text-xs font-medium text-[#302d43]">
          {message}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {participants.map((member) => {
          const canRateThis =
            activityStatus === "completed" &&
            currentUserAttended &&
            member.userId !== currentUserId &&
            member.attendanceStatus === "attended" &&
            !member.alreadyRatedByMe;

          return (
            <li key={member.userId} className="rounded-xl bg-[#f7f6fb] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/members/${member.userId}`} className="flex min-w-0 items-center gap-3">
                  <MemberAvatar
                    name={member.displayName}
                    avatarUrl={member.avatarUrl}
                    size="md"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold hover:text-[#6d28d9]">
                      {member.displayName}
                      {member.role === "organizer" ? " · Host" : ""}
                    </span>
                    {member.username && member.displayName !== member.username && (
                      <span className="block truncate text-xs text-[#6b6880]">@{member.username}</span>
                    )}
                  </span>
                </Link>
                {member.attendanceStatus !== "pending" && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      member.attendanceStatus === "attended"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {member.attendanceStatus === "attended" ? "Attended" : "No-show"}
                  </span>
                )}
              </div>

              {canMarkAttendance && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={member.attendanceStatus === "attended" ? "default" : "outline"}
                    disabled={Boolean(busyId)}
                    onClick={() => void mark(member.userId, "attended")}
                    className={`h-7 rounded-lg px-2.5 text-xs ${
                      member.attendanceStatus === "attended" ? "bg-emerald-600 text-white" : ""
                    }`}
                  >
                    <CheckCircle2 aria-hidden="true" className="size-3" />
                    Attended
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={member.attendanceStatus === "no_show" ? "destructive" : "outline"}
                    disabled={Boolean(busyId)}
                    onClick={() => void mark(member.userId, "no_show")}
                    className="h-7 rounded-lg px-2.5 text-xs"
                  >
                    <XCircle aria-hidden="true" className="size-3" />
                    No-show
                  </Button>
                </div>
              )}

              {canRateThis && ratingTarget !== member.userId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRatingTarget(member.userId)}
                  className="mt-3 h-7 rounded-lg px-2.5 text-xs text-[#6d28d9]"
                >
                  <Star aria-hidden="true" className="size-3" />
                  Rate member
                </Button>
              )}

              {member.alreadyRatedByMe && (
                <p className="mt-2 text-[11px] font-semibold text-emerald-700">✓ Rated</p>
              )}

              {ratingTarget === member.userId && (
                <div className="mt-3 space-y-2 rounded-lg bg-white p-2.5">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setScore(value)}
                        aria-label={`Rate ${value} out of 5`}
                        className="p-0.5"
                      >
                        <Star
                          className={`size-4 ${
                            value <= score ? "fill-amber-400 text-amber-400" : "text-gray-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <input
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    maxLength={500}
                    placeholder="Optional note..."
                    className="h-8 w-full rounded-lg border border-[#e5e2ed] px-2 text-xs outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setRatingTarget("")}
                      className="h-7 rounded-lg px-2 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={busyId === member.userId}
                      onClick={() => void submitRating(member.userId)}
                      className="h-7 rounded-lg bg-[#7c3aed] px-2.5 text-xs text-white"
                    >
                      Submit
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
