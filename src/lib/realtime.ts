// Supabase Realtime helper for the Digital Learning Portal platform.
// All three screens (Host, Touch Screen 1, Touch Screen 2) subscribe to the
// same channel keyed by session id, plus listen to row changes on `sessions`
// and `slots` so any screen can drive the others.

import { supabase } from "@/integrations/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export type BroadcastEvent =
  | { type: "wheel_spin"; payload: { items: string[]; result: string } }
  | { type: "session_dismiss"; payload: { ts: number } }
  | { type: "force_sync"; payload: { from: string } }
  | { type: "ping"; payload: { from: string; ts: number } };

export function sessionChannel(sessionId: string): RealtimeChannel {
  return supabase.channel(`session:${sessionId}`, {
    config: { broadcast: { self: false } },
  });
}

export function broadcast(channel: RealtimeChannel, event: BroadcastEvent) {
  return channel.send({ type: "broadcast", event: event.type, payload: event.payload });
}

/**
 * Wraps a "send the current state" reply so many requests close together get
 * one reply now and at most one more at the end of the window. With 40 tablets
 * each asking for the state as they join a slide, the Host would otherwise send
 * 40 replies to 41 listeners within a second.
 */
export function coalesce(fn: () => void, ms = 500): () => void {
  let last = 0;
  let pending: ReturnType<typeof setTimeout> | null = null;
  return () => {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn();
    } else if (!pending) {
      pending = setTimeout(() => {
        pending = null;
        last = Date.now();
        fn();
      }, ms - (now - last));
    }
  };
}
