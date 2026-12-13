// Import a presentation into Create (admins only; Clark, 13 Dec 2026: "we have been working
// really well in here adding canva presentations as a PDF or a PP").
//
// What a person does by hand, in order: read the slides' words, pick off the photos, shrink
// and store them, look at each one, then build the session alongside. The deck decides WHAT
// is taught (its objectives, facts, examples and pictures); the session's shape and rules
// decide HOW (lesson-agent prompt.ts deckBlock).
//
//   .pptx / .ppt   words slide by slide, and the photos inside (logos repeated on three or
//                  more slides are left out by officeReader).
//   .pdf           words page by page, and the pictures embedded in the pages (a Canva PDF
//                  keeps its photos as separate images); a PDF whose pages are flat pictures
//                  gives its pages instead.
//
// Pictures are shrunk for the big screen (lib/pictures.ts, 1920 px) before they are stored,
// and the AI puts one on a slide by its id ("deck:3"), which tidyCreated turns into the
// stored address; it never writes an address itself.

import * as pdfjsLib from "pdfjs-dist";
import { readDocument, type FoundPicture } from "@/lib/officeReader";
import { shrinkPicture } from "@/lib/pictures";
import { describeImages, newFolder, uploadToLessonMedia } from "@/lib/lessonAgent";
import { supabase } from "@/integrations/supabase/client";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

/** The most pictures taken from one deck (each is looked at once by the cheap picture model). */
export const DECK_PICTURES = 12;
/** The most words sent with each call (about 4,000 tokens). */
export const DECK_TEXT = 15000;
/** Pictures smaller than this on both sides are icons or decoration. */
const MIN_SIDE = 280;

export type DeckPicture = { id: number; slide: number; url: string; about: string };
/** What the AI is sent: the deck's words and a list of its pictures (never their addresses). */
export type DeckForAgent = { name: string; text: string; slides: number; pictures: { id: number; slide: number; about: string }[] };
export type Deck = Omit<DeckForAgent, "pictures"> & {
  pictures: DeckPicture[];
  links: string[];
  /** A PDF whose pages are flat pictures: its words were read, but no photos could be taken out. */
  flat?: boolean;
};

/** The first line worth calling the deck's title. */
export function deckTitle(text: string, fileName: string): string {
  const line = text
    .split("\n")
    .map((l) => l.replace(/^---\s*Slide\s*\d+\s*---$/i, "").trim())
    .find((l) => l.length >= 4 && /[a-z]/i.test(l));
  const t = (line ?? fileName.replace(/\.[^.]+$/, "")).replace(/\s+/g, " ").trim();
  // A slide's title and subtitle arrive run together: keep it to a title's length, cut at a word.
  if (t.length <= 70) return t;
  const cut = t.slice(0, 70);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).replace(/[\s,;:&-]+$/, "");
}

/** Only what the AI needs: words (capped) and the picture list without addresses. */
export function forAgent(deck: Deck): DeckForAgent {
  return {
    name: deck.name,
    text: deck.text.slice(0, DECK_TEXT),
    slides: deck.slides,
    pictures: deck.pictures.map(({ id, slide, about }) => ({ id, slide, about })),
  };
}

/** "deck:3" → the stored address, for tidyCreated. */
export function deckPictureMap(deck: Deck | null): Record<string, string> {
  return Object.fromEntries((deck?.pictures ?? []).map((p) => [`deck:${p.id}`, p.url]));
}

// ── Tidying up ──────────────────────────────────────────────────────────────
// The presentation itself is never uploaded: it is read in the browser and forgotten. Only its
// pictures are stored, and the ones a saved session does not use are deleted (Clark, 13 Dec 2026:
// "should delete all the presentation once it has the images and its made").

/** The deck's pictures that `kept` (a saved session's data) does not mention. */
export function unusedDeckPictures(deck: Deck | null, kept: unknown): string[] {
  const used = JSON.stringify(kept ?? null);
  return (deck?.pictures ?? []).map((p) => p.url).filter((u) => !used.includes(u));
}

/** Delete deck pictures from lesson-media (admins may; an import is admin-only). Best effort. */
export async function removeDeckPictures(urls: string[]): Promise<void> {
  const paths = urls.map((u) => u.split("/lesson-media/")[1]).filter((p): p is string => !!p && p.startsWith("lessons/"));
  if (!paths.length) return;
  try {
    await supabase.storage.from("lesson-media").remove(paths);
  } catch {
    /* left for a later tidy */
  }
}

// ── Reading ─────────────────────────────────────────────────────────────────

async function sizeOf(blob: Blob): Promise<{ w: number; h: number }> {
  try {
    const b = await createImageBitmap(blob);
    const s = { w: b.width, h: b.height };
    b.close();
    return s;
  } catch {
    return { w: 0, h: 0 };
  }
}

/** A PDF's words, page by page, marked like the PowerPoint reader marks slides. */
async function pdfText(pdf: pdfjsLib.PDFDocumentProxy): Promise<string> {
  let out = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const words = (content.items as { str?: string; hasEOL?: boolean }[])
      .map((it) => `${it.str ?? ""}${it.hasEOL ? "\n" : " "}`)
      .join("")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
      .trim();
    if (words) out += `--- Slide ${i} ---\n${words}\n\n`;
  }
  return out.trim();
}

type PdfImage = { width: number; height: number; bitmap?: ImageBitmap; data?: Uint8ClampedArray | Uint8Array; kind?: number };

/** One embedded image's pixels on a canvas, as a JPEG. */
async function imageToBlob(img: PdfImage): Promise<Blob | null> {
  const { width, height } = img;
  if (!width || !height) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
  else if (img.data) {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const src = img.data;
    // pdf.js image kinds: 1 one bit grey, 2 RGB, 3 RGBA.
    if (img.kind === 3) rgba.set(src.subarray(0, rgba.length));
    else if (img.kind === 2) {
      for (let i = 0, j = 0; j < rgba.length; i += 3, j += 4) {
        rgba[j] = src[i];
        rgba[j + 1] = src[i + 1];
        rgba[j + 2] = src[i + 2];
        rgba[j + 3] = 255;
      }
    } else return null;
    ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
  } else return null;
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

/**
 * The pictures embedded in a PDF's pages (Canva keeps photos as images), large ones only, each
 * once. A picture the shape of the whole page is the page itself flattened (words baked in), not a
 * photo, so it is left out; when the first pages are nothing but that, the PDF is flat and reading
 * stops (`flat`).
 */
async function pdfPictures(pdf: pdfjsLib.PDFDocumentProxy, base: string, onStep: (text: string) => void): Promise<{ pictures: FoundPicture[]; flat: boolean }> {
  const out: FoundPicture[] = [];
  const seen = new Set<string>();
  const ops = pdfjsLib.OPS;
  let wholePages = 0;
  for (let i = 1; i <= pdf.numPages && out.length < DECK_PICTURES * 2; i++) {
    if (i > 3 && wholePages >= 3 && !out.length) return { pictures: [], flat: true };
    onStep(`Picking off the pictures: page ${i} of ${pdf.numPages}`);
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const pageShape = vp.width / vp.height;
    const list = await page.getOperatorList();
    let k = 0;
    for (let n = 0; n < list.fnArray.length; n++) {
      if (list.fnArray[n] !== ops.paintImageXObject) continue;
      const name = String(list.argsArray[n]?.[0] ?? "");
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const store = name.startsWith("g_") ? page.commonObjs : page.objs;
      const img = await new Promise<PdfImage | null>((resolve) => {
        try {
          store.get(name, (o: PdfImage) => resolve(o ?? null));
        } catch {
          resolve(null);
        }
        setTimeout(() => resolve(null), 4000);
      });
      if (!img || img.width < MIN_SIDE || img.height < MIN_SIDE) continue;
      if (Math.abs(img.width / img.height - pageShape) < 0.02 && img.width >= 1200) {
        wholePages++;
        continue;
      }
      const blob = await imageToBlob(img);
      if (blob) out.push({ name: `${base} · slide ${i}${++k > 1 ? ` picture ${k}` : ""}`, blob });
    }
  }
  return { pictures: out, flat: !out.length && wholePages > 0 };
}

const slideOf = (name: string) => Number(/(?:slide|page) (\d+)/i.exec(name)?.[1] ?? 0);

/** The biggest pictures, at most DECK_PICTURES, back in slide order. */
async function pickPictures(found: FoundPicture[]): Promise<FoundPicture[]> {
  const sized = await Promise.all(found.map(async (p) => ({ p, ...(await sizeOf(p.blob)) })));
  // The same picture used on two slides comes out twice: same size, near enough the same bytes.
  const seen = new Set<string>();
  return sized
    .filter((x) => x.w >= MIN_SIDE || x.h >= MIN_SIDE)
    .filter((x) => {
      const key = `${x.w}x${x.h}:${Math.round(x.p.blob.size / 2048)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.w * b.h - a.w * a.h)
    .slice(0, DECK_PICTURES)
    .map((x) => x.p)
    .sort((a, b) => slideOf(a.name) - slideOf(b.name));
}

/** A small copy for the picture model to look at. */
async function smallDataUrl(blob: Blob, max = 512): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

/**
 * Read a deck the way a person would: words, then pictures picked off, looked at, and only the
 * real pictures shrunk and stored. `onStep` says what it is doing, for the page's line.
 */
export async function readDeck(file: File, onStep: (text: string) => void = () => {}): Promise<Deck> {
  const { text, slides, picked, links, base, flat } = await readDeckParts(file, onStep);
  const abouts = await lookAt(picked, onStep);
  // A picture that is only words (a title card, a slide of text) or blank is no photo.
  const real = picked.map((p, i) => ({ p, about: abouts[i] ?? "" })).filter((x) => !/\((title|blank)\)$/.test(x.about));
  const folder = newFolder();
  const pictures: DeckPicture[] = [];
  for (const [i, { p, about }] of real.entries()) {
    onStep(`Shrinking and storing picture ${i + 1} of ${real.length}`);
    const raw = new File([p.blob], `${base}-${i + 1}.jpg`, { type: p.blob.type || "image/jpeg" });
    const small = await shrinkPicture(raw, "host");
    const url = await uploadToLessonMedia(folder, small.name, small, small.type || "image/jpeg");
    pictures.push({ id: i + 1, slide: slideOf(p.name), url, about });
  }
  return { name: deckTitle(text, file.name), text, slides, pictures, links, flat };
}

/** One look at the pictures (the cheap picture model, eight at a time), so the AI knows what each shows. */
async function lookAt(picked: FoundPicture[], onStep: (text: string) => void): Promise<string[]> {
  const out: string[] = picked.map(() => "");
  if (!picked.length) return out;
  onStep("Looking at the pictures");
  const looks = await Promise.all(picked.map(async (p, i) => ({ id: String(i + 1), name: p.name, dataUrl: await smallDataUrl(p.blob) })));
  for (let i = 0; i < looks.length; i += 8) {
    const res = await describeImages(looks.slice(i, i + 8));
    if (!res.ok) continue;
    for (const it of res.items ?? []) {
      const n = Number(it.id) - 1;
      if (n >= 0 && n < out.length)
        out[n] = [it.description, it.text_on_image ? `words on it: ${it.text_on_image}` : "", it.role ? `(${it.role})` : ""].filter(Boolean).join(" ").slice(0, 300);
    }
  }
  return out;
}

/** The reading half, with nothing stored and no AI: words, slide count and the pictures picked. */
export async function readDeckParts(file: File, onStep: (text: string) => void = () => {}) {
  const name = file.name;
  const base = name.replace(/\.[^.]+$/, "");
  let text = "";
  let found: FoundPicture[] = [];
  let links: string[] = [];
  let flat = false;
  onStep("Reading the slides");
  if (/\.pdf$/i.test(name)) {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    text = await pdfText(pdf);
    onStep("Picking off the pictures");
    const got = await pdfPictures(pdf, base, onStep);
    found = got.pictures;
    flat = got.flat;
  } else if (/\.pptx?$/i.test(name)) {
    const read = await readDocument(file);
    text = read.text;
    links = read.links ?? [];
    onStep("Picking off the pictures");
    found = read.pictures;
  } else throw new Error("Choose a PDF or PowerPoint (.pptx) file. In Canva: Share, Download, then PDF or PPTX.");
  const slides = (text.match(/^--- Slide/gm) ?? []).length;
  if (text.replace(/---\s*Slide\s*\d+\s*---/gi, "").trim().length < 40)
    throw new Error("Hardly any words could be read from this file. If it is a Canva PDF of flat pictures, download it as PPTX instead.");

  const picked = await pickPictures(found);
  return { text, slides, picked, links, base, flat };
}
