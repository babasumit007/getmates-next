"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { genderOptions, parseInterestsList, profileSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import DateInput from "@/components/DateInput";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type Values = z.infer<typeof profileSchema>;

const fieldClass = "block min-w-0 text-sm font-semibold text-[#302d43]";
const inputClass =
  "mt-1.5 h-11 w-full min-w-0 rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15";

export default function ProfileForm({
  userId,
  profile,
}: {
  userId: string;
  profile: Values;
}) {
  const router = useRouter();
  const toast = useToast();
  const [savedUsername, setSavedUsername] = useState(profile.username.trim());
  const [savedGender, setSavedGender] = useState(profile.gender);
  const [savedDateOfBirth, setSavedDateOfBirth] = useState(profile.dateOfBirth);
  const [saving, setSaving] = useState(false);
  const isUsernameLocked = savedUsername.length > 0;
  const isGenderLocked = savedGender.length > 0;
  const isDobLocked = savedDateOfBirth.length > 0;
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  });
  const bioValue = useWatch({ control, name: "bio" }) ?? "";

  async function submit(values: Values) {
    setSaving(true);
    try {
      const nextUsername = values.username.trim();
      const { data, error } = await createSupabaseBrowserClient()
        .from("profiles")
        .update({
          display_name: values.displayName.trim() || null,
          ...(isUsernameLocked ? {} : { username: nextUsername || null }),
          bio: values.bio || null,
          city: values.city || null,
          country_code: values.countryCode.toUpperCase() || null,
          ...(isGenderLocked ? {} : { gender: values.gender || null }),
          ...(isDobLocked ? {} : { date_of_birth: values.dateOfBirth || null }),
          profession: values.profession || null,
          interests: parseInterestsList(values.interests),
        })
        .eq("id", userId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("The profile could not be found.");
      if (!isUsernameLocked && nextUsername) {
        setSavedUsername(nextUsername);
      }
      if (!isGenderLocked && values.gender) {
        setSavedGender(values.gender);
      }
      if (!isDobLocked && values.dateOfBirth) {
        setSavedDateOfBirth(values.dateOfBirth);
      }
      toast.success("Profile saved.");
      router.refresh();
    } catch (caught) {
      const pgError = caught as { code?: string; message?: string } | null;
      const code = pgError?.code ?? "";
      const rawMessage = pgError?.message ?? "";
      if (
        code === "23505" ||
        rawMessage.includes("profiles_username_lower_idx")
      ) {
        const duplicateMsg = "That username is already taken.";
        setError("username", { type: "manual", message: duplicateMsg });
        toast.error(duplicateMsg);
        return;
      }
      const errMsg = rawMessage || "Could not save your profile.";
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <BlockingLoader open={saving} label="Saving profile..." />
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {/* Basic Info */}
      <Card>
        <CardContent className="space-y-5 p-4 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#17152b]">Basic info</h2>
            <p className="mt-0.5 text-xs text-[#6b6880]">
              How other GetMates members recognize you.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            <label className={fieldClass}>
              Display name
              <input
                {...register("displayName")}
                placeholder="Add your display name"
                className={inputClass}
              />
              <FieldError>{errors.displayName?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              <span className="flex items-center justify-between gap-2">
                <span>Username</span>
                {isUsernameLocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6b6880]">
                    <Lock aria-hidden="true" className="size-3" />
                    Locked
                  </span>
                )}
              </span>
              <input
                {...register("username")}
                disabled={isUsernameLocked}
                placeholder="Your unique username"
                className={
                  isUsernameLocked
                    ? `${inputClass} cursor-not-allowed bg-[#f7f6fb] text-[#6b6880]`
                    : inputClass
                }
              />
              <span className="mt-1 block text-[11px] font-normal text-[#6b6880]">
                {isUsernameLocked
                  ? "Username cannot be changed once set."
                  : "Choose carefully — cannot be changed once set."}
              </span>
              <FieldError>{errors.username?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              <span className="flex items-center justify-between gap-2">
                <span>Gender</span>
                {isGenderLocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6b6880]">
                    <Lock aria-hidden="true" className="size-3" />
                    Locked
                  </span>
                )}
              </span>
              <select
                {...register("gender")}
                disabled={isGenderLocked}
                className={
                  isGenderLocked
                    ? `${inputClass} cursor-not-allowed bg-[#f7f6fb] text-[#6b6880]`
                    : inputClass
                }
              >
                <option value="">Select gender</option>
                {genderOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] font-normal text-[#6b6880]">
                {isGenderLocked
                  ? "Gender cannot be changed once set."
                  : "Choose carefully — cannot be changed once set."}
              </span>
              <FieldError>{errors.gender?.message}</FieldError>
            </label>
            <div className={fieldClass}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="profile-dob">Date of birth (DD-MM-YYYY)</label>
                {isDobLocked && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6b6880]">
                    <Lock aria-hidden="true" className="size-3" />
                    Locked
                  </span>
                )}
              </div>
              <div className="mt-1.5">
                <Controller
                  control={control}
                  name="dateOfBirth"
                  render={({ field }) => (
                    <DateInput
                      id="profile-dob"
                      value={field.value}
                      disabled={isDobLocked}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
              <span className="mt-1 block text-[11px] font-normal text-[#6b6880]">
                {isDobLocked
                  ? "Date of birth cannot be changed once set."
                  : "Choose carefully — cannot be changed once set."}
              </span>
              <FieldError>{errors.dateOfBirth?.message}</FieldError>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Location & Work */}
      <Card>
        <CardContent className="space-y-5 p-4 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#17152b]">Location & work</h2>
            <p className="mt-0.5 text-xs text-[#6b6880]">
              Helps match you with nearby plans and people.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
            <label className={fieldClass}>
              Profession
              <input
                {...register("profession")}
                placeholder="e.g. Designer"
                className={inputClass}
              />
              <FieldError>{errors.profession?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              City
              <input
                {...register("city")}
                placeholder="e.g. Bengaluru"
                className={inputClass}
              />
              <FieldError>{errors.city?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              Country code
              <input
                {...register("countryCode")}
                maxLength={2}
                placeholder="IN"
                className={`${inputClass} uppercase`}
              />
              <FieldError>{errors.countryCode?.message}</FieldError>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* About & Interests */}
      <Card>
        <CardContent className="space-y-5 p-4 sm:p-6">
          <div>
            <h2 className="text-base font-extrabold text-[#17152b]">About & interests</h2>
            <p className="mt-0.5 text-xs text-[#6b6880]">
              Share what you enjoy so hosts and squads know your vibe.
            </p>
          </div>
          <div className="space-y-4">
            <label className={fieldClass}>
              Interests (comma-separated)
              <input
                {...register("interests")}
                placeholder="e.g. Trekking, Board games, Coffee, Cricket"
                className={inputClass}
              />
              <FieldError>{errors.interests?.message}</FieldError>
            </label>
            <label className={fieldClass}>
              <span className="flex items-center justify-between gap-2">
                <span>About you</span>
                <span
                  className={`text-xs font-medium ${
                    bioValue.length > 500 ? "text-red-600" : "text-[#89859a]"
                  }`}
                >
                  {bioValue.length}/500
                </span>
              </span>
              <textarea
                {...register("bio")}
                rows={4}
                maxLength={500}
                placeholder="A little about what you enjoy..."
                className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
              />
              <FieldError>{errors.bio?.message}</FieldError>
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={saving}
          className="h-11 w-full rounded-xl bg-[#7c3aed] px-6 text-sm font-bold text-white hover:bg-[#6d28d9] sm:w-auto"
        >
          {saving && <ButtonSpinner />}
          {saving ? "Saving..." : "Save profile"}
        </Button>
      </div>
    </form>
    </>
  );
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <span role="alert" className="mt-1 block text-xs font-medium text-red-600">
      {children}
    </span>
  );
}
