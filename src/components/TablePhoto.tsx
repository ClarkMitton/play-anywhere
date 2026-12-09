// On a paper step in a tablet class: "Photo of your table's work" (Clark,
// 9 Dec 2026). The tablet's camera takes the picture, it is shrunk to learner
// size, put in the class's own folder (session-uploads, like drawings, and
// deleted with the class's other answers) and sent as a whiteboard answer on
// the step's board (lib/hostAnswers.ts tablePhotoBoard). The big screen shows
// the photos side by side, each held until the tutor shows it.

import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BRAND } from "@/components/BrandKit";
import { boardKey } from "@/components/SlotRenderer";
import { shrinkPicture } from "@/lib/pictures";
import { tablePhotoBoard } from "@/lib/hostAnswers";
import { sendMessage, submitResponse, useTablet } from "@/lib/tablet";

export function TablePhotoButton({ sessionId, stepIndex }: { sessionId: string; stepIndex: number }) {
  const tablet = useTablet();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  const send = async (file: File) => {
    setState("sending");
    try {
      const small = await shrinkPicture(file, "learner");
      const path = `${sessionId}/table-${stepIndex + 1}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("session-uploads").upload(path, small, { contentType: small.type || "image/jpeg" });
      if (error) throw error;
      const url = supabase.storage.from("session-uploads").getPublicUrl(path).data.publicUrl;
      const r = await submitResponse({ tablet, sessionId, screen: "screen1", type: "whiteboard", data: { url, key: boardKey(tablePhotoBoard(stepIndex)) } });
      if (r !== "ok") throw new Error(sendMessage(r) ?? "That didn't send.");
      setState("sent");
    } catch (e) {
      toast.error((e as Error).message || "The photo didn't send. Try again.");
      setState("idle");
    }
  };

  return (
    <div className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: "max(3.4rem, 8vh)" }}>
      <button
        type="button"
        disabled={state === "sending"}
        onClick={() => input.current?.click()}
        className="flex items-center gap-3 rounded-full font-extrabold shadow-lg active:scale-95 disabled:opacity-60"
        style={{ background: state === "sent" ? BRAND.navy2 : BRAND.amber, color: state === "sent" ? BRAND.ink : BRAND.navy, border: `3px solid ${BRAND.cream}`, padding: "14px 24px", fontSize: "1.15rem" }}
      >
        <span aria-hidden="true" style={{ fontSize: "1.5rem" }}>📷</span>
        {state === "sending" ? "Sending the photo…" : state === "sent" ? "Sent ✓ Send another photo" : "Photo of your table's work"}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void send(f);
        }}
      />
    </div>
  );
}
