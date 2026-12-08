// Printed resources made by Create, shown as the real A4 pages (src/lib/printKit.ts)
// with Print buttons. Used on the Create page and in the library's details sheet.

import { useMemo, useState } from "react";
import { printDocument } from "@/components/library/print";
import { printKitBody, printKitDocument, PRINT_EXTRA, type MadePrintable } from "@/lib/printKit";

const SCREEN = `
@media screen{
  html,body{background:#021841;margin:0}
  body{display:flex;flex-wrap:wrap;gap:18px;justify-content:center;padding:18px}
  .page{width:210mm;min-height:297mm;background:#fff;padding:12mm;box-sizing:border-box;zoom:var(--z,.5);box-shadow:0 10px 0 rgba(0,0,0,.35);border-radius:4px}
}`;

function previewDoc(list: MadePrintable[], zoom: number): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${window.location.origin}/print-kit/print-kit.css"><style>${PRINT_EXTRA}${SCREEN}:root{--z:${zoom}}</style></head><body>${printKitBody(list)}</body></html>`;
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
  const shown = useMemo(() => (only === null ? list : [list[only]]), [list, only]);
  const doc = useMemo(
    () => (typeof window === "undefined" ? "" : previewDoc(shown, zoom)),
    [shown, zoom],
  );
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
        title="Printed resources, as they will print"
        srcDoc={doc}
        className="min-h-[360px] w-full flex-1 rounded-2xl border-0 bg-[#021841]"
        style={{ height }}
      />
    </div>
  );
}
