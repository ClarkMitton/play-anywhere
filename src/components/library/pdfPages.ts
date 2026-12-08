// Draws the pages of a printed resource as pictures, in the browser, with
// pdf.js (loaded only when a printed resource is opened). A picture file is
// its own single page.

import { printedKind } from "@/lib/printedResources";

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (o: { scale: number }) => { width: number; height: number };
    render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
  }>;
};

const docs = new Map<string, Promise<PdfDoc>>();

async function openPdf(src: string | ArrayBuffer): Promise<PdfDoc> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = typeof src === "string" ? pdfjs.getDocument({ url: src }) : pdfjs.getDocument({ data: src });
  return (await task.promise) as unknown as PdfDoc;
}

function pdf(url: string): Promise<PdfDoc> {
  let p = docs.get(url);
  if (!p) {
    p = openPdf(url);
    p.catch(() => docs.delete(url));
    docs.set(url, p);
  }
  return p;
}

/** Number of pages: from the PDF itself, 1 for a picture, null when it cannot be read. */
export async function countPages(src: string | ArrayBuffer, kindHint?: "pdf" | "image" | "other"): Promise<number | null> {
  const kind = kindHint ?? (typeof src === "string" ? printedKind(src) : "pdf");
  if (kind === "image") return 1;
  if (kind !== "pdf") return null;
  try {
    return (typeof src === "string" ? await pdf(src) : await openPdf(src)).numPages;
  } catch {
    return null;
  }
}

/** One page drawn `width` pixels wide, as a JPEG data address. Pages count from 1. */
export async function pageImage(url: string, page: number, width: number): Promise<string> {
  if (printedKind(url) === "image") return url;
  const doc = await pdf(url);
  const p = await doc.getPage(page);
  const base = p.getViewport({ scale: 1 });
  const viewport = p.getViewport({ scale: width / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await p.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL("image/jpeg", 0.85);
}
