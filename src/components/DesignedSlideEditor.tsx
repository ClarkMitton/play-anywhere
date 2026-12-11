// The designer's form for a designed slide, with a live preview.

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DesignedSlideCard,
  LAYOUT_LABELS,
  LAYOUTS,
  LOOK_LABELS,
  LOOKS,
  PHOTO_FRAME_LABELS,
  PHOTO_FRAMES,
  type DesignedSlideContent,
  type PhotoFrame,
  type Layout,
} from "@/components/DesignedSlide";
import { pickPhoto, rankPhotos, searchPhotos, type PhotoCandidate, type PhotoSource } from "@/lib/fetchImage";
import { prepareImage, uploadToLessonMedia } from "@/lib/lessonAgent";
import { ILLUSTRATIONS, illustrationUrl, matchIllustrations, type Illustration } from "@/lib/illustrations";

/** A new designed slide, so the type can be picked from the list and shows something at once. */
export const NEW_DESIGNED_SLIDE: DesignedSlideContent = {
  type: "designed_slide",
  layout: "statement",
  look: "clean",
  title: "Your title",
};

const field = "bg-background/60 border-border focus-visible:border-[color:var(--cyan)]";
const label = "text-[10px] uppercase tracking-widest text-muted-foreground";
const PICTURE_LAYOUTS: Layout[] = ["cover", "split", "question"];
const SOURCE_NAME: Record<PhotoSource, string> = { pexels: "Pexels", pixabay: "Pixabay", openverse: "Openverse", met: "The Met", cleveland: "Cleveland Museum of Art" };
const POINT_LAYOUTS: Layout[] = ["split", "steps", "question"];

export function DesignedSlideEditor({
  content,
  lessonId,
  tall,
  onChange,
}: {
  content: DesignedSlideContent;
  lessonId: string;
  tall: boolean;
  onChange: (patch: Partial<DesignedSlideContent>) => void;
}) {
  const [busy, setBusy] = useState<null | "upload" | "search" | "pick">(null);
  const [options, setOptions] = useState<PhotoCandidate[] | null>(null);
  const [libraries, setLibraries] = useState<Record<PhotoSource, boolean> | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(content.image_search ?? "");
  // SCREEN'D's own illustrations (lib/illustrations.ts): the matches for the
  // search, or every one when "Browse illustrations" is pressed.
  const [illos, setIllos] = useState<Illustration[] | null>(null);
  const layout = content.layout ?? "statement";
  const columns = [0, 1].map((i) => content.columns?.[i] ?? { heading: "", text: "" });

  const setColumn = (i: number, patch: Partial<{ heading: string; text: string }>) => {
    const next = columns.map((c, j) => (j === i ? { ...c, ...patch } : c));
    onChange({ columns: next });
  };

  const upload = async (file: File) => {
    setBusy("upload");
    setError(null);
    try {
      const { blob } = await prepareImage(file);
      const url = await uploadToLessonMedia(`lessons/${lessonId}`, file.name.replace(/\.[^.]+$/, "") + ".jpg", blob, "image/jpeg");
      onChange({ image_url: url, image_search: undefined, image_credit: undefined });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  };

  // Search Pexels, Pixabay and Openverse together and show the best matches
  // first; nothing is downloaded until a photo is chosen. The touch-screen
  // version asks for upright photos.
  const findPhoto = async () => {
    const query = search.trim() || content.title;
    if (!query) return;
    setBusy("search");
    setError(null);
    setIllos(matchIllustrations(query));
    const where = /\b(uk|british|britain|england|english|bradford|yorkshire|london)\b/i.test(query) ? query : `${query} UK`;
    const res = await searchPhotos(where, tall ? "portrait" : "landscape");
    setBusy(null);
    if (!res.ok) { setError(res.error); return; }
    setLibraries(res.libraries);
    const ranked = rankPhotos(res.candidates, query);
    setOptions(ranked.slice(0, 18));
    if (!ranked.length) setError("No photos found. Try fewer or simpler words.");
  };

  // An illustration needs no download or credit: it is already stored at the
  // size each screen uses (the big screen gets 1920 px, touch screens 1280 px).
  const chooseIllustration = (i: Illustration) => {
    onChange({ image_url: illustrationUrl(i.id, tall ? "learner" : "host"), image_search: undefined, image_credit: undefined });
    setIllos(null);
    setOptions(null);
  };

  const choose = async (c: PhotoCandidate) => {
    setBusy("pick");
    setPicking(c.source + c.id);
    setError(null);
    const res = await pickPhoto(c);
    setBusy(null);
    setPicking(null);
    if (!res.ok) { setError(res.error); return; }
    onChange({ image_url: res.url, image_search: undefined, image_credit: res.credit });
    setOptions(null);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-md overflow-hidden border border-border bg-immersive p-2 flex justify-center">
        <div style={tall ? { width: "45%" } : { width: "100%" }}>
          <DesignedSlideCard content={content} tall={tall} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label className={label}>Look</Label>
          <Select value={content.look ?? "clean"} onValueChange={(v) => onChange({ look: v as DesignedSlideContent["look"] })}>
            <SelectTrigger className={field}><SelectValue /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {LOOKS.map((l) => <SelectItem key={l} value={l}>{LOOK_LABELS[l]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className={label}>Layout</Label>
          <Select value={layout} onValueChange={(v) => onChange({ layout: v as Layout })}>
            <SelectTrigger className={field}><SelectValue /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {LAYOUTS.map((l) => <SelectItem key={l} value={l}>{LAYOUT_LABELS[l]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className={label}>Small heading (optional)</Label>
        <Input value={content.kicker ?? ""} onChange={(e) => onChange({ kicker: e.target.value })} placeholder="e.g. Talk at your table" className={field} />
      </div>
      <div className="space-y-1.5">
        <Label className={label}>Title</Label>
        <Textarea value={content.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} rows={2} className={`${field} resize-y`} />
      </div>
      <div className="space-y-1.5">
        <Label className={label}>A line under the title (optional)</Label>
        <Input value={content.text ?? ""} onChange={(e) => onChange({ text: e.target.value })} className={field} />
      </div>

      {POINT_LAYOUTS.includes(layout) && (
        <div className="space-y-1.5">
          <Label className={label}>{layout === "steps" ? "Steps, one per line" : "Points, one per line"}</Label>
          <Textarea
            value={(content.points ?? []).join("\n")}
            onChange={(e) => onChange({ points: e.target.value.split("\n").slice(0, 6) })}
            rows={4}
            className={`${field} resize-y`}
          />
        </div>
      )}

      {layout === "compare" && (
        <div className="grid grid-cols-2 gap-2">
          {columns.map((col, i) => (
            <div key={i} className="space-y-1.5">
              <Label className={label}>{i === 0 ? "Left" : "Right"}</Label>
              <Input value={col.heading} onChange={(e) => setColumn(i, { heading: e.target.value })} placeholder="Heading" className={field} />
              <Textarea value={col.text} onChange={(e) => setColumn(i, { text: e.target.value })} rows={3} className={`${field} resize-y`} />
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <Label className={label}>Label in a pill (optional)</Label>
        <Input value={content.chip ?? ""} onChange={(e) => onChange({ chip: e.target.value })} placeholder="e.g. 2 minutes" className={field} />
      </div>

      {PICTURE_LAYOUTS.includes(layout) && (
        <div className="space-y-2 rounded-md border border-border p-2">
          <Label className={label}>Picture</Label>
          <div className="flex gap-2">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Describe a photo to find" className={field}
              onKeyDown={(e) => e.key === "Enter" && findPhoto()} />
            <Button size="sm" variant="outline" onClick={findPhoto} disabled={!!busy}>{busy === "search" ? "Finding…" : "Find photos"}</Button>
          </div>
          {illos && illos.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Our illustrations</div>
              <div className="grid grid-cols-3 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {illos.map((i) => (
                  <button key={i.id} type="button" onClick={() => chooseIllustration(i)} disabled={!!busy} title={i.alt}
                    className="relative aspect-[4/3] rounded overflow-hidden border border-border hover:ring-2 hover:ring-[color:var(--primary)] disabled:opacity-50 bg-white">
                    <img src={illustrationUrl(i.id, "small")} alt={i.alt} loading="lazy" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
              <button type="button" className="text-[10px] text-muted-foreground underline" onClick={() => setIllos(null)}>Hide illustrations</button>
            </div>
          )}
          {options && options.length > 0 && (
            <div className="space-y-1">
              <div className="grid grid-cols-3 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {options.map((c) => (
                  <button key={c.source + c.id} type="button" onClick={() => void choose(c)} disabled={!!busy}
                    title={`${c.alt || "No description"} · ${SOURCE_NAME[c.source]}${c.credit ? ` · ${c.credit}` : ""}`}
                    className="relative aspect-[4/3] rounded overflow-hidden border border-border hover:ring-2 hover:ring-[color:var(--primary)] disabled:opacity-50 bg-card">
                    <img src={c.thumb} alt={c.alt} loading="lazy" className="w-full h-full object-cover" />
                    <span className="absolute left-1 bottom-1 rounded-full bg-black/70 px-1.5 text-[9px] font-semibold text-white">
                      {picking === c.source + c.id ? "Adding…" : SOURCE_NAME[c.source]}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" className="text-[10px] text-muted-foreground underline" onClick={() => setOptions(null)}>Hide photos</button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button type="button" className="text-xs underline" onClick={() => setIllos(ILLUSTRATIONS)}>Browse illustrations</button>
            <label className="text-xs underline cursor-pointer">
              {busy === "upload" ? "Uploading…" : "Upload your own"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
            </label>
            {content.image_url && <button className="text-xs text-muted-foreground hover:text-destructive" onClick={() => onChange({ image_url: undefined, image_credit: undefined })}>Remove picture</button>}
          </div>
          {content.image_url && (
            <div className="flex items-center gap-2">
              <Label className={label}>Frame</Label>
              <Select value={content.image_frame ?? "auto"} onValueChange={(v) => onChange({ image_frame: v === "auto" ? undefined : (v as PhotoFrame) })}>
                <SelectTrigger className={`${field} h-8 text-xs`}><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {PHOTO_FRAMES.map((f) => <SelectItem key={f} value={f}>{PHOTO_FRAME_LABELS[f]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {content.image_url && content.image_credit && <p className="text-[10px] text-muted-foreground">Credit shown on the slide: {content.image_credit}</p>}
          <p className="text-[10px] text-muted-foreground">
            Free photos from {libraries ? (Object.keys(SOURCE_NAME) as PhotoSource[]).filter((k) => libraries[k]).map((k) => SOURCE_NAME[k]).join(", ") : "Pexels, Pixabay and Openverse"}, best matches first.
            Openverse photos show a small credit on the slide. Check the people pictured are a real mix, and that workplace photos show safe practice.
          </p>
          {error && <p className="text-[10px] text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
