// Keeps a screen in step with its session row when realtime is slow or blocked.
//
// Realtime pushes the row the moment it changes, but some college networks
// drop the websocket, so every screen also polls. Polling the whole row every
// two seconds from every screen is wasteful (it carries the current slide's
// content for all three screens), so instead each poll asks only for the row's
// `rev`, a number the database bumps whenever the row changes, and the whole
// row is read only when that number has moved.
//
// Before the package 1 SQL has been run there is no `rev` or `play_rev`, so the
// poller notices the error once and falls back to reading the whole row, as
// before. Nothing breaks if the SQL is run late or rolled back.

import { supabase } from "@/integrations/supabase/client";

type Row = Record<string, unknown> & { id: string };

export type SessionPoller = {
  /** Tell the poller about a row that arrived some other way (realtime, a write). */
  seen: (row: object | null | undefined) => void;
  /** Read the whole row now, whatever the rev says. */
  refresh: () => Promise<void>;
  stop: () => void;
};

/** True when `play_rev` exists; false once a call has failed. Shared by every poller on the page. */
let revAvailable = true;

export async function fetchSessionRev(sessionId: string): Promise<{ rev: number; status: string } | null | "unavailable"> {
  if (!revAvailable) return "unavailable";
  const { data, error } = await supabase.rpc("play_rev" as never, { p_session_id: sessionId } as never);
  if (error) {
    revAvailable = false;
    return "unavailable";
  }
  const row = (Array.isArray(data) ? data[0] : data) as { rev?: number; status?: string } | undefined;
  return row && typeof row.rev === "number" ? { rev: row.rev, status: row.status ?? "" } : null;
}

export function pollSession<T extends Row>(
  sessionId: string,
  onRow: (row: T) => void,
  intervalMs: number,
): SessionPoller {
  let stopped = false;
  let lastRev: number | null = null;
  let busy = false;

  const readRow = async () => {
    const { data } = await supabase.from("sessions").select("*").eq("id", sessionId).maybeSingle();
    if (stopped || !data) return;
    const r = (data as { rev?: unknown }).rev;
    if (typeof r === "number") lastRev = r;
    onRow(data as unknown as T);
  };

  const tick = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const rev = await fetchSessionRev(sessionId);
      if (stopped) return;
      if (rev === "unavailable" || lastRev === null || (rev && rev.rev !== lastRev)) await readRow();
    } finally {
      busy = false;
    }
  };

  void readRow();
  const id = window.setInterval(tick, intervalMs);

  return {
    seen: (row) => {
      const r = (row as { rev?: unknown } | null | undefined)?.rev;
      if (typeof r === "number" && (lastRev === null || r > lastRev)) lastRev = r;
    },
    refresh: readRow,
    stop: () => {
      stopped = true;
      window.clearInterval(id);
    },
  };
}
