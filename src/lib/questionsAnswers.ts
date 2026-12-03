export type QAQuestion = {
  id: string;
  kind: "multiple_choice" | "typed";
  prompt: string;
  options?: string[];
  correct_index?: number;
  answer?: string;
  alternatives?: string[];
};

export type QAContent = { type: "questions_answers"; title?: string; questions: QAQuestion[] };

/** Lower-case, trim, collapse spaces and drop punctuation. */
export function normaliseAnswer(text: string): string {
  return (text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 3 && /(ses|xes|zes|ches|shes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 2 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

const singularise = (text: string) => text.split(" ").map(singular).join(" ");

/** Edit distance where swapping two neighbouring letters counts as one mistake. */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
    d[i]![j] = v;
  }
  return d[a.length]![b.length]!;
}

/** Short answers must be exact (numbers always); longer ones allow 1–2 slips. */
function allowedMistakes(target: string): number {
  if (/\d/.test(target) || target.length <= 3) return 0;
  return target.length <= 7 ? 1 : 2;
}

export function typedAnswerMatches(given: string, accepted: string[]): boolean {
  const g = singularise(normaliseAnswer(given));
  if (!g) return false;
  return accepted.map((a) => singularise(normaliseAnswer(a))).filter(Boolean)
    .some((a) => a === g || editDistance(a, g) <= allowedMistakes(a));
}

export function isCorrect(q: QAQuestion, given: string | undefined): boolean {
  if (given === undefined || given === "") return false;
  if (q.kind === "multiple_choice") return String(q.correct_index ?? -1) === given;
  return typedAnswerMatches(given, [q.answer ?? "", ...(q.alternatives ?? [])]);
}

/** Text to show for an answer: the option for multiple choice, the typed words otherwise. */
export function answerLabel(q: QAQuestion, given: string | undefined): string {
  if (given === undefined) return "";
  if (q.kind === "multiple_choice") return q.options?.[Number(given)] ?? "";
  return given;
}

export function questionReady(q: QAQuestion): boolean {
  if (!q.prompt.trim()) return false;
  if (q.kind === "typed") return !!normaliseAnswer(q.answer ?? "");
  const opts = (q.options ?? []).filter((o) => o.trim());
  return opts.length >= 2 && (q.options ?? []).length <= 6 && !!q.options?.[q.correct_index ?? -1]?.trim();
}

export type QAAnswers = Record<string, string>;

/** One point per correct answer. */
export function tally(content: QAContent, answers: QAAnswers) {
  let correct = 0, incorrect = 0;
  for (const q of content.questions) {
    if (answers[q.id] === undefined) continue;
    if (isCorrect(q, answers[q.id])) correct++; else incorrect++;
  }
  return { correct, incorrect, score: correct };
}

export function winner(content: QAContent, a1: QAAnswers, a2: QAAnswers): "Screen 1" | "Screen 2" | "Draw" {
  const s1 = tally(content, a1).score, s2 = tally(content, a2).score;
  return s1 === s2 ? "Draw" : s1 > s2 ? "Screen 1" : "Screen 2";
}

/** The host reveals a question only once both screens have answered it. */
export function bothAnswered(q: QAQuestion | undefined, a1: QAAnswers, a2: QAAnswers): boolean {
  return !!q && a1[q.id] !== undefined && a2[q.id] !== undefined;
}
