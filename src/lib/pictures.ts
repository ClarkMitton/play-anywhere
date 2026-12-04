// Every lesson picture is shrunk in the browser before it is uploaded, to the
// size of the screen it is shown on. A phone photo can be 4 to 8 MB; on the
// big screen nobody can see more than about 1920 pixels across, and on the
// room's portrait touch screens and on tablets about 1280. Learner-side
// pictures matter most: every tablet downloads its own copy.
//
// Rules:
//  - big screen (Host): longest side at most 1920 px, JPEG quality 0.8;
//  - learner side (touch screens, tablets): at most 1280 px, quality 0.75;
//  - a picture with see-through parts stays see-through (WebP, not JPEG);
//  - animated GIFs and SVG drawings are left as they are;
//  - if shrinking would not make the file smaller, the original is kept.

export type PictureTarget = "host" | "learner";

/**
 * How long screens may keep a lesson file before asking again: a year. Every
 * upload gets a new name (a time stamp is added), so a file never changes
 * under the same address and there is nothing to go stale. A tablet that has
 * seen a picture once, in this class or a later one, does not download it again.
 */
export const LESSON_MEDIA_CACHE = "31536000";

export const PICTURE_RULES: Record<PictureTarget, { maxPx: number; quality: number }> = {
  host: { maxPx: 1920, quality: 0.8 },
  learner: { maxPx: 1280, quality: 0.75 },
};

const LEAVE_ALONE = new Set(["image/gif", "image/svg+xml"]);

/** Width and height that fit inside maxPx on the longest side, never enlarged. */
export function fitWithin(w: number, h: number, maxPx: number): { w: number; h: number } {
  const scale = Math.min(1, maxPx / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** The file name with the extension the shrunk picture will have. */
export function renamedFor(name: string, type: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "picture";
  return `${base}.${type === "image/webp" ? "webp" : "jpg"}`;
}

function loadBitmap(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the picture"));
    };
    img.src = url;
  });
}

function hasSeeThrough(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const data = ctx.getImageData(0, 0, w, h).data;
  // Every 16th pixel is plenty to spot a see-through background.
  for (let i = 3; i < data.length; i += 64) if (data[i] < 250) return true;
  return false;
}

/**
 * Returns a smaller copy of a picture for upload, or the original file when it
 * is not a picture, should be left alone, or would not get smaller.
 */
export async function shrinkPicture(file: File, target: PictureTarget = "host"): Promise<File> {
  if (!file.type.startsWith("image/") || LEAVE_ALONE.has(file.type)) return file;
  const { maxPx, quality } = PICTURE_RULES[target];
  let img: HTMLImageElement;
  try {
    img = await loadBitmap(file);
  } catch {
    return file; // a format this browser cannot draw: upload as it is
  }
  const { w, h } = fitWithin(img.naturalWidth, img.naturalHeight, maxPx);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, w, h);
  const canHaveAlpha = file.type === "image/png" || file.type === "image/webp";
  const type = canHaveAlpha && hasSeeThrough(ctx, w, h) ? "image/webp" : "image/jpeg";
  if (type === "image/jpeg") {
    // JPEG has no see-through: draw on white so any faint edges do not go black.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], renamedFor(file.name, type), { type });
}
