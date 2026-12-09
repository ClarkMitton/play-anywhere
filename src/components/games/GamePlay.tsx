/**
 * The five solo activities on a learner's screen (a room touch screen or a
 * tablet or phone). Every card can be dragged or tapped then tapped where it
 * goes; right answers lock in with a bounce and confetti, wrong ones wobble
 * and go back. Finishing sends one result and shows the stars screen.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BRAND, OPTION_TONES, TEAM_TONES, BrandButton } from "@/components/BrandKit";
import { TabletThanks } from "@/components/TabletScreens";
import { submitResponse, sendMessage, useTablet } from "@/lib/tablet";
import {
  anagramAnswer, boardOf, cardLabel, fits, gameKey, realItems, type Board, gridFor, pairsDeck, rankScore, readNumber, scramble, shuffleAway,
  type AnagramContent, type ClosestNumberContent, type GameContent, type GameResult, type MatchSortContent,
  type PairsGameContent, type RankOrderContent,
} from "@/lib/games";
import { Burst, CardFace, GameHeader, Pill, WellDone, cardStyle, clock, playSfx, useDragTap, useElapsed, usePop } from "./fun";
import { GameReveal } from "./GameReveal";

type Side = "host" | "screen1" | "screen2";
type Done = Omit<GameResult, "key" | "game" | "side">;

const stage = "h-screen w-full bg-stage text-[#f4f1ff] flex flex-col overflow-hidden select-none";
const pad = { padding: "clamp(10px, 2.6vmin, 28px)", gap: "clamp(8px, 1.8vmin, 18px)" };

/** Finished results are kept on the device, so a reload shows the stars, not a fresh board. */
const doneKey = (sessionId: string | undefined, key: string) => (sessionId && sessionId !== "demo" ? `game:${sessionId}:${key}` : null);
function readDone(k: string | null): Done | null {
  if (!k) return null;
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as Done) : null;
  } catch {
    return null;
  }
}

export function GamePlayer({ content, screen, sessionId, slotId }: {
  content: GameContent; screen: Side; sessionId?: string; slotId?: string;
}) {
  const tablet = useTablet();
  const key = useMemo(() => gameKey(content), [content]);
  const store = doneKey(sessionId, key);
  const [done, setDone] = useState<Done | null>(null);
  const [round, setRound] = useState(0);
  const revealed = !!(content as { live?: { revealed?: boolean } }).live?.revealed;
  const sound = !tablet;
  const team = screen === "screen2" ? TEAM_TONES.red : TEAM_TONES.blue;

  useEffect(() => setDone(readDone(store)), [store]);

  const finish = async (r: Done) => {
    setDone(r);
    playSfx("win", sound);
    try {
      if (store) localStorage.setItem(store, JSON.stringify(r));
    } catch { /* private window */ }
    if (!sessionId) return;
    const side = screen === "screen2" ? "screen2" : "screen1";
    const res = await submitResponse({ tablet, sessionId, slotId, screen: side, type: "game", data: { key, game: content.type, side, ...r } });
    const msg = sendMessage(res);
    if (msg && res !== "ok") toast.error(msg);
  };
  const again = () => {
    try {
      if (store) localStorage.removeItem(store);
    } catch { /* ignore */ }
    setDone(null);
    setRound((n) => n + 1);
  };

  if (revealed) return <div className={stage} style={pad}><GameReveal content={content} compact /></div>;

  if (content.type === "closest_number")
    return <ClosestPlay content={content} sent={done} onSend={finish} onChange={again} tablet={!!tablet} />;

  if (done) {
    const line = done.moves != null ? `${done.moves} moves${done.secs != null ? ` · ${clock(done.secs)}` : ""}`
      : done.secs != null ? `Time ${clock(done.secs)}` : undefined;
    const pairsStars = content.type === "pairs_game" && done.moves != null && done.of
      ? (done.moves <= done.of * 1.6 ? 3 : done.moves <= done.of * 2.4 ? 2 : 1) : undefined;
    return (
      <div className={stage}>
        <WellDone score={done.score ?? 0} of={done.of ?? 0} line={line} stars={pairsStars}
          extra={!tablet && screen !== "host" ? <Pill tone={team.bg}>{team.name}</Pill> : undefined}
          onAgain={again} />
      </div>
    );
  }

  const seed = `${key}:${tablet?.secret?.slice(0, 8) ?? screen}:${round}`;
  switch (content.type) {
    case "match_sort":
      if (content.mode === "gaps") return <GapsPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
      if (content.mode === "label") return <LabelPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
      return <MatchSortPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
    case "rank_order": return <RankPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
    case "pairs_game": return <PairsPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
    case "anagram": return <AnagramPlay key={seed} content={content} seed={seed} sound={sound} onDone={finish} />;
  }
}

// ── Drag and drop: match or sort ─────────────────────────────────────────

function MatchSortPlay({ content, seed, sound, onDone }: { content: MatchSortContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const pop = usePop();
  const board = useMemo(() => boardOf(content), [content]);
  const items = useMemo(() => shuffleAway(board.items, seed, (a, b) => a.id === b.id), [board, seed]);
  const targets = useMemo(() => (content.mode === "match" ? shuffleAway(board.targets, `${seed}t`, (a, b) => a.id === b.id) : board.targets), [board, content.mode, seed]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [shake, setShake] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const [fact, setFact] = useState<{ title: string; text: string } | null>(null);
  const t0 = useRef(Date.now());

  const drop = (itemId: string, targetId: string) => {
    const it = board.items.find((x) => x.id === itemId);
    if (!it || placed[itemId]) return;
    const full = board.once && Object.values(placed).includes(targetId);
    if (it.target === targetId && !full) {
      const next = { ...placed, [itemId]: targetId };
      setPlaced(next);
      setLocked(targetId);
      playSfx("right", sound);
      if (it.fact) setFact({ title: `${cardLabel(it.card)} → ${cardLabel(board.targets.find((t) => t.id === targetId)?.card)}`, text: it.fact });
      if (Object.keys(next).length === board.items.length) {
        window.setTimeout(() => onDone({ score: board.items.length - missed.size, of: board.items.length, secs: Math.round((Date.now() - t0.current) / 1000) }), it.fact ? 2200 : 900);
      }
    } else {
      setMissed((m) => new Set(m).add(itemId));
      setShake(itemId);
      playSfx("wrong", sound);
      window.setTimeout(() => setShake(null), 520);
    }
  };
  const dt = useDragTap(drop, { disabled: (id) => !!placed[id], sound });
  useEffect(() => {
    if (!fact) return;
    const id = window.setTimeout(() => setFact(null), 2600);
    return () => window.clearTimeout(id);
  }, [fact]);

  const left = items.filter((i) => !placed[i.id]);
  const count = Object.keys(placed).length;
  const sort = content.mode === "sort";

  const itemCard = (it: (typeof items)[number], i: number) => {
    const p = dt.item(it.id);
    return (
      <div key={it.id} {...p} style={{ ...cardStyle(BRAND.navy3), ...p.style, ["--i" as string]: i }}
        className={`${pop} min-h-0 ${p.className} ${shake === it.id ? "fx-wobble" : ""}`}>
        <CardFace text={it.card.text} image={it.card.image} />
      </div>
    );
  };

  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title} prompt={content.prompt || (sort ? "Drag each card into its group, or tap a card then tap the group." : "Drag each card to its match, or tap a card then tap its match.")}
        right={<Pill tone={BRAND.blue}>{count} / {board.items.length}</Pill>} />
      {sort ? (
        <>
          <div className="grid min-h-0 flex-[3]" style={{ gridTemplateColumns: `repeat(${Math.min(targets.length, 4)}, minmax(0, 1fr))`, gap: "1.6vmin" }}>
            {targets.map((t, i) => {
              const tp = dt.target(t.id);
              const inside = board.items.filter((x) => placed[x.id] === t.id);
              return (
                <div key={t.id} {...tp} className={`relative flex min-h-0 flex-col ${pop} ${tp.className} ${locked === t.id ? "fx-glow" : ""}`}
                  onAnimationEnd={() => setLocked(null)}
                  style={{ ...cardStyle(OPTION_TONES[i % 4].bg, OPTION_TONES[i % 4].fg), ["--i" as string]: i, padding: "1vmin" }}>
                  <div className="shrink-0 font-extrabold text-center" style={{ fontSize: "clamp(0.9rem, 2.8vmin, 1.6rem)" }}>
                    {t.card.image && <img src={t.card.image} alt="" className="mx-auto max-h-[8vmin] object-contain" />}{t.card.text}
                  </div>
                  <div className="flex min-h-0 flex-1 flex-wrap content-start justify-center overflow-hidden" style={{ gap: "0.8vmin", marginTop: "0.8vmin" }}>
                    {inside.map((x) => (
                      <span key={x.id} className="fx-lock rounded-full font-bold" style={{ background: "rgba(2,24,65,0.55)", color: "#fff", padding: "0.2em 0.7em", fontSize: "clamp(0.7rem, 1.9vmin, 1rem)" }}>
                        ✓ {cardLabel(x.card)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid min-h-0 flex-[2]" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(118px, 46%), 1fr))`, gridAutoRows: "minmax(0, 1fr)", gap: "1.4vmin" }}>
            {left.map(itemCard)}
          </div>
        </>
      ) : (
        <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: "1fr 1fr", gap: "2.4vmin" }}>
          <div className="grid min-h-0" style={{ gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))`, gap: "1.2vmin" }}>
            {items.map((it, i) => (placed[it.id] ? <div key={it.id} /> : itemCard(it, i)))}
          </div>
          <div className="grid min-h-0" style={{ gridTemplateRows: `repeat(${targets.length}, minmax(0, 1fr))`, gap: "1.2vmin" }}>
            {targets.map((t, i) => {
              const tp = dt.target(t.id);
              const inside = board.items.filter((x) => placed[x.id] === t.id);
              return (
                <div key={t.id} {...tp}
                  className={`relative flex min-h-0 flex-col items-stretch justify-center ${pop} ${tp.className} ${locked === t.id ? "fx-lock" : ""}`}
                  onAnimationEnd={() => setLocked(null)}
                  style={{ ...cardStyle(inside.length ? BRAND.right : BRAND.cream, BRAND.navy), ["--i" as string]: i + items.length,
                    border: inside.length ? "none" : "3px dashed rgba(2,24,65,0.25)" }}>
                  <div className="min-h-0 w-full flex-1"><CardFace text={t.card.text} image={t.card.image} /></div>
                  {inside.length > 0 && (
                    <div className="shrink-0 px-[1vmin] pb-[0.8vmin] text-center font-bold leading-tight" style={{ fontSize: "clamp(0.62rem, 1.7vmin, 0.95rem)" }}>
                      {inside.map((x) => <div key={x.id}>✓ {cardLabel(x.card)}</div>)}
                    </div>
                  )}
                  {locked === t.id && <Burst count={14} />}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {fact && (
        <div className="pointer-events-none fixed inset-0 z-[80] grid place-items-center p-[6vmin]">
          <div className={`${pop} max-w-[min(90vw,560px)] text-center`} style={{ ...cardStyle(BRAND.cream, BRAND.navy), padding: "clamp(14px, 3vmin, 30px)", transform: "rotate(-1.5deg)" }}>
            <div className="font-extrabold uppercase tracking-wide" style={{ color: BRAND.orange, fontSize: "clamp(0.7rem, 1.8vmin, 0.9rem)" }}>Did you know?</div>
            <div className="font-extrabold" style={{ fontSize: "clamp(1.1rem, 3.4vmin, 1.8rem)" }}>{fact.title}</div>
            <p className="font-semibold" style={{ fontSize: "clamp(0.9rem, 2.6vmin, 1.3rem)" }}>{fact.text}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Fill in the blanks, and label the photo ──────────────────────────────

/** Placing cards on a board: right ones lock in, wrong ones wobble back; done when every real card is placed. */
function usePlacing(board: Board, sound: boolean, onDone: (r: Done) => void) {
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [shake, setShake] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);
  const t0 = useRef(Date.now());
  const total = realItems(board).length;
  const drop = (itemId: string, targetId: string) => {
    if (placed[itemId] || Object.values(placed).includes(targetId)) return;
    if (fits(board, itemId, targetId)) {
      const next = { ...placed, [itemId]: targetId };
      setPlaced(next);
      setLocked(targetId);
      playSfx("right", sound);
      if (Object.keys(next).length === total)
        window.setTimeout(() => onDone({ score: Math.max(0, total - missed.size), of: total, secs: Math.round((Date.now() - t0.current) / 1000) }), 900);
    } else {
      // A spare word counts once against the score however often it is tried.
      setMissed((m) => new Set(m).add(itemId));
      setShake(itemId);
      playSfx("wrong", sound);
      window.setTimeout(() => setShake(null), 520);
    }
  };
  const dt = useDragTap(drop, { disabled: (id) => !!placed[id], sound });
  return { placed, shake, locked, setLocked, dt, total };
}

function WordBank({ items, placed, shake, dt, pop }: {
  items: Board["items"]; placed: Record<string, string>; shake: string | null; dt: ReturnType<typeof useDragTap>; pop: string;
}) {
  return (
    <div className="flex shrink-0 flex-wrap content-start justify-center" style={{ gap: "1.2vmin" }}>
      {items.filter((it) => !placed[it.id]).map((it, i) => {
        const p = dt.item(it.id);
        return (
          <div key={it.id} {...p} style={{ ...cardStyle(BRAND.navy3), ...p.style, ["--i" as string]: i, padding: "0.5em 1em" }}
            className={`${pop} ${p.className} ${shake === it.id ? "fx-wobble" : ""} font-extrabold`}>
            <span style={{ fontSize: "clamp(0.9rem, 2.8vmin, 1.5rem)" }}>{cardLabel(it.card)}</span>
          </div>
        );
      })}
    </div>
  );
}

function GapsPlay({ content, seed, sound, onDone }: { content: MatchSortContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const pop = usePop();
  const board = useMemo(() => boardOf(content), [content]);
  const items = useMemo(() => shuffleAway(board.items, seed, (a, b) => a.id === b.id), [board, seed]);
  const { placed, shake, locked, setLocked, dt, total } = usePlacing(board, sound, onDone);
  const inGap = (targetId: string) => board.items.find((x) => placed[x.id] === targetId);
  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title} prompt={content.prompt || "Drag each word into its gap, or tap a word then tap the gap."}
        right={<Pill tone={BRAND.blue}>{Object.keys(placed).length} / {total}</Pill>} />
      <ol className="grid min-h-0 flex-1 content-center" style={{ gridTemplateRows: `repeat(${board.targets.length}, auto)`, gap: "1.6vmin" }}>
        {board.targets.map((t, i) => {
          const tp = dt.target(t.id);
          const got = inGap(t.id);
          const [before, after] = t.gap ?? ["", ""];
          return (
            <li key={t.id} className={`${pop} font-bold leading-relaxed`} style={{ ...cardStyle(BRAND.cream, BRAND.navy), ["--i" as string]: i, padding: "0.6em 1em", fontSize: "clamp(0.95rem, 3vmin, 1.7rem)" }}>
              {before}
              <span {...tp} onAnimationEnd={() => setLocked(null)}
                className={`relative inline-flex min-w-[5em] items-center justify-center align-middle ${tp.className} ${locked === t.id ? "fx-lock" : ""}`}
                style={{ margin: "0 0.25em", padding: "0.1em 0.6em", borderRadius: 12,
                  background: got ? BRAND.right : "rgba(2,24,65,0.08)", border: got ? "none" : "3px dashed rgba(2,24,65,0.35)" }}>
                {got ? `✓ ${cardLabel(got.card)}` : "\u00a0"}
                {locked === t.id && <Burst count={10} />}
              </span>
              {after}
            </li>
          );
        })}
      </ol>
      <WordBank items={items} placed={placed} shake={shake} dt={dt} pop={pop} />
    </div>
  );
}

function LabelPlay({ content, seed, sound, onDone }: { content: MatchSortContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const pop = usePop();
  const board = useMemo(() => boardOf(content), [content]);
  const items = useMemo(() => shuffleAway(board.items, seed, (a, b) => a.id === b.id), [board, seed]);
  const { placed, shake, locked, setLocked, dt, total } = usePlacing(board, sound, onDone);
  const on = (targetId: string) => board.items.find((x) => placed[x.id] === targetId);
  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title} prompt={content.prompt || "Drag each name onto its number on the photo, or tap a name then tap the number."}
        right={<Pill tone={BRAND.blue}>{Object.keys(placed).length} / {total}</Pill>} />
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="relative max-h-full max-w-full">
          <img src={content.image_url} alt={content.title ?? "The photo to label"} draggable={false}
            className="block max-h-[calc(100dvh-16rem)] max-w-full object-contain" style={{ borderRadius: "clamp(12px, 2vmin, 20px)" }} />
          {board.targets.map((t, i) => {
            const tp = dt.target(t.id);
            const got = on(t.id);
            return (
              <span key={t.id} {...tp} onAnimationEnd={() => setLocked(null)}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center font-extrabold ${tp.className} ${locked === t.id ? "fx-lock" : ""}`}
                style={{ left: `${t.at?.x ?? 50}%`, top: `${t.at?.y ?? 50}%`, minWidth: "2.4em", height: "2.4em", padding: got ? "0 0.7em" : 0,
                  borderRadius: 999, background: got ? BRAND.right : BRAND.bulb, color: BRAND.navy, border: `3px solid ${BRAND.navy}`,
                  boxShadow: "0 3px 0 rgba(0,0,0,0.35)", fontSize: "clamp(0.8rem, 2.4vmin, 1.25rem)", whiteSpace: "nowrap", ["--i" as string]: i }}>
                {got ? `${i + 1} ✓ ${cardLabel(got.card)}` : i + 1}
                {locked === t.id && <Burst count={10} />}
              </span>
            );
          })}
        </div>
      </div>
      {content.image_credit && <div className="shrink-0 text-right text-[10px] opacity-70">{content.image_credit}</div>}
      <WordBank items={items} placed={placed} shake={shake} dt={dt} pop={pop} />
    </div>
  );
}

// ── Put in order ─────────────────────────────────────────────────────────

function RankPlay({ content, seed, sound, onDone }: { content: RankOrderContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const pop = usePop();
  const items = useMemo(() => content.items.filter((i) => cardLabel(i)), [content]);
  const [order, setOrder] = useState<number[]>(() => shuffleAway(items.map((_, i) => i), seed));
  const [right, setRight] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<Set<number>>(new Set());
  const [first, setFirst] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const t0 = useRef(Date.now());

  // Swap two places: the ones already right stay put.
  const swap = (a: string, b: string) => {
    const i = order.indexOf(Number(a));
    const j = order.indexOf(Number(b));
    if (i < 0 || j < 0 || right.has(i) || right.has(j)) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
    playSfx("flip", sound);
  };
  const dt = useDragTap(swap, { disabled: (id) => right.has(order.indexOf(Number(id))), sound });

  const check = () => {
    const ok = new Set(order.map((v, i) => (v === i ? i : -1)).filter((i) => i >= 0));
    const wrong = new Set(order.map((_, i) => i).filter((i) => !ok.has(i)));
    if (first === null) setFirst(rankScore(order));
    setTries((t) => t + 1);
    setRight(ok);
    setShake(wrong);
    playSfx(wrong.size ? "wrong" : "right", sound);
    window.setTimeout(() => setShake(new Set()), 520);
    if (!wrong.size) window.setTimeout(() => onDone({ score: first ?? items.length, of: items.length, secs: Math.round((Date.now() - t0.current) / 1000) }), 900);
  };

  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title} prompt={content.prompt || "Drag to swap two cards, or tap one then another. Then press Check."}
        right={tries > 0 ? <Pill tone={BRAND.blue}>{right.size} / {items.length} right</Pill> : undefined} />
      {content.top_label && <div className="shrink-0 text-center font-extrabold" style={{ color: BRAND.bulb, fontSize: "clamp(0.85rem, 2.4vmin, 1.3rem)" }}>▲ {content.top_label}</div>}
      <div className="grid min-h-0 flex-1" style={{ gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))`, gap: "1.1vmin" }}>
        {order.map((v, i) => {
          const p = dt.item(String(v));
          const tp = dt.target(String(v));
          const ok = right.has(i);
          return (
            <div key={v} {...tp} className={`min-h-0 ${tp.className}`}>
              <div {...p} className={`${pop} relative flex h-full items-center ${p.className} ${shake.has(i) ? "fx-wobble" : ""} ${ok ? "fx-lock" : ""}`}
                style={{ ...cardStyle(ok ? BRAND.right : BRAND.navy3, ok ? BRAND.navy : "#fff"), ...p.style, ["--i" as string]: i, cursor: ok ? "default" : "grab" }}>
                <span className="grid h-full shrink-0 place-items-center font-extrabold" style={{ width: "clamp(34px, 8vmin, 70px)", fontSize: "clamp(1rem, 3vmin, 1.7rem)", color: ok ? BRAND.navy : BRAND.bulb }}>
                  {ok ? "✓" : i + 1}
                </span>
                <div className="min-w-0 flex-1 h-full"><CardFace text={items[v].text} image={items[v].image} /></div>
              </div>
            </div>
          );
        })}
      </div>
      {content.bottom_label && <div className="shrink-0 text-center font-extrabold" style={{ color: BRAND.bulb, fontSize: "clamp(0.85rem, 2.4vmin, 1.3rem)" }}>▼ {content.bottom_label}</div>}
      <div className="flex shrink-0 justify-center"><BrandButton onClick={check}>Check</BrandButton></div>
    </div>
  );
}

// ── Pairs ────────────────────────────────────────────────────────────────

function PairsPlay({ content, seed, sound, onDone }: { content: PairsGameContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const pop = usePop();
  const deck = useMemo(() => pairsDeck(content, seed), [content, seed]);
  const pairs = deck.length / 2;
  const [up, setUp] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [justMatched, setJustMatched] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [miss, setMiss] = useState(false);
  const secs = useElapsed(matched.size < pairs);
  const box = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAspect(el.clientWidth / Math.max(1, el.clientHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { cols, rows } = gridFor(deck.length, aspect);

  const tap = (id: string) => {
    const card = deck.find((c) => c.id === id)!;
    if (matched.has(card.pair) || up.includes(id) || up.length >= 2) return;
    playSfx("flip", sound);
    const next = [...up, id];
    setUp(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next.map((x) => deck.find((c) => c.id === x)!);
    if (a.pair === b.pair) {
      window.setTimeout(() => {
        const done = new Set(matched).add(a.pair);
        setMatched(done);
        setJustMatched(a.pair);
        setUp([]);
        playSfx("right", sound);
        if (done.size === pairs) window.setTimeout(() => onDone({ score: pairs, of: pairs, moves: moves + 1, secs }), 900);
      }, 380);
    } else {
      window.setTimeout(() => setMiss(true), 500);
      window.setTimeout(() => {
        setUp([]);
        setMiss(false);
      }, 1000);
    }
  };

  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title} prompt={content.prompt || "Turn two cards. Find all the pairs."}
        right={<div className="flex" style={{ gap: "1vmin" }}>
          {content.moves !== false && <Pill tone={BRAND.blue}>{moves} moves</Pill>}
          {content.timer !== false && <Pill>{clock(secs)}</Pill>}
        </div>} />
      <div ref={box} className="grid min-h-0 flex-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gap: "clamp(4px, 1.1vmin, 12px)" }}>
        {deck.map((c, i) => {
          const isUp = up.includes(c.id) || matched.has(c.pair);
          const done = matched.has(c.pair);
          return (
            <button key={c.id} type="button" onClick={() => tap(c.id)} aria-label={isUp ? cardLabel(c.card) : "Hidden card"}
              className={`fx-card ${pop} relative min-h-0 min-w-0 ${miss && up.includes(c.id) ? "fx-wobble" : ""} ${justMatched === c.pair ? "fx-lock" : ""}`}
              style={{ ["--i" as string]: i, borderRadius: "clamp(10px, 1.8vmin, 18px)" }}>
              <div className={`fx-card-inner ${isUp ? "is-up" : ""}`}>
                <div className="fx-face grid place-items-center" style={{ ...cardStyle(BRAND.blue), backgroundImage: "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.18) 0 18%, transparent 19%)" }}>
                  <span className="font-extrabold" style={{ color: BRAND.bulb, fontSize: "clamp(1.1rem, 4vmin, 2.4rem)" }}>?</span>
                </div>
                <div className="fx-face fx-face-front" aria-hidden={!isUp} style={{ ...cardStyle(done ? BRAND.right : BRAND.cream, BRAND.navy) }}>
                  <CardFace text={c.card.text} image={c.card.image} />
                </div>
              </div>
              {justMatched === c.pair && c.id.endsWith("a") && <Burst count={12} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Anagrams ─────────────────────────────────────────────────────────────

function AnagramPlay({ content, seed, sound, onDone }: { content: AnagramContent; seed: string; sound: boolean; onDone: (r: Done) => void }) {
  const words = useMemo(() => content.words.filter((w) => anagramAnswer(w.word).length >= 2), [content]);
  const [w, setW] = useState(0);
  const [solved, setSolved] = useState(0);
  const t0 = useRef(Date.now());
  const next = (gotIt: boolean) => {
    const s = solved + (gotIt ? 1 : 0);
    setSolved(s);
    if (w + 1 >= words.length) onDone({ score: s, of: words.length, secs: Math.round((Date.now() - t0.current) / 1000) });
    else setW(w + 1);
  };
  const word = words[w];
  if (!word) return null;
  return (
    <div className={stage} style={pad}>
      <GameHeader title={content.title || "Unscramble the word"} right={<Pill tone={BRAND.blue}>{w + 1} / {words.length}</Pill>} />
      <AnagramWord key={`${seed}:${w}`} word={word} seed={`${seed}:${w}`} sound={sound} onSolved={next} />
    </div>
  );
}

function AnagramWord({ word, seed, sound, onSolved }: {
  word: AnagramContent["words"][number]; seed: string; sound: boolean; onSolved: (gotIt: boolean) => void;
}) {
  const pop = usePop();
  const answer = anagramAnswer(word.word);
  const tiles = useMemo(() => scramble(word.word, seed), [word.word, seed]);
  // Where each letter sits in the answer: null is a gap (a space in the word).
  const shape = useMemo(() => [...word.word.toUpperCase().trim()].map((ch) => (/\s/.test(ch) ? null : ch)), [word.word]);
  const [slots, setSlots] = useState<(number | null)[]>(() => answer.split("").map(() => null));
  const [clue2, setClue2] = useState(false);
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(false);
  const [win, setWin] = useState<null | boolean>(null);
  const used = new Set(slots.filter((s): s is number => s !== null));

  const place = (tile: number, at?: number) => {
    if (win !== null) return;
    setSlots((s) => {
      const next = s.map((x) => (x === tile ? null : x));
      const where = at ?? next.indexOf(null);
      if (where < 0) return s;
      next[where] = tile;
      return next;
    });
    playSfx("pick", sound);
  };
  const dt = useDragTap((item, target) => {
    if (target.startsWith("slot")) place(Number(item), Number(target.slice(4)));
  }, { disabled: (id) => used.has(Number(id)), sound, tapLifts: false });

  // Every slot filled: check it.
  useEffect(() => {
    if (slots.some((s) => s === null) || win !== null) return;
    const said = slots.map((s) => tiles[s!]).join("");
    if (said === answer) {
      setWin(true);
      playSfx("right", sound);
      window.setTimeout(() => onSolved(true), 1300);
    } else {
      setShake(true);
      setWrong((n) => n + 1);
      playSfx("wrong", sound);
      window.setTimeout(() => {
        setShake(false);
        // Letters in the wrong place go back.
        setSlots((s) => s.map((t, i) => (t !== null && tiles[t] === answer[i] ? t : null)));
      }, 650);
    }
  }, [slots, tiles, answer, win, sound, onSolved]);

  const giveUp = () => {
    setWin(false);
    const free = tiles.map((_, i) => i);
    setSlots(answer.split("").map((ch) => free.splice(Math.max(0, free.findIndex((i) => tiles[i] === ch)), 1)[0]));
    window.setTimeout(() => onSolved(false), 1800);
  };

  const n = answer.length;
  const tile = `min(17vmin, ${Math.floor(90 / Math.max(shape.length, 4))}vw, 96px)`;
  let letterAt = -1;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center" style={{ gap: "clamp(12px, 3vmin, 30px)" }}>
      {word.clue1 && <p className={`max-w-[90%] text-center font-bold ${pop}`} style={{ fontSize: "clamp(1rem, 3.2vmin, 1.8rem)" }}>💡 {word.clue1}</p>}
      {clue2 && word.clue2 && <p className={`max-w-[90%] text-center font-semibold ${pop}`} style={{ fontSize: "clamp(0.9rem, 2.8vmin, 1.5rem)", color: BRAND.bulb }}>➕ {word.clue2}</p>}
      <div className={`relative flex flex-wrap justify-center ${shake ? "fx-wobble" : ""}`} style={{ gap: "clamp(4px, 1vmin, 10px)", borderRadius: 16 }}>
        {shape.map((ch, k) => {
          if (ch === null) return <span key={k} style={{ width: `calc(${tile} / 2)` }} />;
          letterAt++;
          const i = letterAt;
          const t = slots[i];
          const tp = dt.target(`slot${i}`);
          return (
            <button key={k} type="button" {...tp} onClick={() => (t !== null && win === null ? setSlots((s) => s.map((x, j) => (j === i ? null : x))) : tp.onClick())}
              className={`grid place-items-center font-extrabold ${tp.className} ${win ? "fx-lock" : ""}`}
              style={{ ...cardStyle(t === null ? "rgba(255,255,255,0.08)" : win ? BRAND.right : win === false ? BRAND.amber : BRAND.cream, BRAND.navy),
                width: tile, height: tile, fontSize: `calc(${tile} * 0.5)`, border: t === null ? "3px dashed rgba(244,241,255,0.35)" : "none",
                ["--i" as string]: i, animationDelay: win ? `${i * 60}ms` : undefined }}>
              {t !== null ? tiles[t] : ""}
            </button>
          );
        })}
        {win && <Burst count={24} spread={1.6} />}
      </div>
      <div className="flex flex-wrap justify-center" style={{ gap: "clamp(6px, 1.4vmin, 14px)", minHeight: tile }}>
        {tiles.map((ch, i) => {
          if (used.has(i)) return <span key={i} style={{ width: tile, height: tile }} />;
          const p = dt.item(String(i));
          return (
            <div key={i} {...p} onClick={() => place(i)} className={`${pop} grid place-items-center font-extrabold ${p.className}`}
              style={{ ...cardStyle(OPTION_TONES[i % 4].bg, OPTION_TONES[i % 4].fg), ...p.style, width: tile, height: tile, fontSize: `calc(${tile} * 0.5)`, ["--i" as string]: i }}>
              {ch}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center" style={{ gap: "1.6vmin" }}>
        {word.clue2 && !clue2 && win === null && (
          <button type="button" onClick={() => setClue2(true)} className="rounded-full font-bold"
            style={{ background: BRAND.navy3, padding: "0.6em 1.3em", fontSize: "clamp(0.85rem, 2.3vmin, 1.15rem)" }}>Show another clue</button>
        )}
        {wrong >= 3 && win === null && (
          <button type="button" onClick={giveUp} className="rounded-full font-bold"
            style={{ background: BRAND.navy3, padding: "0.6em 1.3em", fontSize: "clamp(0.85rem, 2.3vmin, 1.15rem)" }}>Show me the word</button>
        )}
      </div>
    </div>
  );
}

// ── Closest answer wins ──────────────────────────────────────────────────

function ClosestPlay({ content, sent, onSend, onChange, tablet }: {
  content: ClosestNumberContent; sent: Done | null; onSend: (r: Done) => void; onChange: () => void; tablet: boolean;
}) {
  const pop = usePop();
  const [typed, setTyped] = useState("");
  const value = readNumber(typed);
  const unit = content.unit?.trim();
  if (sent) {
    const said = `${sent.value?.toLocaleString("en-GB")}${unit ? ` ${unit}` : ""}`;
    if (tablet) return <TabletThanks detail={`Your answer: ${said}`} onChange={() => { setTyped(""); onChange(); }} />;
    return (
      <div className={`${stage} items-center justify-center text-center`} style={pad}>
        <Burst count={20} />
        <div className={`${pop} font-extrabold`} style={{ fontSize: "clamp(1.6rem, 6vmin, 3rem)" }}>Sent!</div>
        <div className={`${pop} font-extrabold tabular-nums`} style={{ fontSize: "clamp(2.4rem, 11vmin, 6rem)", color: BRAND.bulb }}>{said}</div>
        <p className="font-semibold" style={{ color: "#c9d3ee", fontSize: "clamp(0.9rem, 2.4vmin, 1.2rem)" }}>Watch the big screen for the answer.</p>
        <button type="button" onClick={() => { setTyped(""); onChange(); }} className="rounded-full font-bold" style={{ background: BRAND.navy3, padding: "0.6em 1.4em" }}>Change my answer</button>
      </div>
    );
  }
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];
  const press = (k: string) => {
    playSfx("pick", !tablet);
    setTyped((t) => (k === "⌫" ? t.slice(0, -1) : t.length >= 12 ? t : k === "." && t.includes(".") ? t : t + k));
  };
  return (
    <div className={stage} style={pad}>
      <div className="shrink-0 font-extrabold uppercase tracking-wider" style={{ color: BRAND.bulb, fontSize: "clamp(0.75rem, 2vmin, 1rem)" }}>{content.title || "Closest answer wins"}</div>
      <h1 className="shrink-0 font-extrabold leading-tight" style={{ fontSize: "clamp(1.25rem, 4.6vmin, 2.6rem)" }}>{content.question}</h1>
      {content.image && <img src={content.image} alt="" className="mx-auto min-h-0 max-h-[24vh] rounded-xl object-contain" />}
      <div className="mx-auto flex w-full max-w-[520px] min-h-0 flex-1 flex-col justify-end" style={{ gap: "1.4vmin" }}>
        <div className="shrink-0 rounded-2xl text-center font-extrabold tabular-nums" style={{ background: BRAND.cream, color: BRAND.navy, fontSize: "clamp(1.8rem, 7vmin, 3.6rem)", padding: "0.15em 0.4em", minHeight: "1.5em" }}>
          {typed || <span style={{ opacity: 0.3 }}>?</span>}{unit && <span style={{ fontSize: "0.5em", opacity: 0.6 }}> {unit}</span>}
        </div>
        <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: "minmax(0, 1fr)", gap: "1.2vmin", maxHeight: "min(46vh, 420px)" }}>
          {keys.map((k, i) => (
            <button key={k} type="button" onClick={() => press(k)} className={`${pop} font-extrabold active:scale-95 transition-transform`}
              style={{ ...cardStyle(k === "⌫" ? BRAND.navy3 : BRAND.blue), fontSize: "clamp(1.2rem, 4.4vmin, 2.4rem)", ["--i" as string]: i }}>{k}</button>
          ))}
        </div>
        <div className="flex shrink-0 justify-center">
          <BrandButton disabled={value === null} onClick={() => value !== null && onSend({ value })}>Send my answer</BrandButton>
        </div>
      </div>
    </div>
  );
}
