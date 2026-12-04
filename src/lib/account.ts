// The signed-in staff member, their roles, and small helpers for the phase 2
// tables (profiles, user_roles, rooms, lesson_assignments).
//
// Those tables are not in the generated types until Lovable regenerates
// src/integrations/supabase/types.ts, so they are reached through `db()`,
// an untyped view of the same client.
//
// Roles: 'admin' builds lessons, sends them, manages people and rooms.
// 'staff' runs the lessons sent to them. An account with neither can do
// nothing (that is how self sign-ups are kept out).

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = () => supabase as unknown as SupabaseClient<any>;

export type Role = "admin" | "staff";

export type Account = {
  id: string;
  email: string;
  display_name: string | null;
  active: boolean;
  must_change_password: boolean;
  roles: Role[];
};

export type AccountState =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "error"; message: string }
  | { status: "ready"; account: Account; isAdmin: boolean; isStaff: boolean }
  /** Opened a lesson file without an account (anonymous sign-in, /load). Not staff. */
  | { status: "file_runner"; id: string };

async function loadAccount(): Promise<AccountState> {
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return { status: "signed_out" };
  if ((sess.session.user as { is_anonymous?: boolean }).is_anonymous) return { status: "file_runner", id: sess.session.user.id };
  const { data, error } = await db().rpc("my_account");
  if (error) return { status: "error", message: error.message };
  if (!data) return { status: "signed_out" };
  const account = data as Account;
  const isAdmin = account.roles.includes("admin");
  return { status: "ready", account, isAdmin, isStaff: isAdmin || account.roles.includes("staff") };
}

/** The signed-in person, kept current as they sign in and out. Loading on the server and first render. */
export function useAccount(): AccountState & { reload: () => void } {
  const [state, setState] = useState<AccountState>({ status: "loading" });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = () => loadAccount().then((s) => !cancelled && setState(s));
    run();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") run();
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}

/** The name a tutor typed on the Load your session page (kept on this PC). */
export const RUNNER_NAME_KEY = "dlp:name";
export function readRunnerName(): string {
  try {
    return localStorage.getItem(RUNNER_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Staff accounts are college accounts only. */
export const STAFF_DOMAIN = "bradfordcollege.ac.uk";
export const isStaffEmail = (email: string) => email.trim().toLowerCase().endsWith(`@${STAFF_DOMAIN}`);

/** The room this PC was last set to on the staff page (kept per PC, not per person). */
export const STAFF_ROOM_KEY = "staff:room";
export function readStaffRoom(): string | null {
  try {
    return localStorage.getItem(STAFF_ROOM_KEY) || null;
  } catch {
    return null;
  }
}

/** Only same-site paths, so a crafted link cannot send someone elsewhere after sign-in. */
export function safeNext(next: string | undefined, fallback = "/staff"): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export async function signOut() {
  await supabase.auth.signOut();
  window.location.assign("/");
}

/** The name to show for someone: their name, else the part of their email before the @. */
export function personName(p: { display_name?: string | null; email?: string | null }): string {
  return p.display_name?.trim() || (p.email ?? "").split("@")[0] || "Unknown";
}

/** Calls the admin-users edge function. Returns its JSON or throws with its message. */
export async function adminUsers<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-users", { body });
  if (error) {
    // The function answers errors as JSON { error }; surface that wording.
    const ctx = (error as { context?: Response }).context;
    let message = error.message;
    try {
      const j = ctx ? await ctx.json() : null;
      if (j?.error) message = j.error;
    } catch {
      /* keep the generic message */
    }
    throw new Error(message);
  }
  if (data && data.ok === false) throw new Error(data.error ?? "Something went wrong.");
  return data as T;
}

/**
 * Starts a session through create_session, which checks the person may run
 * the lesson and records who ran it and where. Returns the new session's id
 * and screen codes.
 */
export async function startSession(
  lessonId: string,
  kind: "live" | "preview" | "test" = "live",
  roomId?: string | null,
  mode: "room" | "tablet" = "room",
): Promise<{ id: string; screen1_code: string; screen2_code: string; class_code?: string | null }> {
  const { data, error } = await db().rpc("create_session", {
    p_lesson_id: lessonId,
    p_kind: kind,
    p_room_id: roomId ?? null,
    // Only sent for tablets, so room lessons still start before package 5's SQL.
    ...(mode === "tablet" ? { p_mode: mode } : {}),
  });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as { id: string; screen1_code: string; screen2_code: string; class_code?: string | null } | null;
  if (!row?.id) throw new Error("The session could not be started.");
  return row;
}
