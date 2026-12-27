"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type Values = z.infer<typeof profileSchema>;
type ProfileValues = Values;

const fieldClass = "block text-sm font-semibold text-[#302d43]";
const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15";

export default function ProfileForm({
  userId,
  profile,
}: {
  userId: string;
  profile: ProfileValues;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  });

  async function submit(values: Values) {
    setSaving(true);
    setMessage("");
    try {
      const { data, error } = await createSupabaseBrowserClient()
        .from("profiles")
        .update({
          display_name: values.displayName,
          username: values.username || null,
          bio: values.bio || null,
          city: values.city || null,
          country_code: values.countryCode.toUpperCase() || null,
        })
        .eq("id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("The profile could not be found.");
      setMessage("Profile saved.");
      router.refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {message && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${message === "Profile saved." ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {message}
        </p>
      )}
      <Card>
        <CardContent className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
          <label className={fieldClass}>
            Display name
            <input {...register("displayName")} className={inputClass} />
            <FieldError>{errors.displayName?.message}</FieldError>
          </label>
          <label className={fieldClass}>
            Username
            <input {...register("username")} placeholder="Your unique username" className={inputClass} />
            <FieldError>{errors.username?.message}</FieldError>
          </label>
          <label className={`${fieldClass} sm:col-span-2`}>
            About you
            <textarea
              {...register("bio")}
              rows={4}
              placeholder="A little about what you enjoy..."
              className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-3 text-sm outline-none focus:ring-2 focus:ring-[#7c3aed]/15"
            />
            <FieldError>{errors.bio?.message}</FieldError>
          </label>
          <label className={fieldClass}>
            City
            <input {...register("city")} placeholder="e.g. Bengaluru" className={inputClass} />
            <FieldError>{errors.city?.message}</FieldError>
          </label>
          <label className={fieldClass}>
            Country code
            <input {...register("countryCode")} maxLength={2} placeholder="IN" className={inputClass} />
            <FieldError>{errors.countryCode?.message}</FieldError>
          </label>
        </CardContent>
      </Card>
      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="h-11 rounded-xl bg-[#7c3aed] px-5 text-white hover:bg-[#6d28d9]">
          {saving ? "Saving..." : "Save profile"}
        </Button>
      </div>
    </form>
  );
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <span role="alert" className="mt-1 block text-xs text-red-600">{children}</span>;
}
