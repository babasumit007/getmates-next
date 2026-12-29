"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import ConfirmModal from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SignOutButton() {
  const router = useRouter();
  const t = useTranslations("Navigation");
  const toast = useToast();
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setError("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        setError(signOutError.message);
        toast.error(signOutError.message);
        return;
      }

      setConfirmOpen(false);
      toast.success("Signed out.");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Could not sign out.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-bold text-white hover:bg-[#6D28D9]"
      >
        {t("signOut")}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <ConfirmModal
        open={confirmOpen}
        title="Sign out?"
        description="You'll need to sign in again to access your plans and groups."
        confirmLabel={t("signOut")}
        variant="default"
        busy={busy}
        onConfirm={signOut}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
