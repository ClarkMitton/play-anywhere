// Tablet mode: one learner per tablet joins a class with a 6-digit code
// (/join) and follows the lesson (/play). The database side is in
// docs/sql/phase2/05-tablet-mode.sql.
//
// A tablet is never signed in. On joining it gets a private `secret`, kept in
// this browser, and everything it does goes through functions that take that
// secret (play_state, submit_response, rename_participant).

import { createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/account";

export type Team = "blue" | "red";

export type Me = {
  participant_id: string;
  name: string;
  icon: string;
  team: Team;
  pair_no: number;
  pair_role: "a" | "b";
  removed?: boolean;
};

export type JoinToken = Me & { secret: string; session_id: string; names_mode: "choose" | "auto" };

/** What a tablet knows about itself, for the activities it shows. */
export type TabletInfo = {
  secret: string;
  me: Me;
  inputPaused: boolean;
  /** False when an admin switched tablet realtime off: live activities (the buzzer) cannot run. */
  realtime?: boolean;
};

export const TabletContext = createContext<TabletInfo | null>(null);
/** Inside a tablet's lesson: who this learner is. Null on room screens and the Host. */
export const useTablet = () => useContext(TabletContext);

/**
 * On the Host page: whether this class is on tablets (so activities label Blue
 * and Red), plus the slide's `live` value. In a tablet class the Host steps an
 * activity on (reveal, next question) by writing `live` into both learner
 * sides of the session's slide; tablets get it with the slide, through the
 * broadcast or the poll, so it works with realtime off. Tablets never write it.
 */
export type HostClass = {
  mode: "room" | "tablet";
  live?: Record<string, unknown> | null;
  setLive?: (live: Record<string, unknown>) => Promise<void>;
};
export const HostClassContext = createContext<HostClass>({ mode: "room" });
export const useHostClass = () => useContext(HostClassContext);

/** Team colours on tablets and on the Host in a tablet class. */
export const TEAM = {
  blue: { name: "Blue team", colour: "#3b82f6" },
  red: { name: "Red team", colour: "#ef4444" },
} as const;

/**
 * Pairs: learners sit with whoever is next to them and each presses "I'm 1"
 * or "I'm 2" on the first Pairs slide. Partner 1 sees the Screen 1 box and
 * Partner 2 the Screen 2 box. Kept on this tablet for the class; they can change it.
 */
export type PairRole = "1" | "2";
const pairKey = (sessionId: string) => `tablet:pair:${sessionId}`;
export function readPairRole(sessionId: string): PairRole | null {
  const v = store()?.getItem(pairKey(sessionId));
  return v === "1" || v === "2" ? v : null;
}
export function savePairRole(sessionId: string, role: PairRole | null) {
  if (role) store()?.setItem(pairKey(sessionId), role);
  else store()?.removeItem(pairKey(sessionId));
}

// ── This tablet ────────────────────────────────────────────────────────────

const DEVICE_KEY = "tablet:device";
const TOKEN_KEY = "tablet:token";

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** One id per tablet, kept for good, so a refresh or restart rejoins as the same learner. */
export function deviceId(): string {
  const s = store();
  let id = s?.getItem(DEVICE_KEY) ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    s?.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function readToken(): JoinToken | null {
  try {
    const raw = store()?.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as JoinToken) : null;
  } catch {
    return null;
  }
}
export function saveToken(t: JoinToken | null) {
  if (t) store()?.setItem(TOKEN_KEY, JSON.stringify(t));
  else store()?.removeItem(TOKEN_KEY);
}

/** The label IT set for this tablet (the Android app passes ?label=), e.g. "Tablet 12". */
export function deviceLabel(): string | null {
  const q = new URLSearchParams(window.location.search).get("label");
  if (q) store()?.setItem("tablet:label", q.slice(0, 30));
  return store()?.getItem("tablet:label") ?? null;
}

/**
 * Tablet pages need a browser engine from 2023 or later (Chrome 111): the
 * styles use colour mixing that older engines cannot draw. Samsung tablets
 * update it through the Play Store ("Android System WebView").
 */
export function engineTooOld(): boolean {
  try {
    return !CSS.supports("color", "color-mix(in oklab, red, blue)");
  } catch {
    return true;
  }
}

// ── Names and pictures ─────────────────────────────────────────────────────

/** Picture for each animal in pick_name (05-tablet-mode.sql). */
const ANIMAL_EMOJI: Record<string, string> = {
  Otter: "🦦", Fox: "🦊", Panda: "🐼", Tiger: "🐯", Owl: "🦉", Koala: "🐨", Penguin: "🐧", Lion: "🦁",
  Dolphin: "🐬", Rabbit: "🐰", Turtle: "🐢", Zebra: "🦓", Giraffe: "🦒", Hedgehog: "🦔", Badger: "🦡",
  Squirrel: "🐿️", Llama: "🦙", Whale: "🐳", Parrot: "🦜", Frog: "🐸", Bee: "🐝", Butterfly: "🦋",
  Octopus: "🐙", Elephant: "🐘", Monkey: "🐵", Camel: "🐫", Kangaroo: "🦘", Seal: "🦭", Bear: "🐻",
  Wolf: "🐺", Deer: "🦌", Duck: "🦆", Swan: "🦢", Crab: "🦀", Shark: "🦈", Snail: "🐌", Hamster: "🐹",
  Horse: "🐴", Cat: "🐱", Dog: "🐶", Chick: "🐥", Unicorn: "🦄", Dragon: "🐲", Lobster: "🦞", Hippo: "🦛",
  Rhino: "🦏", Peacock: "🦚", Flamingo: "🦩",
};
export const iconFor = (animal: string) => ANIMAL_EMOJI[animal] ?? "⭐";

export const TEAM_LABEL: Record<Team, string> = { blue: "Blue team", red: "Red team" };

// ── Sending answers ────────────────────────────────────────────────────────

export type SendResult = "ok" | "unknown" | "removed" | "not_running" | "paused" | "too_long" | "blocked" | "link" | "wait" | "limit" | "failed";

/** What to tell a learner when an answer was not taken. Null for "ok". */
export function sendMessage(r: SendResult): string | null {
  switch (r) {
    case "ok":
      return null;
    case "blocked":
      return "That word isn't allowed. Try something else.";
    case "link":
      return "Links can't be sent. Write it in your own words.";
    case "too_long":
      return "That's too long. Make it shorter.";
    case "wait":
      return "Wait a moment, then send again.";
    case "limit":
      return "You've sent the most for this one. Well done!";
    case "paused":
      return "Your tutor has paused sending for now.";
    case "removed":
      return "Ask your tutor.";
    case "not_running":
      return "The lesson isn't running right now.";
    default:
      return "That didn't send. Try again.";
  }
}

/**
 * Sends one answer. On a tablet it goes through submit_response, which checks
 * words, links, length and pace and records who sent it; on the room's touch
 * screens it is inserted directly, as before.
 */
export async function submitResponse(args: {
  tablet: TabletInfo | null;
  sessionId: string;
  slotId?: string | null;
  screen: "host" | "screen1" | "screen2";
  type: string;
  data: Record<string, unknown>;
}): Promise<SendResult> {
  const { tablet, sessionId, slotId, screen, type, data } = args;
  if (tablet) {
    // The development demo page (/tablet-demo): nothing is sent. Real secrets are UUIDs.
    if (tablet.secret === "demo") return "ok";
    const { data: r, error } = await db().rpc("submit_response", {
      p_secret: tablet.secret,
      p_type: type,
      p_data: data,
      p_slot_id: slotId ?? null,
      p_role: screen === "screen2" ? "screen2" : "screen1",
    });
    return error ? "failed" : ((r as SendResult) ?? "failed");
  }
  const { error } = await supabase.from("responses").insert({
    session_id: sessionId,
    slot_id: slotId ?? null,
    screen_role: screen,
    response_type: type,
    response_data: data as never,
  });
  return error ? "failed" : "ok";
}

/**
 * For results on the Host: a learner who answers again replaces their earlier
 * answer, so each tablet counts once. Rows without a learner (room touch
 * screens) are all kept, as before. Rows must be oldest first.
 */
export function latestPerLearner<T extends { participant_id?: string | null }>(rows: T[]): T[] {
  const byLearner = new Map<string, number>();
  const out: (T | null)[] = [];
  for (const r of rows) {
    const p = r.participant_id;
    if (!p) {
      out.push(r);
      continue;
    }
    const at = byLearner.get(p);
    if (at !== undefined) out[at] = null;
    byLearner.set(p, out.length);
    out.push(r);
  }
  return out.filter((r): r is T => r !== null);
}
