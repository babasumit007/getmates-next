"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type BlockedUser = {
  blockedUserId: string;
  displayName: string;
  username: string | null;
};

export default function BlockedUsersList({ users }: { users: BlockedUser[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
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
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not unblock user.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-3">
      {message && <p role="status" className="text-xs text-[#6b6880]">{message}</p>}
      {users.length ? (
        <ul className="divide-y divide-[#ece9f4]">
          {users.map((user) => (
            <li key={user.blockedUserId} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{user.displayName}</p>
                {user.username && <p className="truncate text-xs text-[#6b6880]">@{user.username}</p>}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={Boolean(busyId)}
                onClick={() => void unblock(user.blockedUserId)}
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
    </div>
  );
}
