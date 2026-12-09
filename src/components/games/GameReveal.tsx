/** The right answers of a solo activity, drawn the same on the big screen and (smaller) on learner screens. */
import { useMemo } from "react";
import { BRAND, OPTION_TONES } from "@/components/BrandKit";
import { anagramAnswer, boardOf, cardLabel, type GameContent } from "@/lib/games";
import { CardFace, cardStyle } from "./fun";

export function GameReveal({ content, compact = false }: { content: GameContent; compact?: boolean }) {
  const size = compact ? "clamp(0.75rem, 2.2vmin, 1.15rem)" : "clamp(0.9rem, 2.3vmin, 1.6rem)";
  const head = (
    <div className="shrink-0 text-center">
      <div className="font-extrabold uppercase tracking-wider" style={{ color: BRAND.right, fontSize: compact ? "clamp(0.75rem, 2vmin, 1rem)" : "clamp(0.9rem, 1.8vmin, 1.3rem)" }}>The answers</div>
      {content.title && <h2 className="font-extrabold" style={{ fontSize: compact ? "clamp(1rem, 3.4vmin, 1.8rem)" : "clamp(1.4rem, 3.6vmin, 3rem)" }}>{content.title}</h2>}
    </div>
  );
  const board = useMemo(() => (content.type === "match_sort" ? boardOf(content) : null), [content]);

  switch (content.type) {
    case "match_sort": {
      const b = board!;
      if (content.mode === "gaps")
        return (
          <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.4vmin" }}>
            {head}
            <ol className="grid min-h-0 flex-1 content-center" style={{ gap: "1.2vmin" }}>
              {b.targets.map((t, i) => (
                <li key={t.id} className="fx-pop font-bold leading-relaxed" style={{ ...cardStyle(BRAND.cream, BRAND.navy), padding: "0.5em 1em", fontSize: size, ["--i" as string]: i }}>
                  {t.gap?.[0]}
                  <span className="rounded-lg px-[0.5em] font-extrabold" style={{ background: BRAND.right }}>{t.answer}</span>
                  {t.gap?.[1]}
                </li>
              ))}
            </ol>
          </div>
        );
      if (content.mode === "label")
        return (
          <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.2vmin" }}>
            {head}
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <div className="relative max-h-full max-w-full">
                <img src={content.image_url} alt={content.title ?? ""} className="block max-h-[calc(100dvh-10rem)] max-w-full object-contain" style={{ borderRadius: 16 }} />
                {b.targets.map((t, i) => (
                  <span key={t.id} className="fx-pop absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full font-extrabold"
                    style={{ left: `${t.at?.x ?? 50}%`, top: `${t.at?.y ?? 50}%`, background: BRAND.right, color: BRAND.navy, border: `3px solid ${BRAND.navy}`,
                      padding: "0.2em 0.7em", fontSize: size, ["--i" as string]: i }}>
                    {i + 1} {cardLabel(b.items.find((x) => x.target === t.id)?.card)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      if (content.mode === "sort")
        return (
          <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.6vmin" }}>
            {head}
            <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: `repeat(${Math.min(b.targets.length, 4)}, minmax(0, 1fr))`, gap: "1.6vmin" }}>
              {b.targets.map((t, i) => (
                <div key={t.id} className="fx-pop flex min-h-0 flex-col overflow-hidden" style={{ ...cardStyle(OPTION_TONES[i % 4].bg, OPTION_TONES[i % 4].fg), padding: "1.4vmin", ["--i" as string]: i }}>
                  <div className="shrink-0 text-center font-extrabold" style={{ fontSize: size }}>{t.card.text}</div>
                  <ul className="mt-[1vmin] flex flex-wrap content-start justify-center" style={{ gap: "0.8vmin" }}>
                    {b.items.filter((x) => x.target === t.id).map((x) => (
                      <li key={x.id} className="rounded-full font-bold" style={{ background: "rgba(2,24,65,0.5)", color: "#fff", padding: "0.2em 0.7em", fontSize: `calc(${size} * 0.85)` }}>{cardLabel(x.card)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        );
      return (
        <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.2vmin" }}>
          {head}
          <div className="grid min-h-0 flex-1" style={{ gridTemplateRows: `repeat(${b.items.length}, minmax(0, 1fr))`, gap: "1vmin" }}>
            {b.items.map((x, i) => {
              const t = b.targets.find((y) => y.id === x.target)!;
              return (
                <div key={x.id} className="fx-pop grid min-h-0 items-center" style={{ gridTemplateColumns: "1fr auto 1fr", gap: "1.4vmin", ["--i" as string]: i }}>
                  <div className="h-full min-h-0" style={cardStyle(BRAND.navy3)}><CardFace text={x.card.text} image={x.card.image} /></div>
                  <span className="font-extrabold" style={{ color: BRAND.right, fontSize: size }}>→</span>
                  <div className="h-full min-h-0" style={cardStyle(BRAND.right, BRAND.navy)}><CardFace text={t.card.text} image={t.card.image} /></div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    case "rank_order":
      return (
        <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.2vmin" }}>
          {head}
          {content.top_label && <div className="text-center font-extrabold" style={{ color: BRAND.bulb, fontSize: size }}>▲ {content.top_label}</div>}
          <ol className="grid min-h-0 flex-1" style={{ gridTemplateRows: `repeat(${content.items.length}, minmax(0, 1fr))`, gap: "1vmin" }}>
            {content.items.map((it, i) => (
              <li key={i} className="fx-pop flex min-h-0 items-center" style={{ ...cardStyle(BRAND.right, BRAND.navy), ["--i" as string]: i }}>
                <span className="shrink-0 px-[2vmin] font-extrabold" style={{ fontSize: size }}>{i + 1}</span>
                <div className="h-full min-w-0 flex-1"><CardFace text={it.text} image={it.image} /></div>
              </li>
            ))}
          </ol>
          {content.bottom_label && <div className="text-center font-extrabold" style={{ color: BRAND.bulb, fontSize: size }}>▼ {content.bottom_label}</div>}
        </div>
      );
    case "pairs_game":
      return (
        <div className="flex h-full min-h-0 w-full flex-col" style={{ gap: "1.4vmin" }}>
          {head}
          <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: `repeat(${compact ? 2 : 4}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)", gap: "1.2vmin" }}>
            {content.pairs.filter((p) => cardLabel(p.a)).map((p, i) => (
              <div key={i} className="fx-pop flex min-h-0 items-center justify-center" style={{ ...cardStyle(BRAND.cream, BRAND.navy), ["--i" as string]: i, gap: "0.6vmin" }}>
                <div className="h-full min-w-0 flex-1"><CardFace text={p.a.text} image={p.a.image} /></div>
                {p.b && cardLabel(p.b) && <><span className="font-extrabold" style={{ color: BRAND.orange }}>=</span><div className="h-full min-w-0 flex-1"><CardFace text={p.b.text} image={p.b.image} /></div></>}
              </div>
            ))}
          </div>
        </div>
      );
    case "anagram":
      return (
        <div className="flex h-full min-h-0 w-full flex-col items-center justify-center" style={{ gap: "2vmin" }}>
          {head}
          {content.words.filter((w) => anagramAnswer(w.word)).map((w, i) => (
            <div key={i} className="fx-pop text-center" style={{ ["--i" as string]: i }}>
              <div className="font-extrabold tracking-[0.18em]" style={{ color: BRAND.bulb, fontSize: compact ? "clamp(1.3rem, 5vmin, 2.6rem)" : "clamp(1.8rem, 5vmin, 4rem)" }}>{w.word.toUpperCase()}</div>
              {w.clue1 && <div className="font-semibold" style={{ color: "#c9d3ee", fontSize: size }}>{w.clue1}</div>}
            </div>
          ))}
        </div>
      );
    case "closest_number":
      return (
        <div className="flex h-full w-full flex-col items-center justify-center text-center" style={{ gap: "2vmin" }}>
          {head}
          <p className="font-bold" style={{ fontSize: size }}>{content.question}</p>
          <div className="fx-pop font-extrabold tabular-nums" style={{ color: BRAND.bulb, fontSize: compact ? "clamp(2.4rem, 12vmin, 6rem)" : "clamp(3rem, 12vmin, 9rem)" }}>
            {content.answer.toLocaleString("en-GB")}{content.unit ? <span style={{ fontSize: "0.4em" }}> {content.unit}</span> : null}
          </div>
        </div>
      );
  }
}
