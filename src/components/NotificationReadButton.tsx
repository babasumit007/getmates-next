"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function NotificationReadButton({ notificationId }: { notificationId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function markAsRead() {
    setBusy(true);
    setError("");
    try {
      const { data, error: updateError } = await createSupabaseBrowserClient()
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId)
        .select("id")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("This notification is no longer available.");
      toast.success("Marked as read.");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not update this notification.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void markAsRead()}
        className="rounded-lg"
      >
        {busy ? "Saving..." : "Mark as read"}
      </Button>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
