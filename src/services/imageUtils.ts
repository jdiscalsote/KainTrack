export interface CompressedImageResult {
  base64: string;
  mimeType: "image/jpeg";
  previewDataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

const MAX_WIDTH = 768;
const JPEG_QUALITY = 0.7;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode the selected image."));
    };
    img.src = url;
  });
}

/**
 * Compresses an image client-side to max width 768px and JPEG quality 0.7
 * before uploading to the Gemini proxy route.
 */
export async function compressImageFile(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }

  let sourceWidth = 0;
  let sourceHeight = 0;
  let drawSource: CanvasImageSource;
  let cleanupBitmap: (() => void) | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanupBitmap = () => bitmap.close();
    } catch {
      const img = await loadImageElement(file);
      sourceWidth = img.naturalWidth;
      sourceHeight = img.naturalHeight;
      drawSource = img;
    }
  } else {
    const img = await loadImageElement(file);
    sourceWidth = img.naturalWidth;
    sourceHeight = img.naturalHeight;
    drawSource = img;
  }

  try {
    const scale = sourceWidth > MAX_WIDTH ? MAX_WIDTH / sourceWidth : 1;
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable for image compression.");
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const previewDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const base64 = previewDataUrl.split(",")[1] ?? "";
    const byteLength = Math.ceil((base64.length * 3) / 4);

    return {
      base64,
      mimeType: "image/jpeg",
      previewDataUrl,
      width: targetWidth,
      height: targetHeight,
      sizeKb: Math.max(1, Math.round(byteLength / 1024)),
    };
  } finally {
    if (cleanupBitmap) {
      cleanupBitmap();
    }
  }
}

export function compressVideoFrame(
  video: HTMLVideoElement
): CompressedImageResult {
  const sourceWidth = video.videoWidth || 768;
  const sourceHeight = video.videoHeight || 576;
  const scale = sourceWidth > MAX_WIDTH ? MAX_WIDTH / sourceWidth : 1;
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable for camera capture.");
  }

  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
  const previewDataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  const base64 = previewDataUrl.split(",")[1] ?? "";
  const byteLength = Math.ceil((base64.length * 3) / 4);

  return {
    base64,
    mimeType: "image/jpeg",
    previewDataUrl,
    width: targetWidth,
    height: targetHeight,
    sizeKb: Math.max(1, Math.round(byteLength / 1024)),
  };
}
