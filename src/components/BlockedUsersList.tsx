"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmModal from "@/components/ConfirmModal";
import MemberAvatar from "@/components/MemberAvatar";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type BlockedUser = {
  blockedUserId: string;
  displayName: string;
  username: string | null;
  avatarUrl?: string | null;
};

export default function BlockedUsersList({ users }: { users: BlockedUser[] }) {
  const router = useRouter();
  const toast = useToast();
  const [busyId, setBusyId] = useState("");
  const [pendingUnblock, setPendingUnblock] = useState<BlockedUser | null>(null);
  const [message, setMessage] = useState("");

  async function unblock(blockedUserId: string) {
    setBusyId(blockedUserId);
    setMessage("");
    try {
      const { error } = await createSupabaseBrowserClient()
        .from("blocks")
        .delete()
        .eq("blocked_user_id", blockedUserId);
      if (error) throw error;
      setMessage("User unblocked.");
      toast.success("User unblocked.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not unblock user.";
      setMessage(msg);
      toast.error(msg);
    } finally {
      setBusyId("");
      setPendingUnblock(null);
    }
  }

  return (
    <div className="space-y-3">
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
      {users.length ? (
        <ul className="divide-y divide-[#ece9f4]">
          {users.map((user) => (
            <li key={user.blockedUserId} className="flex items-center justify-between gap-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <MemberAvatar
                  name={user.displayName}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{user.displayName}</p>
                  {user.username && user.displayName !== user.username && (
                    <p className="truncate text-xs text-[#6b6880]">@{user.username}</p>
                  )}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busyId)}
                onClick={() => setPendingUnblock(user)}
                className="rounded-lg"
              >
                {busyId === user.blockedUserId ? "Updating..." : "Unblock"}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[#6b6880]">You haven’t blocked anyone.</p>
      )}
      <ConfirmModal
        open={Boolean(pendingUnblock)}
        title="Unblock this user?"
        description={
          pendingUnblock
            ? `${pendingUnblock.displayName} will be able to interact with you again.`
            : undefined
        }
        confirmLabel="Unblock"
        variant="default"
        busy={Boolean(busyId)}
        onConfirm={() => {
          if (pendingUnblock) {
            return unblock(pendingUnblock.blockedUserId);
          }
        }}
        onCancel={() => setPendingUnblock(null)}
      />
    </div>
  );
}
