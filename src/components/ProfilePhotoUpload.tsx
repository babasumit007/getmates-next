"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, Upload } from "lucide-react";
import BlockingLoader from "@/components/BlockingLoader";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import {
  compressProfileImage,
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
  const router = useRouter();
  const [photoUrl, setPhotoUrl] = useState(initialPhotoUrl);
  const toast = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const submittingRef = useRef(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Input, unknown, Output>({ resolver: zodResolver(photoSchema) });

  const selectedFiles = useWatch({ control, name: "photo" });
  const selectedFile =
    selectedFiles && selectedFiles.length === 1 ? selectedFiles[0] : null;

  useEffect(() => {
    if (!selectedFile || !["image/jpeg", "image/png", "image/webp"].includes(selectedFile.type)) {
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    const frame = window.requestAnimationFrame(() => setPreviewUrl(objectUrl));
    return () => {
      window.cancelAnimationFrame(frame);
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const activeImageUrl = selectedFile && previewUrl ? previewUrl : photoUrl;

  async function submit({ photo }: Output) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setUploading(true);
    try {
      const originalSize = photo.size;
      const optimized =
        originalSize > MAX_PROFILE_PHOTO_BYTES ? await compressProfileImage(photo) : photo;

      const body = new FormData();
      body.set("photo", optimized);
      const response = await fetch("/api/users/me/photo", { method: "POST", body });
      const result = (await response.json().catch(() => ({}))) as {
        photoUrl?: string;
        message?: string;
        error?: string;
      };
      if (!response.ok || !result.photoUrl) {
        throw new Error(
          result.error ?? result.message ?? "Could not upload your photo.",
        );
      }

      setPhotoUrl(result.photoUrl);
      setPreviewUrl(null);
      reset();
      onUploaded?.(result.photoUrl);
      toast.success(result.message ?? "Profile photo updated.");
      router.refresh();
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Could not upload your photo.";
      toast.error(errMsg);
    } finally {
      submittingRef.current = false;
      setUploading(false);
    }
  }

  return (
    <>
      <BlockingLoader open={uploading} label="Uploading photo..." />
      <form
        onSubmit={(event) => {
          if (submittingRef.current) {
            event.preventDefault();
            return;
          }
          void handleSubmit(submit)(event);
        }}
        noValidate
        aria-busy={uploading}
        className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left"
      >
        <div
          role={activeImageUrl ? "img" : undefined}
          aria-label={activeImageUrl ? "Profile photo preview" : undefined}
          className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full bg-[#e8defd] text-[#6d28d9] ring-4 ring-[#f1edff] sm:size-20"
          style={
            activeImageUrl
              ? {
                  backgroundImage: `url("${activeImageUrl}")`,
                  backgroundPosition: "center",
                  backgroundSize: "cover",
                }
              : undefined
          }
        >
          {!activeImageUrl && <Camera aria-hidden="true" className="size-8 sm:size-7" />}
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-sm font-bold text-[#17152b]">Profile photo</p>
            <p className="mt-0.5 text-xs text-[#6b6880]">
              JPEG, PNG, or WebP image.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label
              aria-disabled={uploading}
              className={`inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#e5e2ed] bg-[#f7f6fb] px-4 text-xs font-bold text-[#6d28d9] transition-colors sm:w-auto ${
                uploading
                  ? "pointer-events-none opacity-60"
                  : "cursor-pointer hover:bg-[#f1edff]"
              }`}
            >
              <Camera aria-hidden="true" className="mr-2 size-4 shrink-0" />
              <span className="truncate">{selectedFile ? selectedFile.name : "Choose photo"}</span>
              <input
                {...register("photo")}
                type="file"
                disabled={uploading}
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
              />
            </label>
            <Button
              type="submit"
              disabled={uploading || !selectedFile}
              className="h-10 w-full rounded-xl bg-[#7c3aed] px-4 text-xs font-bold text-white hover:bg-[#6d28d9] sm:w-auto"
            >
              <Upload aria-hidden="true" className="size-3.5" />
              Upload photo
            </Button>
          </div>

          {errors.photo && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {errors.photo.message}
            </p>
          )}
        </div>
      </form>
    </>
  );
}
