"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import { activityCategories, activitySchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import DateTimeInput from "@/components/DateTimeInput";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type ActivityFormValues = z.input<typeof activitySchema>;
type GroupOption = { id: string; name: string };

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15";
const fieldClass = "block text-sm font-semibold text-[#302d43]";

export default function CreateActivityForm({
  categories = [...activityCategories],
  groups = [],
}: {
  categories?: string[];
  groups?: GroupOption[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      title: "",
      description: "",
      category: categories[0] ?? activityCategories[0],
      startsAt: "",
      endsAt: "",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      locationName: "",
      city: "",
      minParticipants: "",
      maxParticipants: "",
      visibility: "public",
      groupId: "",
    },
  });
  const visibility = useWatch({ control, name: "visibility" });

  async function submit(values: ActivityFormValues) {
    setSubmitError("");
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: created, error: createError } = await supabase
        .from("activities")
        .insert({
          title: values.title.trim(),
          description: values.description.trim() || null,
          category: values.category,
          starts_at: new Date(values.startsAt).toISOString(),
          ends_at: values.endsAt ? new Date(values.endsAt).toISOString() : null,
          timezone: values.timezone,
          location_name: values.locationName.trim() || null,
          city: values.city.trim() || null,
          min_participants: values.minParticipants ? Number(values.minParticipants) : null,
          max_participants: values.maxParticipants ? Number(values.maxParticipants) : null,
          visibility: values.visibility,
          group_id: values.groupId || null,
        })
        .select("id")
        .single();

      if (createError) throw createError;

      const { error: publishError } = await supabase
        .from("activities")
        .update({ status: "published" })
        .eq("id", created.id);

      if (publishError) {
        const msg = `Your activity was saved as a draft but could not be published: ${publishError.message}`;
        setSubmitError(msg);
        toast.error(msg);
        return;
      }

      toast.success("Activity published!");
      router.push(`/activities/${created.id}`);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not create this activity.";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <BlockingLoader open={saving} label="Publishing activity..." />
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {submitError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {submitError}
        </p>
      )}
      <Card>
        <CardContent className="grid gap-5 p-5 sm:p-7">
          <label className={fieldClass}>
            Activity name
            <input {...register("title")} placeholder="e.g. Sunday morning hike" className={inputClass} />
            {errors.title && <FieldError>{errors.title.message}</FieldError>}
          </label>
          <label className={fieldClass}>
            What are you planning?
            <textarea
              {...register("description")}
              rows={4}
              placeholder="Share what people can expect..."
              className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
            />
            {errors.description && <FieldError>{errors.description.message}</FieldError>}
          </label>
          <label className={fieldClass}>
            Category
            <select {...register("category")} className={inputClass}>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            {errors.category && <FieldError>{errors.category.message}</FieldError>}
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className={fieldClass}>
              <label htmlFor="activity-starts" className="flex items-center gap-2">
                <CalendarDays className="size-4 text-[#7c3aed]" />
                Starts (DD-MM-YYYY)
              </label>
              <div className="mt-1.5">
                <Controller
                  control={control}
                  name="startsAt"
                  render={({ field }) => (
                    <DateTimeInput id="activity-starts" value={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
              {errors.startsAt && <FieldError>{errors.startsAt.message}</FieldError>}
            </div>
            <div className={fieldClass}>
              <label htmlFor="activity-ends" className="flex items-center gap-2">
                <CalendarDays className="size-4 text-[#7c3aed]" />
                Ends (optional)
              </label>
              <div className="mt-1.5">
                <Controller
                  control={control}
                  name="endsAt"
                  render={({ field }) => (
                    <DateTimeInput id="activity-ends" value={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
              {errors.endsAt && <FieldError>{errors.endsAt.message}</FieldError>}
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={fieldClass}>
              <span className="flex items-center gap-2">
                <MapPin className="size-4 text-[#7c3aed]" />
                Venue (optional)
              </span>
              <input {...register("locationName")} placeholder="Meeting point or venue" className={inputClass} />
              {errors.locationName && <FieldError>{errors.locationName.message}</FieldError>}
            </label>
            <label className={fieldClass}>
              City (optional)
              <input {...register("city")} placeholder="e.g. Mumbai" className={inputClass} />
              {errors.city && <FieldError>{errors.city.message}</FieldError>}
            </label>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={fieldClass}>
              Min participants (optional)
              <input {...register("minParticipants")} type="number" min={1} max={10000} placeholder="e.g. 2" className={inputClass} />
              {errors.minParticipants && <FieldError>{errors.minParticipants.message}</FieldError>}
            </label>
            <label className={fieldClass}>
              Participant limit (optional)
              <input {...register("maxParticipants")} type="number" min={1} max={10000} placeholder="No limit" className={inputClass} />
              {errors.maxParticipants && <FieldError>{errors.maxParticipants.message}</FieldError>}
            </label>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={fieldClass}>
              Who can join?
              <select {...register("visibility")} className={inputClass}>
                <option value="public">Anyone can find and join</option>
                <option value="invite_only">Invite / request only</option>
                {groups.length > 0 && <option value="group_only">Group members only</option>}
              </select>
              {errors.visibility && <FieldError>{errors.visibility.message}</FieldError>}
            </label>
            {(visibility === "group_only" || groups.length > 0) && (
              <label className={fieldClass}>
                Group {visibility === "group_only" ? "*" : "(optional)"}
                <select {...register("groupId")} className={inputClass}>
                  <option value="">No group</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                {errors.groupId && <FieldError>{errors.groupId.message}</FieldError>}
              </label>
            )}
          </div>
        </CardContent>
      </Card>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" disabled={saving} onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving} className="h-11 rounded-xl bg-[#7c3aed] px-5 text-white hover:bg-[#6d28d9]">
          {saving && <ButtonSpinner />}
          {saving ? "Publishing..." : "Publish activity"}
        </Button>
      </div>
    </form>
    </>
  );
}

function FieldError({ children }: { children?: string }) {
  if (!children) return null;
  return <span role="alert" className="mt-1 block text-xs font-medium text-red-600">{children}</span>;
}
