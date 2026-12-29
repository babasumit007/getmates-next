export const MAX_PROFILE_PHOTO_BYTES = 120 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const DIMENSION_STEPS = [640, 480, 360, 280];
const QUALITY_STEPS = [0.85, 0.72, 0.6, 0.48, 0.35];

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read this image file."));
    };
    image.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not compress this image."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

export async function compressProfileImage(file: File): Promise<File> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Use a JPEG, PNG, or WebP image.");
  }

  if (file.size <= MAX_PROFILE_PHOTO_BYTES) {
    return file;
  }

  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Image compression is not supported in this browser.");
  }

  for (const maxDimension of DIMENSION_STEPS) {
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, quality);
      if (blob.size <= MAX_PROFILE_PHOTO_BYTES) {
        const baseName = file.name.replace(/\.[^.]+$/, "") || "profile-photo";
        return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
      }
    }
  }

  throw new Error("Could not compress this image below 120 KB. Please choose a smaller photo.");
}

export function formatBytesKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
