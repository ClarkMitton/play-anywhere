// Starting sessions and reading them back for reports.
//
// `kind` marks practice runs ('preview' from the tutor preview page, 'test'
// from admin Test Mode) so reports and run counts count real classes only.
// Until the package 1 SQL (docs/sql/phase2/01-session-rev-and-kind.sql) has
// been run the column does not exist, so each call here notices that and
// carries on without it rather than failing.

import { supabase } from "@/integrations/supabase/client";
import { fetchAll } from "./paging";

export type SessionKind = "live" | "preview" | "test";

const missingKind = (error: unknown) =>
  !!error && /kind/i.test(String((error as { message?: unknown }).message ?? ""));

/** Inserts a session row tagged with its kind and returns the chosen columns. */
export async function insertSession<T>(
  fields: Record<string, unknown>,
  kind: SessionKind,
  columns: string,
): Promise<{ data: T | null; error: unknown }> {
  const insert = (row: Record<string, unknown>) =>
    supabase.from("sessions").insert(row as never).select(columns).single() as unknown as PromiseLike<{
      data: T | null;
      error: unknown;
    }>;
  const first = await insert({ ...fields, kind });
  return missingKind(first.error) ? insert(fields) : first;
}

/** Every real (live) session, newest first, past the 1,000-row limit. */
export async function fetchLiveSessions<T>(columns: string): Promise<{ data: T[]; error: unknown }> {
  const query = (liveOnly: boolean) => (from: number, to: number) => {
    let q = supabase.from("sessions").select(columns);
    if (liveOnly) q = q.eq("kind" as never, "live" as never);
    return q.order("created_at", { ascending: false }).order("id").range(from, to) as unknown as PromiseLike<{
      data: T[] | null;
      error: unknown;
    }>;
  };
  const live = await fetchAll<T>(query(true));
  return missingKind(live.error) ? fetchAll<T>(query(false)) : live;
}

/** Every answer, newest first, past the 1,000-row limit. */
export function fetchAllResponses<T>(columns = "*"): Promise<{ data: T[]; error: unknown }> {
  return fetchAll<T>(
    (from, to) =>
      supabase
        .from("responses")
        .select(columns)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to) as unknown as PromiseLike<{ data: T[] | null; error: unknown }>,
  );
}
