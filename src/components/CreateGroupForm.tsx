"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { groupSchema } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ButtonSpinner } from "@/components/AppLoader";
import BlockingLoader from "@/components/BlockingLoader";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { z } from "zod";

type GroupFormValues = z.input<typeof groupSchema>;

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#e5e2ed] bg-white px-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15";
const fieldClass = "block text-sm font-semibold text-[#302d43]";

export default function CreateGroupForm() {
  const router = useRouter();
  const t = useTranslations("Groups");
  const toast = useToast();
  const [submitError, setSubmitError] = useState("");
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: "", description: "" },
  });
  const description = useWatch({ control, name: "description" }) ?? "";
  const wordCount = description.trim() ? description.trim().split(/\s+/).length : 0;

  async function submit(values: GroupFormValues) {
    setSubmitError("");
    try {
      const { data: groupId, error } = await createSupabaseBrowserClient().rpc("create_group", {
        p_name: values.name,
        p_description: values.description || null,
      });

      if (error) throw error;
      if (!groupId) throw new Error("Group creation returned no identifier.");

      toast.success("Group created!");
      router.push(`/groups/${groupId}`);
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Could not create this group.";
      setSubmitError(msg);
      toast.error(msg);
    }
  }

  return (
    <>
      <BlockingLoader open={isSubmitting} label="Creating group..." />
      <form onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
      {submitError && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {submitError}
        </p>
      )}
      <Card>
        <CardContent className="grid gap-5 p-5 sm:p-7">
          <label className={fieldClass}>
            {t("nameLabel")} *
            <input
              {...register("name")}
              placeholder={t("namePlaceholder")}
              maxLength={100}
              className={inputClass}
            />
            {errors.name && <FieldError>{errors.name.message}</FieldError>}
          </label>
          <label className={fieldClass}>
            <span className="flex items-center justify-between gap-3">
              {t("descriptionLabel")}
              <span className={`text-xs ${wordCount > 50 ? "text-red-600" : "text-[#6b6880]"}`}>
                {t("descriptionWordCount", { count: wordCount })}
              </span>
            </span>
            <textarea
              {...register("description")}
              rows={4}
              placeholder={t("descriptionPlaceholder")}
              className="mt-1.5 w-full resize-y rounded-xl border border-[#e5e2ed] bg-white px-3 py-3 text-sm outline-none focus:border-[#a78bfa] focus:ring-2 focus:ring-[#7c3aed]/15"
            />
            {errors.description && <FieldError>{errors.description.message}</FieldError>}
          </label>
        </CardContent>
      </Card>
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => router.push("/groups")}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 rounded-xl bg-[#7c3aed] px-5 text-white hover:bg-[#6d28d9]"
        >
          {isSubmitting ? <ButtonSpinner /> : <Plus aria-hidden="true" className="size-4" />}
          {isSubmitting ? t("submitting") : t("submit")}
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
