"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera } from "lucide-react";
import { ButtonSpinner } from "@/components/AppLoader";
import { Button } from "@/components/ui/button";
import {
  compressProfileImage,
  formatBytesKb,
  MAX_PROFILE_PHOTO_BYTES,
} from "@/lib/imageCompressor";

const photoSchema = z.object({
  photo: z
    .custom<FileList>(
      (value) => typeof FileList !== "undefined" && value instanceof FileList,
      "Choose an image.",
    )
    .refine((files) => files.length === 1, "Choose one image.")
    .refine(
      (files) =>
        files.length === 1 && ["image/jpeg", "image/png", "image/webp"].includes(files[0].type),
      "Use a JPEG, PNG, or WebP image.",
    )
    .transform((files) => files[0]),
});

type Input = z.input<typeof photoSchema>;
type Output = z.output<typeof photoSchema>;

export default function ProfilePhotoUpload({
  initialPhotoUrl,
  onUploaded,
}: {
  initialPhotoUrl: string | null;
  onUploaded?: (photoUrl: string) => void;
}) {
  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Input, unknown, Output>({ resolver: zodResolver(photoSchema) });

  async function submit({ photo }: Output) {
    setMessage("");
    setUploading(true);
    try {
      const originalSize = photo.size;
      const optimized =
        originalSize > MAX_PROFILE_PHOTO_BYTES ? await compressProfileImage(photo) : photo;

      const body = new FormData();
      body.set("photo", optimized);
      const response = await fetch("/api/users/me/photo", { method: "POST", body });
      const result = (await response.json()) as { photoUrl?: string; error?: string };
      if (!response.ok || !result.photoUrl) {
        throw new Error(result.error ?? "Could not upload your photo.");
      }

      setPhotoUrl(result.photoUrl);
      onUploaded?.(result.photoUrl);
      setMessage(
        originalSize > MAX_PROFILE_PHOTO_BYTES
          ? `Profile photo updated (compressed ${formatBytesKb(originalSize)} → ${formatBytesKb(optimized.size)}).`
          : `Profile photo updated (${formatBytesKb(optimized.size)}).`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload your photo.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-wrap items-center gap-4">
      <div
        role={photoUrl ? "img" : undefined}
        aria-label={photoUrl ? "Current profile photo" : undefined}
        className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8defd] text-2xl font-black text-[#6d28d9]"
        style={
          photoUrl
            ? {
                backgroundImage: `url("${photoUrl}")`,
                backgroundPosition: "center",
                backgroundSize: "cover",
              }
            : undefined
        }
      >
        {!photoUrl && <Camera aria-hidden="true" className="size-7" />}
      </div>
      <div className="min-w-0 flex-1">
        <label className="block text-sm font-semibold">
          Profile photo
          <input
            {...register("photo")}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#f1edff] file:px-3 file:py-2 file:font-semibold file:text-[#6d28d9]"
          />
        </label>
        {errors.photo && <p role="alert" className="mt-1 text-xs text-red-600">{errors.photo.message}</p>}
        <p className="mt-1 text-xs text-[#89859a]">
          JPEG, PNG or WebP. Automatically compressed to ≤120 KB before upload.
        </p>
        {message && <p role="status" className="mt-1 text-xs text-[#6b6880]">{message}</p>}
      </div>
      <Button type="submit" disabled={uploading} variant="outline" className="rounded-xl">
        {uploading && <ButtonSpinner className="text-[#7c3aed]" />}
        {uploading ? "Uploading..." : "Upload"}
      </Button>
    </form>
  );
}
