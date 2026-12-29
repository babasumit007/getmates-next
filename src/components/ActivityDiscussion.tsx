"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageSquare, Send } from "lucide-react";
import AppLoader, { ButtonSpinner } from "@/components/AppLoader";
import MemberAvatar from "@/components/MemberAvatar";
import { useToast } from "@/components/ToastProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getMemberDisplayName } from "@/lib/profile";
import { messageSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type FormValues = z.infer<typeof messageSchema>;
type MessageItem = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  authorName: string;
  authorAvatarUrl: string | null;
};

export default function ActivityDiscussion({
  activityId,
  currentUserId,
  canPost,
  isTerminal,
}: {
  activityId: string;
  currentUserId: string;
  canPost: boolean;
  isTerminal: boolean;
}) {
  const toast = useToast();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(!isTerminal);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(messageSchema),
    defaultValues: { content: "" },
  });

  const loadMessages = useCallback(async () => {
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: rows, error: rowsError } = await supabase
        .from("activity_messages")
        .select("id, user_id, content, created_at")
        .eq("activity_id", activityId)
        .order("created_at", { ascending: true })
        .limit(200);
      if (rowsError) throw rowsError;

      const userIds = [...new Set(rows.map((row) => row.user_id))];
      const { data: profiles } = userIds.length
        ? await supabase
            .from("profiles")
            .select("id, display_name, username, avatar_url")
            .in("id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

      setMessages(
        rows.map((row) => {
          const author = profileMap.get(row.user_id);
          return {
            ...row,
            authorName: getMemberDisplayName(author),
            authorAvatarUrl: author?.avatar_url ?? null,
          };
        }),
      );
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load discussion.");
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    if (isTerminal) return;

    let cancelled = false;
    const poll = () => {
      if (!cancelled && document.visibilityState === "visible") {
        void loadMessages();
      }
    };

    const initial = window.setTimeout(poll, 0);
    const interval = window.setInterval(poll, 6000);
    const onVisibility = () => poll();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isTerminal, loadMessages]);

  async function send(values: FormValues) {
    setError("");
    try {
      const { error: insertError } = await createSupabaseBrowserClient()
        .from("activity_messages")
        .insert({ activity_id: activityId, content: values.content });
      if (insertError) throw insertError;
      reset();
      await loadMessages();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not send message.";
      setError(msg);
      toast.error(msg);
    }
  }

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center gap-2">
          <MessageSquare aria-hidden="true" className="size-5 text-[#7c3aed]" />
          <h2 className="text-lg font-extrabold">Discussion</h2>
        </div>
        <p className="mt-1 text-xs text-[#6b6880]">
          Private to the host and accepted members. Automatically cleared once the activity ends or is cancelled.
        </p>

        {isTerminal ? (
          <p className="mt-4 rounded-xl bg-[#f7f6fb] px-4 py-3 text-sm text-[#6b6880]">
            Discussion is closed because this activity is no longer active.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {loading ? (
              <AppLoader size="sm" label="Loading messages..." className="py-6" />
            ) : messages.length ? (
              <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {messages.map((msg) => {
                  const mine = msg.user_id === currentUserId;
                  return (
                    <li
                      key={msg.id}
                      className={`rounded-xl px-3.5 py-2.5 text-sm ${
                        mine ? "ml-6 bg-[#f1edff] text-[#17152b]" : "mr-6 bg-[#f7f6fb] text-[#17152b]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6b6880]">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <MemberAvatar
                            name={msg.authorName}
                            avatarUrl={msg.authorAvatarUrl}
                            size="xs"
                          />
                          <span className="truncate">{mine ? "You" : msg.authorName}</span>
                        </span>
                        <span className="shrink-0">
                          {new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(
                            new Date(msg.created_at),
                          )}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words">{msg.content}</p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-xl bg-[#f7f6fb] px-4 py-5 text-center text-sm text-[#6b6880]">
                No messages yet. Say hi and coordinate details!
              </p>
            )}

            {error && (
              <p role="alert" className="text-xs text-red-600">
                {error}
              </p>
            )}

            {canPost && (
              <form onSubmit={handleSubmit(send)} noValidate className="flex gap-2">
                <input
                  {...register("content")}
                  maxLength={1000}
                  placeholder="Write a message (max 1,000 chars)..."
                  className="h-11 flex-1 rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
                />
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-11 rounded-xl bg-[#7c3aed] px-4 text-white hover:bg-[#6d28d9]"
                >
                  {isSubmitting ? <ButtonSpinner /> : <Send aria-hidden="true" className="size-4" />}
                  {isSubmitting ? "Sending..." : "Send"}
                </Button>
              </form>
            )}
            {errors.content && (
              <p role="alert" className="text-xs text-red-600">
                {errors.content.message}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
