import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { sounds } from "@/lib/audio";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";
import { answerLabel, bothAnswered, isCorrect, type QAAnswers, type QAContent } from "@/lib/questionsAnswers";
import { ActivityTag, AnswerButton, BlobMark, BrandButton, BRAND, letter, optionTone, TEAM_TONES } from "@/components/BrandKit";

type State = { index: number; a1: QAAnswers; a2: QAAnswers };
const empty = (): State => ({ index: 0, a1: {}, a2: {} });
// Earlier answers are never overwritten, so a screen cannot change its answer.
const merge = (a: State, b: State): State => ({ index: Math.max(a.index, b.index), a1: { ...b.a1, ...a.a1 }, a2: { ...b.a2, ...a.a2 } });
const isState = (v: unknown): v is State => !!v && typeof (v as State).index === "number" && typeof (v as State).a1 === "object" && typeof (v as State).a2 === "object";

export function QuestionsAnswersRenderer({ content, screen, sessionId, slotId }: {
  content: QAContent; screen: "host" | "screen1" | "screen2"; sessionId?: string; slotId?: string;
}) {
  const questions = Array.isArray(content.questions) ? content.questions : [];
  const [state, setState] = useState<State>(empty);
  const [typed, setTyped] = useState("");
  const [message, setMessage] = useState("");
  const current = useRef(state);
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const key = JSON.stringify([slotId, questions.map((q) => q.id)]);
  const storageKey = `qa:${sessionId}:${key}:${screen}`;
  const apply = (next: State) => { current.current = next; setState(next); };

  useEffect(() => {
    let initial = empty();
    try { const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); if (isState(saved)) initial = saved; } catch { /* start fresh */ }
    apply(initial);
    if (!sessionId) return;
    const ch = supabase.channel(`qa:${sessionId}:${slotId ?? "preview"}`, { config: { broadcast: { self: false, ack: true } } });
    channel.current = ch;
    const send = () => ch.send({ type: "broadcast", event: "qa_state", payload: { key, ...current.current } });
    ch.on("broadcast", { event: "qa_state" }, ({ payload }) => {
      if (payload.key !== key || !isState(payload)) return;
      const prev = current.current;
      const next = merge(prev, { index: payload.index, a1: payload.a1, a2: payload.a2 });
      if (screen === "host" && Object.keys(next.a1).length + Object.keys(next.a2).length > Object.keys(prev.a1).length + Object.keys(prev.a2).length) sounds.questionReveal();
      apply(next);
    });
    ch.on("broadcast", { event: "qa_sync" }, ({ payload }) => { if (payload.key === key) void send(); });
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") { void send(); void ch.send({ type: "broadcast", event: "qa_sync", payload: { key } }); }
    });
    return () => { channel.current = null; void supabase.removeChannel(ch); };
  }, [sessionId, key, storageKey, slotId, screen]);

  useEffect(() => { if (sessionId) sessionStorage.setItem(storageKey, JSON.stringify(state)); }, [state, storageKey, sessionId]);
  useEffect(() => { setTyped(""); setMessage(""); }, [state.index]);

  const publish = (next: State) => {
    apply(next);
    void channel.current?.send({ type: "broadcast", event: "qa_state", payload: { key, ...next } });
  };

  if (!questions.length) return <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 text-center">Add some questions to this Questions &amp; Answers activity.</div>;

  const finished = state.index >= questions.length;
  const q = questions[Math.min(state.index, questions.length - 1)]!;
  const revealed = bothAnswered(q, state.a1, state.a2);
  // Points count only once both teams have answered a question, so a score
  // never jumps while the other team is still thinking.
  const revealedScore = (a: QAAnswers) =>
    questions.filter((x) => bothAnswered(x, state.a1, state.a2) && isCorrect(x, a[x.id])).length;
  const title = content.title || "Blue v Red";

  if (screen !== "host") {
    const mineKey = screen === "screen1" ? "a1" : "a2";
    const mine = state[mineKey][q.id];
    const submit = (answer: string) => {
      if (mine !== undefined || finished) return;
      const text = answer.trim();
      if (!text) { setMessage("Type an answer first."); return; }
      if (q.kind === "typed" && !checkProfanity(text).ok) { setMessage(PROFANITY_MESSAGE); return; }
      sounds.questionReveal();
      publish({ ...current.current, [mineKey]: { ...current.current[mineKey], [q.id]: text } });
    };
    const myTeam = screen === "screen1" ? TEAM_TONES.blue : TEAM_TONES.red;
    const myScore = revealedScore(screen === "screen1" ? state.a1 : state.a2);
    const options = (q.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
    return (
      <section className="min-h-screen bg-stage text-foreground flex flex-col">
        <header className="flex items-center justify-between gap-2 px-5 py-3 font-extrabold" style={{ background: myTeam.bg, fontSize: "clamp(1rem, 2.6vmin, 1.5rem)" }}>
          <span>{myTeam.name}</span>
          <span className="tabular-nums">{myScore} point{myScore === 1 ? "" : "s"}</span>
        </header>
        <div className="flex-1 flex flex-col gap-[clamp(14px,3vmin,28px)] p-[clamp(16px,4vmin,40px)] justify-center">
          {finished ? <p className="font-extrabold text-center" style={{ fontSize: "clamp(1.5rem, 5vmin, 3rem)" }}>All done! The big screen has the result.</p> : <>
            <p className="font-bold uppercase" style={{ color: BRAND.orangeHi, letterSpacing: "0.09em", fontSize: "clamp(0.8rem, 2vmin, 1.1rem)" }}>Question {state.index + 1} of {questions.length}</p>
            <p className="font-extrabold whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.5rem, 4.6vmin, 3rem)" }}>{q.prompt}</p>
            {mine !== undefined ? (
              <div className="rounded-3xl p-[clamp(16px,3vmin,28px)] text-center space-y-2" role="status" style={{ background: BRAND.navy2 }}>
                <p style={{ fontSize: "clamp(1.1rem, 3vmin, 1.6rem)" }}>Your answer: <strong>{answerLabel(q, mine)}</strong></p>
                {revealed
                  ? <p className="font-extrabold" style={{ color: isCorrect(q, mine) ? BRAND.right : BRAND.orangeHi, fontSize: "clamp(1.5rem, 4.4vmin, 2.6rem)" }}>{isCorrect(q, mine) ? "✓ Correct!" : "✕ Not this time"}</p>
                  : <p className="text-muted-foreground">Sent ✓ Waiting for the other team…</p>}
              </div>
            ) : q.kind === "multiple_choice" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[clamp(10px,2vmin,18px)]">
                {options.map(({ o, i }) => (
                  <AnswerButton key={i} index={i} onClick={() => submit(String(i))}>{o}</AnswerButton>
                ))}
              </div>
            ) : (
              <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(typed); }}>
                <Input aria-label="Your answer" value={typed} maxLength={120} onChange={(e) => { setTyped(e.target.value); setMessage(""); }} className="h-16 text-2xl" placeholder="Type your answer" />
                <BrandButton onClick={() => submit(typed)}>Send answer</BrandButton>
              </form>
            )}
            <p role="alert" className="text-center" style={{ color: BRAND.orangeHi }}>{message}</p>
          </>}
        </div>
      </section>
    );
  }

  const b1 = revealedScore(state.a1), b2 = revealedScore(state.a2);
  const shown = questions.slice(0, Math.min(state.index + 1, questions.length));
  const team = (side: "blue" | "red") => {
    const tone = TEAM_TONES[side];
    const a = side === "blue" ? state.a1 : state.a2;
    const score = side === "blue" ? b1 : b2;
    const given = a[q.id];
    const status = finished ? null
      : given === undefined ? "Thinking…"
      : !revealed ? "Answered ✓"
      : `${isCorrect(q, given) ? "✓" : "✕"} ${answerLabel(q, given)}`;
    return (
      <div className="rounded-[2vw] p-[2vw] flex flex-col justify-between gap-[1.4vh] min-h-0" style={{ background: tone.bg }}>
        <div className="font-bold" style={{ fontSize: "clamp(1rem, 2vw, 2rem)" }}>{tone.name}</div>
        <div className="font-extrabold tabular-nums leading-none" style={{ fontSize: "clamp(3.5rem, 9vw, 9rem)" }}>{score}</div>
        {status && <div className="font-semibold leading-snug" style={{ fontSize: "clamp(1rem, 1.9vw, 1.8rem)", opacity: given === undefined ? 0.7 : 1 }}>{status}</div>}
        {/* One dot per question so far: light for right, dark for missed. */}
        <div className="flex gap-[0.6vw] flex-wrap" aria-label="Questions so far">
          {shown.filter((x) => bothAnswered(x, state.a1, state.a2)).map((x) => (
            <span key={x.id} title={isCorrect(x, a[x.id]) ? "Right" : "Missed"} className="block rounded-full"
              style={{ width: "clamp(10px, 1.3vw, 20px)", height: "clamp(10px, 1.3vw, 20px)", background: isCorrect(x, a[x.id]) ? BRAND.ink : "rgba(2,24,65,0.45)" }} />
          ))}
        </div>
      </div>
    );
  };
  const lead = b1 === b2 ? null : b1 > b2 ? TEAM_TONES.blue : TEAM_TONES.red;
  return (
    <section className="h-screen w-full bg-stage text-foreground flex flex-col px-[6vw] pt-[12vh] pb-[6vh] gap-[3vh] overflow-hidden">
      <ActivityTag kind="quiz">{finished ? `${title} · Final score` : `${title} · Question ${state.index + 1} of ${questions.length}`}</ActivityTag>
      {finished ? (
        <div className="font-extrabold text-center leading-tight" style={{ fontSize: "clamp(2rem, 5vw, 5rem)" }}>
          {lead ? `${lead.name} wins!` : "It's a draw!"}
        </div>
      ) : (
        <div className="space-y-[1.4vh]">
          <p className="font-extrabold whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.6rem, 3.6vw, 3.6rem)", textWrap: "balance" }}>{q.prompt}</p>
          {q.kind === "multiple_choice" && (
            <div className="flex flex-wrap gap-[1vw]" style={{ fontSize: "clamp(0.9rem, 1.6vw, 1.5rem)" }}>
              {(q.options ?? []).map((o, i) => o.trim() && (
                <span key={i} className="flex items-center gap-[0.6vw] rounded-full pr-[1.2vw] font-semibold" style={{ background: BRAND.navy2,
                  boxShadow: revealed && q.correct_index === i ? `0 0 0 3px ${BRAND.right}` : "none" }}>
                  <BlobMark bg={optionTone(i).bg} fg={optionTone(i).fg}>{letter(i)}</BlobMark>{o}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-[2vw] flex-1 min-h-0">{team("blue")}{team("red")}</div>
      {!finished && (
        <div className="flex items-center justify-between gap-4">
          <p role="status" className="text-muted-foreground font-semibold" style={{ fontSize: "clamp(0.9rem, 1.6vw, 1.4rem)" }}>
            {revealed ? "Both teams have answered." : "Next opens when both teams have answered."}
          </p>
          <BrandButton disabled={!revealed} onClick={() => publish({ ...current.current, index: current.current.index + 1 })}>
            {state.index + 1 >= questions.length ? "Show the final score" : "Next question →"}
          </BrandButton>
        </div>
      )}
    </section>
  );
}
