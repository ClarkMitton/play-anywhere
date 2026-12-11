// Printed resources made by Create, shown as the real A4 pages (src/lib/printKit.ts)
// with Print buttons. Used on the Create page and in the library's details sheet.

import { useEffect, useMemo, useRef, useState } from "react";
import { printDocument } from "@/components/library/print";
import { printKitBody, printKitDocument, PRINT_EXTRA, type MadePrintable } from "@/lib/printKit";

const SCREEN = `
@media screen{
  html,body{background:#021841;margin:0}
  body{display:flex;flex-wrap:wrap;gap:18px;justify-content:center;padding:18px}
  .page{width:210mm;min-height:297mm;background:#fff;padding:12mm;box-sizing:border-box;zoom:var(--z,.5);box-shadow:0 10px 0 rgba(0,0,0,.35);border-radius:4px}
}`;

/**
 * The pages as a document. Clicking a page tells the parent which one (so it can open it
 * big in a pop-up, Clark 11 Dec 2026); `scrollTo` puts that page in view when the pop-up opens.
 */
function previewDoc(list: MadePrintable[], zoom: number, scrollTo?: number): string {
  const script = `<script>
document.querySelectorAll('.page').forEach(function(p,i){p.id='p'+i;p.style.cursor=${scrollTo === undefined ? "'zoom-in'" : "'default'"};
${scrollTo === undefined ? "p.addEventListener('click',function(){parent.postMessage({dlp:'printpage',n:i},'*')});" : ""}});
${scrollTo === undefined ? "" : `var t=document.getElementById('p${scrollTo}');if(t)t.scrollIntoView();`}
</script>`;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${window.location.origin}/print-kit/print-kit.css"><style>${PRINT_EXTRA}${SCREEN}:root{--z:${zoom}}</style></head><body>${printKitBody(list)}${script}</body></html>`;
}

const btn =
  "rounded-xl border-2 border-[#27407c] px-4 py-2 text-[13px] font-semibold text-[#f4f1ff] hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]";

export function MadePages({
  list,
  title,
  zoom = 0.5,
  height = "100%",
}: {
  list: MadePrintable[];
  title: string;
  zoom?: number;
  height?: string;
}) {
  const [only, setOnly] = useState<number | null>(null);
  const [big, setBig] = useState<number | null>(null); // the page open in the pop-up
  const frame = useRef<HTMLIFrameElement>(null);
  const shown = useMemo(() => (only === null ? list : [list[only]]), [list, only]);
  const doc = useMemo(
    () => (typeof window === "undefined" ? "" : previewDoc(shown, zoom)),
    [shown, zoom],
  );
  const bigDoc = useMemo(
    () => (big === null || typeof window === "undefined" ? "" : previewDoc(shown, 1, big)),
    [shown, big],
  );
  // A click on a page inside the frame (only our own frame counts).
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { dlp?: string; n?: unknown };
      if (d?.dlp === "printpage" && typeof d.n === "number") setBig(d.n);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  useEffect(() => {
    if (big === null) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setBig(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [big]);
  if (!list.length)
    return <p className="m-0 text-[#9fb0d6]">Nothing to print with these choices.</p>;
  const print = (which: MadePrintable[]) =>
    printDocument(printKitDocument(title, which, window.location.origin));
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={btn}
          aria-pressed={only === null}
          onClick={() => setOnly(null)}
        >
          All ({list.length})
        </button>
        {list.map((p, i) => (
          <button
            key={i}
            type="button"
            className={btn}
            aria-pressed={only === i}
            onClick={() => setOnly(i)}
            style={only === i ? { borderColor: "#ffd30c" } : undefined}
          >
            {p.title ?? p.piece}
          </button>
        ))}
        <button
          type="button"
          onClick={() => print(shown)}
          className="cr-push ml-auto rounded-[14px] bg-[#f44614] px-5 py-2 font-bold text-white"
        >
          {only === null ? "Print all" : "Print this one"}
        </button>
      </div>
      <iframe
        ref={frame}
        title="Printed resources, as they will print"
        srcDoc={doc}
        className="min-h-[360px] w-full flex-1 rounded-2xl border-0 bg-[#021841]"
        style={{ height }}
      />
      <p className="m-0 text-[12px] text-[#9fb0d6]">Click a page to open it bigger.</p>
      {big !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Printed page, bigger"
          className="fixed inset-0 z-[80] flex flex-col bg-[#021841]/95 p-4"
          onClick={() => setBig(null)}
        >
          <div className="mb-3 flex items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
            <b className="text-[#f4f1ff]">{title}</b>
            <div className="flex gap-2">
              <button type="button" onClick={() => print(shown)} className="cr-push rounded-[14px] bg-[#f44614] px-5 py-2 font-bold text-white">
                {only === null ? "Print all" : "Print this one"}
              </button>
              <button type="button" onClick={() => setBig(null)} className="rounded-[14px] bg-[#fd9404] px-5 py-2 font-bold text-[#021841]">
                Close
              </button>
            </div>
          </div>
          <iframe
            title="Printed page, bigger"
            srcDoc={bigDoc}
            className="min-h-0 w-full flex-1 rounded-2xl border-0 bg-[#021841]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
