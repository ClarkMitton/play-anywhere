// Writing a few steps of a session at a time (lesson-agent mode "create" with
// `only`, 9 Dec 2026). One reply for every slide took over a minute and a
// stuck provider restarted all of it; the page now asks for small batches of
// steps in clock order, each its own call. Plain TypeScript, read by the
// lesson-agent function (Deno), the Create page and the tests.

/** The step ids asked for, kept only if the session has them, in clock order, once each. */
export function onlyIds(raw: unknown, steps: { id: string }[]): string[] {
  if (!Array.isArray(raw)) return [];
  const asked = new Set(raw.map((x) => String(x)));
  return steps.map((s) => s.id).filter((id) => asked.has(id));
}

/** True when these ids include the session's first step: that batch also writes the tutor notes and counts as the build. */
export function includesFirst(ids: string[], steps: { id: string }[]): boolean {
  return ids.length > 0 && steps.length > 0 && ids.includes(steps[0].id);
}

/** What the writer is told when it writes only some of the steps. */
export function onlyInstruction(ids: string[], withNotes: boolean): string {
  return `WRITE ONLY THESE STEPS NOW, in this order: ${ids.join(", ")}.
The other steps of THE PLAN are written by other calls at the same time: do not write them. Every rule above and
THE PLAN still hold for your steps, and they must fit the steps around them (the same case, people and ideas).
This replaces the JSON shape above. Return ONLY, in this order: {"slots": [one slot per step above, in that order, each with "step" set to its id], "printables": [only the printed pieces for these steps]${withNotes ? ', "teaching_notes": {"rationale": "...", "verify_before_teaching": [], "safety_note": null}' : ""}}. Leave out "lesson" and "aims"${withNotes ? "" : " and \"teaching_notes\""}.`;
}

// deno-lint-ignore no-explicit-any
const hasType = (c: any) => !!c && typeof c === "object" && !!c.type;

/**
 * What is wrong with a partial reply: only that every step asked for is there
 * and has all three screens. Whole-session checks (a lesson title, every step)
 * must not fail a batch for what other calls write.
 */
export function partialIssues(data: unknown, ids: string[]): string[] {
  // deno-lint-ignore no-explicit-any
  const d = data as any;
  if (!d || typeof d !== "object") return ["the reply was not a JSON object"];
  const slots = Array.isArray(d.slots) ? d.slots : [];
  const issues: string[] = [];
  for (const id of ids) {
    // deno-lint-ignore no-explicit-any
    const s = slots.find((x: any) => x?.step === id);
    if (!s) {
      issues.push(`step ${id} is missing`);
      continue;
    }
    for (const screen of ["host", "screen1", "screen2"]) if (!hasType(s[screen])) issues.push(`${id}.${screen} has no type`);
  }
  return issues;
}

/** The partial reply cut down to what was asked: those steps in the order given, their printed pieces, and (first batch) the tutor notes. */
// deno-lint-ignore no-explicit-any
export function keepOnly(data: any, ids: string[], withNotes: boolean): Record<string, unknown> {
  const slots = Array.isArray(data?.slots) ? data.slots : [];
  const printables = Array.isArray(data?.printables) ? data.printables : [];
  return {
    ...(withNotes && data?.teaching_notes && typeof data.teaching_notes === "object" ? { teaching_notes: data.teaching_notes } : {}),
    // deno-lint-ignore no-explicit-any
    printables: printables.filter((p: any) => p && ids.includes(String(p.step))),
    // deno-lint-ignore no-explicit-any
    slots: ids.map((id) => slots.find((s: any) => s?.step === id)).filter(Boolean),
  };
}
