"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { genderOptions, onboardingSchema, parseInterestsList } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import DateInput from "@/components/DateInput";
import ProfilePhotoUpload from "@/components/ProfilePhotoUpload";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type Values = z.infer<typeof onboardingSchema>;

const fieldClass = "block text-sm font-semibold text-[#302d43]";
const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15";

export default function OnboardingForm({
  userId,
  initialName,
  initialCity,
  initialPhotoUrl,
}: {
  userId: string;
  initialName: string;
  initialCity: string;
  initialPhotoUrl: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      displayName: initialName,
      gender: "prefer_not_to_say",
      dateOfBirth: "",
      city: initialCity,
      profession: "",
      interests: "",
    },
  });
  const interestsValue = useWatch({ control, name: "interests" }) ?? "";
  const tags = parseInterestsList(interestsValue);

  async function submit(values: Values) {
    setError("");
    setSaving(true);
    try {
      const { error: updateError } = await createSupabaseBrowserClient()
        .from("profiles")
        .update({
          display_name: values.displayName,
          gender: values.gender,
          date_of_birth: values.dateOfBirth,
          city: values.city,
          profession: values.profession,
          interests: parseInterestsList(values.interests),
          onboarding_completed_at: new Date().toISOString(),
        })
        .eq("id", userId);
      if (updateError) throw updateError;
      toast.success("Profile setup complete!");
      router.replace("/dashboard");
      router.refresh();
    } catch (caught) {
      const errMsg = caught instanceof Error ? caught.message : "Could not complete onboarding.";
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <BlockingLoader open={saving} label="Saving your profile..." />
      <Card>
        <CardContent className="p-5 sm:p-7">
          <ProfilePhotoUpload initialPhotoUrl={initialPhotoUrl} />
        </CardContent>
      </Card>
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <Card>
          <CardContent className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <label className={fieldClass}>
              Full name *
              <input {...register("displayName")} className={inputClass} />
              <FieldError>{errors.displayName?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              Gender *
              <select {...register("gender")} className={inputClass}>
                {genderOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldError>{errors.gender?.message}</FieldError>
            </label>
            <div className={fieldClass}>
              <label htmlFor="onboarding-dob">Date of birth (DD-MM-YYYY) *</label>
              <div className="mt-1.5">
                <Controller
                  control={control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <DateInput
                      id="onboarding-dob"
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              <FieldError>{errors.dateOfBirth?.message}</FieldError>
            </div>
            <label className={fieldClass}>
              City *
              <input {...register("city")} placeholder="e.g. Bengaluru" className={inputClass} />
              <FieldError>{errors.city?.message}</FieldError>
            </label>
            <label className={`${fieldClass} sm:col-span-2`}>
              Profession *
              <input {...register("profession")} placeholder="e.g. Product designer, Software engineer" className={inputClass} />
              <FieldError>{errors.profession?.message}</FieldError>
            </label>
            <label className={`${fieldClass} sm:col-span-2`}>
              Interests (optional, comma-separated)
              <input
                {...register("interests")}
                placeholder="e.g. Trekking, Coffee, Board games, Badminton"
                className={inputClass}
              />
              {tags.length > 0 && (
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#f1edff] px-2.5 py-0.5 text-xs font-semibold text-[#6d28d9]"
                    >
                      {tag}
                    </span>
                  ))}
                </span>
              )}
              <FieldError>{errors.interests?.message}</FieldError>
            </label>
          </CardContent>
        </Card>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving} className="h-11 rounded-xl bg-[#7c3aed] px-6 text-white hover:bg-[#6d28d9]">
            {saving && <ButtonSpinner />}
            {saving ? "Saving..." : "Finish setup"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <span role="alert" className="mt-1 block text-xs text-red-600">{children}</span>;
}
