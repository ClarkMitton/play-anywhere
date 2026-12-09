// Designer forms for the five solo games (src/lib/games.ts): drag and drop,
// put in order, closest answer wins, pairs and anagrams. Each takes the screen's
// content and calls onChange with a patch, like the other designer forms.
// Pictures go through `upload`, which the designer supplies (shrunk to learner
// size and stored in lesson-media), so this file needs no storage code.

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  gameProblem,
  type AnagramContent,
  type ClosestNumberContent,
  type GameCard,
  type GameContent,
  type MatchSortContent,
  type PairsGameContent,
  type RankOrderContent,
} from "@/lib/games";

export type Upload = (file: File) => Promise<string | null>;
type Patch = (patch: Record<string, unknown>) => void;

const small = "text-[10px] uppercase tracking-widest text-muted-foreground";
const field = "bg-background/60 border-border focus-visible:border-[color:var(--cyan)]";

/** Quiet warning under a form while the activity cannot run yet. */
function Problem({ content }: { content: GameContent }) {
  const msg = gameProblem(content);
  return msg ? <p role="status" className="text-xs text-muted-foreground">{msg}</p> : null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className={small}>{label}</Label>
      {children}
    </div>
  );
}

function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-xs">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

/** A small picture chooser: thumbnail, choose/replace, remove. */
function PictureButton({ url, upload, onChange }: { url?: string; upload: Upload; onChange: (url: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="flex items-center gap-1 shrink-0">
      {url && <img src={url} alt="" className="h-8 w-8 rounded object-cover" />}
      <label className={`flex h-8 cursor-pointer items-center rounded-md border border-dashed border-border px-2 text-[10px] uppercase tracking-widest text-muted-foreground hover:border-[color:var(--cyan)]/50 ${busy ? "animate-pulse" : ""}`}>
        {busy ? "…" : url ? "Change" : "Picture"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            setError(false);
            const got = await upload(file);
            setBusy(false);
            if (got) onChange(got);
            else setError(true);
          }}
        />
      </label>
      {url && (
        <button type="button" aria-label="Remove picture" className="px-1 text-lg leading-none text-muted-foreground hover:text-destructive" onClick={() => onChange(undefined)}>
          ×
        </button>
      )}
      {error && <span className="text-[10px] text-destructive">Failed</span>}
    </div>
  );
}

/** A card: words plus an optional picture. */
function CardField({ card, upload, onChange, placeholder }: {
  card: GameCard | undefined; upload: Upload; onChange: (c: GameCard) => void; placeholder: string;
}) {
  const c = card ?? {};
  return (
    <div className="flex items-center gap-1">
      <Input className={`h-8 min-w-0 flex-1 text-xs ${field}`} value={c.text ?? ""} placeholder={placeholder} onChange={(e) => onChange({ ...c, text: e.target.value })} />
      <PictureButton url={c.image} upload={upload} onChange={(image) => onChange({ ...c, image })} />
    </div>
  );
}

const RemoveButton = ({ onClick, label = "Remove" }: { onClick: () => void; label?: string }) => (
  <button type="button" aria-label={label} onClick={onClick} className="shrink-0 px-1 text-lg leading-none text-muted-foreground transition-colors hover:text-destructive">×</button>
);

const replaceAt = <T,>(list: T[], i: number, v: T) => list.map((x, j) => (j === i ? v : x));

// ── Drag and drop ────────────────────────────────────────────────────────

export function MatchSortForm({ content, upload, onChange }: { content: Record<string, unknown>; upload: Upload; onChange: Patch }) {
  const c = content as unknown as MatchSortContent;
  const mode = c.mode === "sort" || c.mode === "gaps" || c.mode === "label" ? c.mode : "match";
  const pairs = c.pairs ?? [];
  const groups = c.groups ?? [];
  const blank = (): GameCard => ({ text: "" });
  return (
    <div className="space-y-3">
      <Row label="Title (optional)">
        <Input className={field} value={c.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} placeholder="Match the tool to its job" />
      </Row>
      <Row label="Instruction (optional)">
        <Input className={field} value={c.prompt ?? ""} onChange={(e) => onChange({ prompt: e.target.value })} placeholder="Drag each card to the right place" />
      </Row>
      <div className="grid grid-cols-2 gap-1">
        {(["match", "sort", "gaps", "label"] as const).map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant={mode === m ? "default" : "outline"}
            onClick={() => {
              if (m === mode) return;
              if (m === "sort" && !groups.length) onChange({ mode: m, groups: [{ name: "", items: [blank(), blank()] }, { name: "", items: [blank(), blank()] }] });
              else if (m === "match" && !pairs.length) onChange({ mode: m, pairs: [{ left: blank(), right: blank() }, { left: blank(), right: blank() }, { left: blank(), right: blank() }], once: true });
              else if (m === "gaps" && !(c.gaps ?? []).length) onChange({ mode: m, gaps: [{ text: "", answer: "" }, { text: "", answer: "" }, { text: "", answer: "" }] });
              else if (m === "label" && !(c.labels ?? []).length) onChange({ mode: m, labels: [{ text: "" }, { text: "" }, { text: "" }], label_at: [] });
              else onChange({ mode: m });
            }}
          >
            {m === "match" ? "Match" : m === "sort" ? "Sort into groups" : m === "gaps" ? "Fill in the blanks" : "Label the photo"}
          </Button>
        ))}
      </div>

      {mode === "gaps" ? <GapsFields c={c} onChange={onChange} /> : mode === "label" ? <LabelFields c={c} upload={upload} onChange={onChange} /> : mode === "match" ? (
        <>
          <SwitchRow label="Each match takes one card only" checked={c.once !== false} onChange={(once) => onChange({ once })} />
          {pairs.map((p, i) => (
            <div key={i} className="space-y-1 rounded-lg border border-border/60 p-2">
              <div className="flex items-center justify-between">
                <span className={small}>Pair {i + 1}</span>
                <RemoveButton label="Remove pair" onClick={() => onChange({ pairs: pairs.filter((_, j) => j !== i) })} />
              </div>
              <CardField card={p.left} upload={upload} placeholder="Left card" onChange={(left) => onChange({ pairs: replaceAt(pairs, i, { ...p, left }) })} />
              <CardField card={p.right} upload={upload} placeholder="Right card" onChange={(right) => onChange({ pairs: replaceAt(pairs, i, { ...p, right }) })} />
              <Input className={`h-8 text-xs ${field}`} value={p.fact ?? ""} placeholder="Did you know? (optional)" onChange={(e) => onChange({ pairs: replaceAt(pairs, i, { ...p, fact: e.target.value }) })} />
            </div>
          ))}
          <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ pairs: [...pairs, { left: blank(), right: blank() }] })}>+ Add pair</Button>
        </>
      ) : (
        <>
          {groups.map((g, gi) => (
            <div key={gi} className="space-y-1 rounded-lg border border-border/60 p-2">
              <div className="flex items-center justify-between">
                <span className={small}>Group {gi + 1}</span>
                <RemoveButton label="Remove group" onClick={() => onChange({ groups: groups.filter((_, j) => j !== gi) })} />
              </div>
              <div className="flex items-center gap-1">
                <Input className={`h-8 min-w-0 flex-1 text-xs font-semibold ${field}`} value={g.name} placeholder="Group name" onChange={(e) => onChange({ groups: replaceAt(groups, gi, { ...g, name: e.target.value }) })} />
                <PictureButton url={g.image} upload={upload} onChange={(image) => onChange({ groups: replaceAt(groups, gi, { ...g, image }) })} />
              </div>
              {g.items.map((it, ii) => (
                <div key={ii} className="flex items-center gap-1 pl-3">
                  <div className="flex-1 min-w-0">
                    <CardField card={it} upload={upload} placeholder="Card" onChange={(card) => onChange({ groups: replaceAt(groups, gi, { ...g, items: replaceAt(g.items, ii, card) }) })} />
                  </div>
                  <RemoveButton label="Remove card" onClick={() => onChange({ groups: replaceAt(groups, gi, { ...g, items: g.items.filter((_, j) => j !== ii) }) })} />
                </div>
              ))}
              <Button type="button" size="sm" variant="ghost" className="ml-3 h-7 text-xs" onClick={() => onChange({ groups: replaceAt(groups, gi, { ...g, items: [...g.items, blank()] }) })}>+ Add card</Button>
            </div>
          ))}
          <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ groups: [...groups, { name: "", items: [blank(), blank()] }] })}>+ Add group</Button>
        </>
      )}
      <Problem content={c} />
    </div>
  );
}

function GapsFields({ c, onChange }: { c: MatchSortContent; onChange: Patch }) {
  const gaps = c.gaps ?? [];
  const extras = c.extras ?? [];
  return (
    <>
      <p className="text-xs text-muted-foreground">Write each sentence with ___ where the missing word goes, then the word.</p>
      {gaps.map((g, i) => (
        <div key={i} className="space-y-1 rounded-lg border border-border/60 p-2">
          <div className="flex items-center justify-between">
            <span className={small}>Sentence {i + 1}</span>
            <RemoveButton label="Remove sentence" onClick={() => onChange({ gaps: gaps.filter((_, j) => j !== i) })} />
          </div>
          <Input className={`h-8 text-xs ${field}`} value={g.text} placeholder="Always ___ the plug before cleaning." onChange={(e) => onChange({ gaps: replaceAt(gaps, i, { ...g, text: e.target.value }) })} />
          <Input className={`h-8 text-xs font-semibold ${field}`} value={g.answer} placeholder="The missing word" onChange={(e) => onChange({ gaps: replaceAt(gaps, i, { ...g, answer: e.target.value }) })} />
        </div>
      ))}
      {gaps.length < 8 && <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ gaps: [...gaps, { text: "", answer: "" }] })}>+ Add sentence</Button>}
      <Row label="Extra words that fit no gap (optional, up to 3)">
        <Input className={field} value={extras.join(", ")} placeholder="switch, kettle" onChange={(e) => onChange({ extras: e.target.value.split(",").map((x) => x.trimStart()).slice(0, 3) })} />
      </Row>
    </>
  );
}

/** The photo with its pins; tap the photo to place the chosen label's pin. */
function LabelFields({ c, upload, onChange }: { c: MatchSortContent; upload: Upload; onChange: Patch }) {
  const labels = c.labels ?? [];
  const at = c.label_at ?? [];
  const [chosen, setChosen] = useState(0);
  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    const next = labels.map((_, i) => (i === chosen ? { x, y } : at[i] ?? null));
    // Pins stay in the labels' order; an unplaced one waits at the middle until placed.
    onChange({ label_at: next.map((p) => p ?? { x: 50, y: 50 }), photo_missed: undefined });
    if (chosen < labels.length - 1 && !at[chosen + 1]) setChosen(chosen + 1);
  };
  const removeLabel = (i: number) => {
    onChange({ labels: labels.filter((_, j) => j !== i), label_at: at.filter((_, j) => j !== i) });
    setChosen(0);
  };
  return (
    <>
      <Row label="Photo">
        <PictureButton url={c.image_url} upload={upload} onChange={(image_url) => onChange({ image_url, image_credit: undefined, photo_missed: undefined })} />
      </Row>
      {c.image_url && (
        <div className="relative cursor-crosshair overflow-hidden rounded-lg" onClick={place}>
          <img src={c.image_url} alt="" className="block w-full" draggable={false} />
          {labels.map((_, i) => at[i] && (
            <span key={i} className={`absolute grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[#021841] text-xs font-extrabold ${i === chosen ? "bg-[#f44614] text-white" : "bg-[#ffd30c] text-[#021841]"}`}
              style={{ left: `${at[i].x}%`, top: `${at[i].y}%` }}>{i + 1}</span>
          ))}
        </div>
      )}
      {c.image_url && <p className="text-xs text-muted-foreground">Pick a label, then tap the photo where its pin goes.</p>}
      {labels.map((l, i) => (
        <div key={i} className="flex items-center gap-1">
          <button type="button" onClick={() => setChosen(i)}
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${i === chosen ? "bg-[#f44614] text-white" : at[i] ? "bg-[#ffd30c] text-[#021841]" : "border border-dashed border-border text-muted-foreground"}`}>{i + 1}</button>
          <Input className={`h-8 min-w-0 flex-1 text-xs ${field}`} value={l.text} placeholder="Label" onFocus={() => setChosen(i)}
            onChange={(e) => onChange({ labels: replaceAt(labels, i, { text: e.target.value }) })} />
          <RemoveButton label="Remove label" onClick={() => removeLabel(i)} />
        </div>
      ))}
      {labels.length < 8 && <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ labels: [...labels, { text: "" }] })}>+ Add label</Button>}
    </>
  );
}

// ── Put in order ─────────────────────────────────────────────────────────

export function RankOrderForm({ content, upload, onChange }: { content: Record<string, unknown>; upload: Upload; onChange: Patch }) {
  const c = content as unknown as RankOrderContent;
  const items = c.items ?? [];
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ items: next });
  };
  return (
    <div className="space-y-3">
      <Row label="Title (optional)">
        <Input className={field} value={c.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} placeholder="Drinks by sugar" />
      </Row>
      <Row label="Instruction (optional)">
        <Input className={field} value={c.prompt ?? ""} onChange={(e) => onChange({ prompt: e.target.value })} placeholder="Put these in order" />
      </Row>
      <div className="grid grid-cols-2 gap-2">
        <Row label="Top label">
          <Input className={field} value={c.top_label ?? ""} onChange={(e) => onChange({ top_label: e.target.value })} placeholder="Most sugar" />
        </Row>
        <Row label="Bottom label">
          <Input className={field} value={c.bottom_label ?? ""} onChange={(e) => onChange({ bottom_label: e.target.value })} placeholder="Least sugar" />
        </Row>
      </div>
      <Label className={small}>Items in the right order, top first ({items.length})</Label>
      <p className="text-[10px] text-muted-foreground">Learners get these shuffled.</p>
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-1">
          <span className="w-4 shrink-0 text-center text-xs text-muted-foreground">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <CardField card={it} upload={upload} placeholder="Item" onChange={(card) => onChange({ items: replaceAt(items, i, card) })} />
          </div>
          <button type="button" aria-label="Move up" disabled={i === 0} className="px-1 text-sm disabled:opacity-30" onClick={() => move(i, -1)}>↑</button>
          <button type="button" aria-label="Move down" disabled={i === items.length - 1} className="px-1 text-sm disabled:opacity-30" onClick={() => move(i, 1)}>↓</button>
          <RemoveButton label="Remove item" onClick={() => onChange({ items: items.filter((_, j) => j !== i) })} />
        </div>
      ))}
      <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ items: [...items, { text: "" }] })}>+ Add item</Button>
      <Problem content={c} />
    </div>
  );
}

// ── Closest answer wins ──────────────────────────────────────────────────

export function ClosestNumberForm({ content, upload, onChange }: { content: Record<string, unknown>; upload: Upload; onChange: Patch }) {
  const c = content as unknown as ClosestNumberContent;
  // Keep what is typed (like "3." or "-") while it is not yet a number.
  const [text, setText] = useState(Number.isFinite(c.answer) ? String(c.answer) : "");
  return (
    <div className="space-y-3">
      <Row label="Title (optional)">
        <Input className={field} value={c.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} placeholder="Closest answer wins" />
      </Row>
      <Row label="Question">
        <Textarea className={field} rows={2} value={c.question ?? ""} onChange={(e) => onChange({ question: e.target.value })} placeholder="How many bones are in the human body?" />
      </Row>
      <div className="grid grid-cols-2 gap-2">
        <Row label="The right number">
          <Input
            className={field}
            type="number"
            step="any"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange({ answer: n });
            }}
          />
        </Row>
        <Row label="Unit (optional)">
          <Input className={field} value={c.unit ?? ""} onChange={(e) => onChange({ unit: e.target.value })} placeholder="kg" />
        </Row>
      </div>
      <Row label="Picture (optional)">
        <PictureButton url={c.image} upload={upload} onChange={(image) => onChange({ image })} />
      </Row>
      <SwitchRow label="Give 3, 2 and 1 points" checked={c.points !== false} onChange={(points) => onChange({ points })} />
      <Problem content={c} />
    </div>
  );
}

// ── Pairs ────────────────────────────────────────────────────────────────

export function PairsGameForm({ content, upload, onChange }: { content: Record<string, unknown>; upload: Upload; onChange: Patch }) {
  const c = content as unknown as PairsGameContent;
  const pairs = c.pairs ?? [];
  const blank = () => ({ a: { text: "" }, b: { text: "" } });
  const resize = (n: number) =>
    onChange({ pairs: pairs.length >= n ? pairs.slice(0, n) : [...pairs, ...Array.from({ length: n - pairs.length }, blank)] });
  return (
    <div className="space-y-3">
      <Row label="Title (optional)">
        <Input className={field} value={c.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} placeholder="Find the pairs" />
      </Row>
      <Row label="Instruction (optional)">
        <Input className={field} value={c.prompt ?? ""} onChange={(e) => onChange({ prompt: e.target.value })} placeholder="Turn two cards over to find a match" />
      </Row>
      <Row label="Number of pairs">
        <div className="grid grid-cols-3 gap-1">
          {[10, 12, 16].map((n) => (
            <Button key={n} type="button" size="sm" variant={pairs.length === n ? "default" : "outline"} onClick={() => resize(n)}>{n} pairs</Button>
          ))}
        </div>
      </Row>
      <p className="text-[10px] text-muted-foreground">Leave B empty for two the same, good for emoji and pictures.</p>
      {pairs.map((p, i) => (
        <div key={i} className="space-y-1 rounded-lg border border-border/60 p-2">
          <div className="flex items-center justify-between">
            <span className={small}>Pair {i + 1}</span>
            <RemoveButton label="Remove pair" onClick={() => onChange({ pairs: pairs.filter((_, j) => j !== i) })} />
          </div>
          <CardField card={p.a} upload={upload} placeholder="Card A" onChange={(a) => onChange({ pairs: replaceAt(pairs, i, { ...p, a }) })} />
          <CardField card={p.b} upload={upload} placeholder="Card B (optional)" onChange={(b) => onChange({ pairs: replaceAt(pairs, i, { ...p, b }) })} />
        </div>
      ))}
      <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ pairs: [...pairs, blank()] })}>+ Add pair</Button>
      <SwitchRow label="Show a timer" checked={c.timer !== false} onChange={(timer) => onChange({ timer })} />
      <SwitchRow label="Count moves" checked={c.moves !== false} onChange={(moves) => onChange({ moves })} />
      <Problem content={c} />
    </div>
  );
}

// ── Anagrams ─────────────────────────────────────────────────────────────

export function AnagramForm({ content, onChange }: { content: Record<string, unknown>; onChange: Patch }) {
  const c = content as unknown as AnagramContent;
  const words = c.words ?? [];
  return (
    <div className="space-y-3">
      <Row label="Title (optional)">
        <Input className={field} value={c.title ?? ""} onChange={(e) => onChange({ title: e.target.value })} placeholder="Unscramble the words" />
      </Row>
      <p className="text-[10px] text-muted-foreground">Clue 2 is shown only when a learner asks for more help.</p>
      {words.map((w, i) => (
        <div key={i} className="space-y-1 rounded-lg border border-border/60 p-2">
          <div className="flex items-center justify-between">
            <span className={small}>Word {i + 1}</span>
            <RemoveButton label="Remove word" onClick={() => onChange({ words: words.filter((_, j) => j !== i) })} />
          </div>
          <Input className={`h-8 text-xs font-semibold ${field}`} value={w.word} placeholder="Word" onChange={(e) => onChange({ words: replaceAt(words, i, { ...w, word: e.target.value }) })} />
          <Input className={`h-8 text-xs ${field}`} value={w.clue1 ?? ""} placeholder="Clue 1" onChange={(e) => onChange({ words: replaceAt(words, i, { ...w, clue1: e.target.value }) })} />
          <Input className={`h-8 text-xs ${field}`} value={w.clue2 ?? ""} placeholder="Clue 2 (only when asked)" onChange={(e) => onChange({ words: replaceAt(words, i, { ...w, clue2: e.target.value }) })} />
        </div>
      ))}
      <Button type="button" variant="outline" className="w-full" onClick={() => onChange({ words: [...words, { word: "", clue1: "", clue2: "" }] })}>+ Add word</Button>
      <Problem content={c} />
    </div>
  );
}
