import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sounds } from "@/lib/audio";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";
import { answerLabel, bothAnswered, isCorrect, tally, winner, type QAAnswers, type QAContent } from "@/lib/questionsAnswers";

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
  const s1 = tally(content, state.a1), s2 = tally(content, state.a2);
  const title = content.title || "Questions & Answers";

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
    const myTally = screen === "screen1" ? s1 : s2;
    return (
      <section className="min-h-screen bg-background text-foreground p-5 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-bold text-cyan">{title}</h2>
          <p className="font-bold tabular-nums">Score: {myTally.score}</p>
        </header>
        {finished ? <p className="text-2xl text-center my-auto">All done! Look at the host screen for the results.</p> : <>
          <p className="text-sm uppercase tracking-widest text-muted-foreground">Question {state.index + 1} of {questions.length}</p>
          <p className="text-3xl font-bold whitespace-pre-line">{q.prompt}</p>
          {mine !== undefined ? (
            <div className="rounded-lg border border-border p-4 text-center space-y-2" role="status">
              <p className="text-lg">Your answer: <strong>{answerLabel(q, mine)}</strong></p>
              {revealed
                ? <p className={`text-2xl font-bold ${isCorrect(q, mine) ? "text-success" : "text-destructive"}`}>{isCorrect(q, mine) ? "✅ Correct!" : "❌ Not this time"}</p>
                : <p className="text-muted-foreground">Sent ✓ Waiting for the other team…</p>}
            </div>
          ) : q.kind === "multiple_choice" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(q.options ?? []).map((o, i) => o.trim() && (
                <Button key={i} variant="outline" className="h-auto min-h-16 text-xl whitespace-normal py-3" onClick={() => submit(String(i))}>{o}</Button>
              ))}
            </div>
          ) : (
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit(typed); }}>
              <Input aria-label="Your answer" value={typed} maxLength={120} onChange={(e) => { setTyped(e.target.value); setMessage(""); }} className="h-14 text-xl" placeholder="Type your answer" />
              <Button type="submit" className="h-12 text-lg">Send answer</Button>
            </form>
          )}
          <p role="alert" className="text-center text-destructive">{message}</p>
        </>}
      </section>
    );
  }

  const shown = questions.slice(0, Math.min(state.index + 1, questions.length));
  const cell = (id: string, a: QAAnswers, isRevealed: boolean) => {
    const qq = questions.find((x) => x.id === id)!;
    if (a[id] === undefined) return <><td className="p-2 text-muted-foreground">…</td><td className="p-2" /></>;
    if (!isRevealed) return <><td className="p-2">Answered ✓</td><td className="p-2" /></>;
    return <><td className="p-2 font-semibold">{answerLabel(qq, a[id])}</td><td className="p-2 text-xl" aria-label={isCorrect(qq, a[id]) ? "Correct" : "Incorrect"}>{isCorrect(qq, a[id]) ? "✅" : "❌"}</td></>;
  };
  const w = winner(content, state.a1, state.a2);
  return (
    <section className="min-h-screen bg-background text-foreground p-6 flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold text-cyan">{title}</h2>
        <p className="text-xl font-bold tabular-nums">Screen 1: {s1.score} · Screen 2: {s2.score}</p>
      </header>
      {!finished && <div className="space-y-1">
        <p className="text-sm uppercase tracking-widest text-muted-foreground">Question {state.index + 1} of {questions.length}</p>
        <p className="text-4xl font-bold whitespace-pre-line">{q.prompt}</p>
        {q.kind === "multiple_choice" && <p className="text-lg text-muted-foreground">{(q.options ?? []).filter((o) => o.trim()).join(" · ")}</p>}
      </div>}
      <table className="w-full text-left text-lg border-collapse">
        <thead><tr className="border-b border-border text-muted-foreground"><th className="p-2">Question</th><th className="p-2">Screen 1</th><th className="p-2">Result</th><th className="p-2">Screen 2</th><th className="p-2">Result</th></tr></thead>
        <tbody>{shown.map((x, i) => {
          const r = bothAnswered(x, state.a1, state.a2);
          return <tr key={x.id} className="border-b border-border/50"><td className="p-2">{i + 1}</td>{cell(x.id, state.a1, r)}{cell(x.id, state.a2, r)}</tr>;
        })}</tbody>
      </table>
      {finished ? (
        <div className="rounded-xl border border-border p-5 grid sm:grid-cols-3 gap-4 text-center text-lg">
          <div><p className="font-bold text-xl">Screen 1</p><p>{s1.score} points</p><p>{s1.correct} correct · {s1.incorrect} incorrect</p></div>
          <div className="self-center"><p className="text-3xl font-bold text-cyan">{w === "Draw" ? "It's a draw!" : `${w} wins! 🏆`}</p></div>
          <div><p className="font-bold text-xl">Screen 2</p><p>{s2.score} points</p><p>{s2.correct} correct · {s2.incorrect} incorrect</p></div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <Button className="h-12 px-8 text-lg" disabled={!revealed} onClick={() => publish({ ...current.current, index: current.current.index + 1 })}>
            {state.index + 1 >= questions.length ? "Show final results" : "Next Question →"}
          </Button>
          {!revealed && <p role="status" className="text-muted-foreground">Waiting for both screens to answer…</p>}
        </div>
      )}
    </section>
  );
}
