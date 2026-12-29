import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireUser } from "@/lib/authorization";

const PROFILE_PHOTO_BUCKET = "profile-photos";
const MAX_PROFILE_PHOTO_BYTES = 120 * 1024;

function getImageType(bytes: Uint8Array) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { extension: "jpg", contentType: "image/jpeg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { extension: "png", contentType: "image/png" };
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { extension: "webp", contentType: "image/webp" };
  }
  return null;
}

export async function POST(request: NextRequest) {
  let session: Awaited<ReturnType<typeof requireUser>>;
  try {
    session = await requireUser();
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_PROFILE_PHOTO_BYTES + 65536) {
    return NextResponse.json(
      { error: "Profile image must not exceed 120 KB." },
      { status: 413 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("photo");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No photo uploaded." }, { status: 400 });
  }
  if (file.size > MAX_PROFILE_PHOTO_BYTES) {
    return NextResponse.json(
      { error: "Profile image must not exceed 120 KB." },
      { status: 413 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = getImageType(bytes);
  if (!image || (file.type && file.type !== image.contentType)) {
    return NextResponse.json(
      { error: "Upload a valid JPEG, PNG, or WebP image." },
      { status: 400 },
    );
  }

  const objectPath = `${session.user.id}/${crypto.randomUUID()}.${image.extension}`;
  const storage = session.supabase.storage.from(PROFILE_PHOTO_BUCKET);
  const { error: uploadError } = await storage.upload(objectPath, file, {
    contentType: image.contentType,
    cacheControl: "31536000",
    upsert: false,
  });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: currentProfile, error: currentProfileError } = await session.supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", session.user.id)
    .single();

  if (currentProfileError) {
    const { error: cleanupError } = await storage.remove([objectPath]);
    if (cleanupError) {
      console.error("Could not clean up profile photo after profile lookup failed.", {
        error: cleanupError.message,
        objectPath,
      });
    }
    return NextResponse.json({ error: currentProfileError.message }, { status: 500 });
  }

  const { data: photo } = storage.getPublicUrl(objectPath);
  const { error: profileUpdateError } = await session.supabase
    .from("profiles")
    .update({ avatar_path: objectPath, avatar_url: photo.publicUrl })
    .eq("id", session.user.id);

  if (profileUpdateError) {
    const { error: cleanupError } = await storage.remove([objectPath]);
    if (cleanupError) {
      console.error("Could not clean up profile photo after profile update failed.", {
        error: cleanupError.message,
        objectPath,
      });
    }
    return NextResponse.json({ error: profileUpdateError.message }, { status: 500 });
  }

  const previousPath = currentProfile.avatar_path;
  if (previousPath && previousPath.startsWith(`${session.user.id}/`)) {
    const { error: deleteError } = await storage.remove([previousPath]);
    if (deleteError) {
      console.error("Could not delete the previous profile photo.", {
        error: deleteError.message,
        objectPath: previousPath,
      });
    }
  }

  return NextResponse.json({
    photoUrl: photo.publicUrl,
    message: "Profile photo updated successfully.",
  });
}
