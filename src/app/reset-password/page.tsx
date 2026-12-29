"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import { useToast } from "@/components/ToastProvider";
import { Lock, ArrowRight } from "lucide-react";
import { passwordResetSchema } from "@/lib/validation";

type Values = z.infer<typeof passwordResetSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors: fieldErrors },
  } = useForm<Values>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const submit = async (values: Values) => {
    setError("");
    setMessage("");

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password: values.password });
      if (updateError) throw updateError;

      setMessage("Password updated. You can now continue to your account.");
      toast.success("Password updated successfully.");
      window.setTimeout(() => router.replace("/dashboard"), 1200);
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : "Password reset failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#17152B] flex items-center justify-center px-4">
      <BlockingLoader open={loading} label="Updating password..." />
      <form
        onSubmit={handleSubmit(submit)}
        noValidate
        className="w-full max-w-md rounded-3xl bg-white p-6 text-[#17152B] space-y-4"
      >
        <h1 className="text-xl font-black">Reset Password</h1>
        {error && <p className="text-sm text-[#FF5A5F]">{error}</p>}
        {message && <p className="text-sm text-emerald-700">{message}</p>}
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6880]" />
          <input
            {...register("password")}
            type="password"
            placeholder="New password"
            autoComplete="new-password"
            aria-invalid={Boolean(fieldErrors.password)}
            className="w-full pl-9 pr-3 py-3 rounded-xl border bg-[#FAF9F6]"
          />
        </div>
        {fieldErrors.password && <p role="alert" className="text-xs text-red-600">{fieldErrors.password.message}</p>}
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B6880]" />
          <input
            {...register("confirmPassword")}
            type="password"
            placeholder="Confirm new password"
            autoComplete="new-password"
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            className="w-full pl-9 pr-3 py-3 rounded-xl border bg-[#FAF9F6]"
          />
        </div>
        {fieldErrors.confirmPassword && <p role="alert" className="text-xs text-red-600">{fieldErrors.confirmPassword.message}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-[#7C3AED] text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading && <ButtonSpinner />}
          {loading ? "Updating..." : "Reset Password"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </main>
  );
}
