// On the tutor's phone remote, during a whiteboard slide in a tablet class:
// every drawing learners have sent, unblurred, so the tutor can check it
// privately before it appears on the big screen. Show and Hide here act on
// the Host's drawing grid through the board-control:<session> channel.

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/account";

type Drawing = { id: string; url: string; participant_id: string; created_at: string };

export function DrawingsRemote({ sessionId, names }: { sessionId: string; names: Record<string, string> }) {
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const ch = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const c = supabase.channel(`board-control:${sessionId}`);
    c.subscribe();
    ch.current = c;
    const load = async () => {
      const { data } = await db()
        .from("responses")
        .select("id, response_data, participant_id, created_at")
        .eq("session_id", sessionId)
        .eq("response_type", "whiteboard")
        .eq("hidden", false)
        .not("participant_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(60);
      setDrawings(
        ((data ?? []) as { id: string; response_data: { url?: string }; participant_id: string; created_at: string }[])
          .filter((r) => r.response_data?.url)
          .map((r) => ({ id: r.id, url: r.response_data.url!, participant_id: r.participant_id, created_at: r.created_at })),
      );
    };
    void load();
    const id = window.setInterval(load, 5000);
    return () => {
      window.clearInterval(id);
      void supabase.removeChannel(c);
      ch.current = null;
    };
  }, [sessionId]);

  const show = (ids: string[]) => {
    void ch.current?.send({ type: "broadcast", event: "board_show", payload: { ids } });
    setShown((s) => new Set([...s, ...ids]));
  };
  const hide = async (d: Drawing) => {
    const { error } = await db().rpc("hide_response", { p_id: d.id, p_hidden: true });
    if (error) return;
    void ch.current?.send({ type: "broadcast", event: "board_hide", payload: { id: d.id } });
    setDrawings((p) => p.filter((x) => x.id !== d.id));
  };

  if (drawings.length === 0) return <p className="text-sm text-muted-foreground">No drawings sent yet.</p>;
  const waiting = drawings.filter((d) => !shown.has(d.id));
  return (
    <div className="space-y-2">
      {waiting.length > 0 && (
        <button className="w-full h-10 rounded-xl border-2 border-[color:var(--cyan)] text-sm font-bold" onClick={() => show(waiting.map((d) => d.id))}>
          Show all {waiting.length} on the big screen
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        {drawings.map((d) => (
          <div key={d.id} className="rounded-xl overflow-hidden border border-border bg-white">
            <img src={d.url} alt="" className="w-full aspect-[4/3] object-contain" />
            <div className="bg-card px-2 py-1 text-xs flex items-center justify-between gap-1">
              <span className="truncate">{names[d.participant_id] ?? "A learner"}</span>
              <span className="flex gap-2 shrink-0">
                {!shown.has(d.id) && (
                  <button className="underline" onClick={() => show([d.id])}>
                    Show
                  </button>
                )}
                <button className="underline text-destructive" onClick={() => void hide(d)}>
                  Hide
                </button>
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
