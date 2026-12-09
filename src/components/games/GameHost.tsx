/**
 * The big screen during a solo activity: what to do, who has finished (Blue v
 * Red in the room; counts and stars in a tablet class, never names), and the
 * tutor's "Show the answers". In a tablet class the reveal goes to every
 * tablet through setLive; in the room it shows here.
 */
import { useMemo, useState } from "react";
import { ActivityTag, BRAND, BrandButton, TEAM_TONES } from "@/components/BrandKit";
import { useClassResults } from "@/components/TabletActivities";
import { useHostClass } from "@/lib/tablet";
import { closestFirst, gameName, gameKey, latestPerPlayer, type GameContent, type GameResult } from "@/lib/games";
import { Burst, clock, starsFor } from "./fun";
import { GameReveal } from "./GameReveal";

const HOW: Record<GameContent["type"], string> = {
  match_sort: "Drag each card to where it belongs",
  rank_order: "Put the cards in order",
  closest_number: "Send your best guess",
  pairs_game: "Find all the pairs",
  anagram: "Unscramble the letters",
};

const howTo = (c: GameContent) =>
  c.type === "match_sort" && c.mode === "gaps" ? "Drag each word into its gap"
    : c.type === "match_sort" && c.mode === "label" ? "Drag each name onto its number"
    : HOW[c.type];

export function GameHost({ content, sessionId }: { content: GameContent; sessionId?: string }) {
  const { mode, live, setLive } = useHostClass();
  const tabletClass = mode === "tablet";
  const key = useMemo(() => gameKey(content), [content]);
  const rows = latestPerPlayer(useClassResults<GameResult>(sessionId, "game", key));
  const [shown, setShown] = useState(false);
  const revealed = tabletClass ? !!(live as { revealed?: boolean } | null)?.revealed : shown;
  const reveal = () => (tabletClass ? void setLive?.({ revealed: true }) : setShown(true));
  const hide = () => (tabletClass ? void setLive?.({ revealed: false }) : setShown(false));
  const closest = content.type === "closest_number";

  const teamOf = (r: Row) => (r.team === "red" || r.data.side === "screen2" ? "red" : "blue");

  return (
    <div className="h-screen w-full bg-stage text-[#f4f1ff] relative flex flex-col overflow-hidden" style={{ padding: "4vmin 5vmin 7vmin", gap: "2.4vmin" }}>
      <ActivityTag kind="quiz">{gameName(content)}</ActivityTag>
      {revealed ? (
        <div className="relative mx-auto mt-[4vmin] flex min-h-0 w-full max-w-[1500px] flex-1 flex-col">
          <Burst fixed count={50} />
          {closest ? <ClosestResults content={content} rows={rows} tabletClass={tabletClass} teamOf={teamOf} /> : <GameReveal content={content} />}
        </div>
      ) : (
        <div className="mx-auto mt-[5vmin] flex min-h-0 w-full max-w-[1400px] flex-1 flex-col items-center text-center" style={{ gap: "2.6vmin" }}>
          <h1 className="font-extrabold leading-tight fx-pop" style={{ fontSize: "clamp(2rem, 6vmin, 5rem)" }}>
            {closest ? content.question : content.title || howTo(content)}
          </h1>
          {!closest && content.title && <p className="font-bold" style={{ fontSize: "clamp(1.1rem, 3vmin, 2.2rem)", color: "#c9d3ee" }}>{howTo(content)} on your screen.</p>}
          {content.type === "match_sort" && content.mode === "label" && content.image_url && (
            <div className="relative min-h-0 max-h-[38vh]">
              <img src={content.image_url} alt="" className="block max-h-[38vh] rounded-2xl object-contain" />
              {(content.label_at ?? []).slice(0, (content.labels ?? []).length).map((p, i) => (
                <span key={i} className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-extrabold"
                  style={{ left: `${p.x}%`, top: `${p.y}%`, width: "2.2em", height: "2.2em", background: BRAND.bulb, color: BRAND.navy, border: `3px solid ${BRAND.navy}` }}>{i + 1}</span>
              ))}
            </div>
          )}
          {closest && content.image && <img src={content.image} alt="" className="min-h-0 max-h-[34vh] rounded-2xl object-contain" />}
          {closest && <p className="font-bold" style={{ fontSize: "clamp(1.1rem, 3vmin, 2.2rem)", color: "#c9d3ee" }}>Send your guess on your screen. Closest wins!</p>}
          {tabletClass ? <ClassProgress rows={rows} closest={closest} /> : <TeamProgress rows={rows} content={content} teamOf={teamOf} />}
        </div>
      )}
      <div className="absolute bottom-[2.6vmin] left-1/2 -translate-x-1/2">
        {revealed
          ? <button type="button" onClick={hide} className="rounded-full font-bold" style={{ background: BRAND.navy3, padding: "0.6em 1.4em", fontSize: "clamp(0.9rem, 1.8vmin, 1.3rem)" }}>Hide the answers</button>
          : <BrandButton onClick={reveal}>Show the answers</BrandButton>}
      </div>
    </div>
  );
}

type Row = { participant_id: string | null; team: string | null; data: GameResult };

/** Room: one card per touch screen, Blue and Red, with their result once they finish. */
function TeamProgress({ rows, content, teamOf }: { rows: Row[]; content: GameContent; teamOf: (r: Row) => "blue" | "red" }) {
  const of = (t: "blue" | "red") => rows.find((r) => teamOf(r) === t);
  const closest = content.type === "closest_number";
  const done = (["blue", "red"] as const).map((t) => of(t));
  const better = done[0] && done[1] && !closest
    ? ((done[0].data.score ?? 0) - (done[1].data.score ?? 0) || (done[1].data.moves ?? done[1].data.secs ?? 0) - (done[0].data.moves ?? done[0].data.secs ?? 0))
    : 0;
  return (
    <div className="grid w-full max-w-[1100px] grid-cols-2" style={{ gap: "3vmin" }}>
      {(["blue", "red"] as const).map((t, i) => {
        const r = done[i];
        const win = (better > 0 && t === "blue") || (better < 0 && t === "red");
        return (
          <div key={t} className={`relative flex flex-col items-center justify-center ${r ? "fx-lock" : ""}`}
            style={{ background: TEAM_TONES[t].bg, borderRadius: "clamp(16px, 3vmin, 34px)", padding: "3vmin", minHeight: "24vh", boxShadow: win ? `0 0 0 0.8vmin ${BRAND.bulb}` : "none" }}>
            {win && <span className="fx-star absolute -top-[4vmin] text-[7vmin]" aria-label="Winner">👑</span>}
            <div className="font-extrabold" style={{ fontSize: "clamp(1.2rem, 3.4vmin, 2.6rem)" }}>{TEAM_TONES[t].name}</div>
            {r ? (
              <div className="font-extrabold tabular-nums" style={{ fontSize: "clamp(1.6rem, 6vmin, 4.6rem)", color: BRAND.bulb }}>
                {closest ? (r.data.value ?? 0).toLocaleString("en-GB")
                  : content.type === "pairs_game" ? `${r.data.moves} moves` : `${r.data.score} / ${r.data.of}`}
              </div>
            ) : (
              <div className="font-bold opacity-80" style={{ fontSize: "clamp(1rem, 2.8vmin, 2rem)" }}>{closest ? "Thinking…" : "Playing…"}</div>
            )}
            {r?.data.secs != null && !closest && <div className="font-semibold opacity-85" style={{ fontSize: "clamp(0.9rem, 2.2vmin, 1.6rem)" }}>{clock(r.data.secs)}</div>}
          </div>
        );
      })}
    </div>
  );
}

/** A tablet class: how many have finished and how they did. No names on the big screen. */
function ClassProgress({ rows, closest }: { rows: Row[]; closest: boolean }) {
  const stars = [3, 2, 1].map((s) => rows.filter((r) => starsFor(r.data.score ?? 0, r.data.of ?? 0) === s).length);
  return (
    <div className="flex flex-col items-center" style={{ gap: "2.4vmin" }}>
      <div className="font-extrabold tabular-nums fx-lock" key={rows.length} style={{ fontSize: "clamp(3rem, 14vmin, 10rem)", color: BRAND.bulb, lineHeight: 1 }}>{rows.length}</div>
      <div className="font-bold" style={{ fontSize: "clamp(1.1rem, 3vmin, 2.2rem)" }}>{closest ? (rows.length === 1 ? "guess in" : "guesses in") : "finished"}</div>
      {!closest && rows.length > 0 && (
        <div className="flex" style={{ gap: "3vmin" }}>
          {stars.map((n, i) => (
            <div key={i} className="text-center">
              <div style={{ color: BRAND.bulb, fontSize: "clamp(1rem, 3vmin, 2rem)" }}>{"★".repeat(3 - i)}</div>
              <div className="font-extrabold tabular-nums" style={{ fontSize: "clamp(1.4rem, 4.4vmin, 3.2rem)" }}>{n}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Closest answer wins: the answer, then every guess closest first with points. */
function ClosestResults({ content, rows, tabletClass, teamOf }: {
  content: Extract<GameContent, { type: "closest_number" }>; rows: Row[]; tabletClass: boolean; teamOf: (r: Row) => "blue" | "red";
}) {
  const ranked = closestFirst(content.answer, rows.filter((r) => typeof r.data.value === "number").map((r) => ({ ...r, value: r.data.value! })));
  const unit = content.unit ? ` ${content.unit}` : "";
  return (
    <div className="flex h-full min-h-0 flex-col items-center text-center" style={{ gap: "2vmin" }}>
      <p className="font-bold" style={{ fontSize: "clamp(1.1rem, 3vmin, 2.2rem)" }}>{content.question}</p>
      <div className="fx-pop font-extrabold tabular-nums" style={{ color: BRAND.bulb, fontSize: "clamp(3rem, 12vmin, 9rem)", lineHeight: 1 }}>
        {content.answer.toLocaleString("en-GB")}<span style={{ fontSize: "0.4em" }}>{unit}</span>
      </div>
      <ol className="flex w-full max-w-[900px] min-h-0 flex-col overflow-hidden" style={{ gap: "1.2vmin" }}>
        {ranked.slice(0, tabletClass ? 6 : 2).map((g, i) => {
          const t = teamOf(g);
          return (
            <li key={i} className="fx-pop flex items-center justify-between rounded-2xl font-extrabold"
              style={{ ["--i" as string]: i + 3, background: i === 0 ? BRAND.bulb : TEAM_TONES[t].bg, color: i === 0 ? BRAND.navy : "#fff", padding: "1.2vmin 3vmin", fontSize: "clamp(1.1rem, 3.2vmin, 2.4rem)" }}>
              <span>{i === 0 ? "👑 " : `${i + 1}. `}{tabletClass ? TEAM_TONES[t].name.replace(" team", "") : TEAM_TONES[t].name}</span>
              <span className="tabular-nums">{g.value.toLocaleString("en-GB")}{unit}
                <span className="opacity-70" style={{ fontSize: "0.6em" }}> ({g.off === 0 ? "spot on!" : `${g.off.toLocaleString("en-GB")} off`})</span>
                {content.points !== false && g.points > 0 && <span style={{ fontSize: "0.7em" }}> · +{g.points}</span>}
              </span>
            </li>
          );
        })}
        {ranked.length === 0 && <li className="font-bold opacity-80" style={{ fontSize: "clamp(1rem, 2.6vmin, 1.8rem)" }}>No guesses came in.</li>}
      </ol>
    </div>
  );
}
