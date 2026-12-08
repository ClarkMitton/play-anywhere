// The details sheet's Printed resources tab: every page as a thumbnail, a
// viewer to page through them, Print all and Print this page. Pages are drawn
// from the files themselves (pdfPages.ts), so nothing extra is stored.

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { printedKind, type PrintedResource } from "@/lib/printedResources";
import { countPages, pageImage } from "./pdfPages";
import { printPages } from "./print";

type Page = { res: number; page: number; label: string };

const ghost =
  "rounded-xl border border-[#27407c] px-4 py-2.5 font-semibold text-[#f4f1ff] hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-50";

export function PrintedPane({ list }: { list: PrintedResource[] }) {
  // Page counts, read from each file when not stored.
  const [counts, setCounts] = useState<(number | null)[]>(() => list.map((r) => r.pages));
  useEffect(() => {
    let live = true;
    setCounts(list.map((r) => r.pages));
    list.forEach((r, i) => {
      if (r.pages) return;
      void countPages(r.url).then((n) => {
        if (live) setCounts((c) => c.map((x, j) => (j === i ? n : x)));
      });
    });
    return () => { live = false; };
  }, [list]);

  const pages: Page[] = useMemo(
    () =>
      list.flatMap((r, i) => {
        const n = counts[i] ?? (printedKind(r.url) === "other" ? 0 : 1);
        return Array.from({ length: n }, (_, p) => ({ res: i, page: p + 1, label: n > 1 ? `${r.title}, page ${p + 1}` : r.title }));
      }),
    [list, counts],
  );
  const others = list.filter((r) => printedKind(r.url) === "other");
  const [at, setAt] = useState(0);
  const [printing, setPrinting] = useState(false);
  const current = pages[Math.min(at, pages.length - 1)];

  if (list.length === 0) return <p className="m-0 text-[#9fb0d6]">This session needs nothing printed.</p>;

  const render = (p: Page, width: number) => pageImage(list[p.res].url, p.page, width);
  const print = async (which: Page[]) => {
    setPrinting(true);
    try {
      printPages("Printed resources", await Promise.all(which.map((p) => render(p, 1400))));
    } catch {
      toast.error("That file could not be opened for printing. Try opening it instead.");
    } finally {
      setPrinting(false);
    }
  };
  const step = (d: number) => setAt((i) => (i + d + pages.length) % pages.length);

  return (
    <div className="grid gap-5">
      {current && (
        <div
          className="grid grid-cols-[auto_minmax(0,300px)_auto] items-center justify-center gap-3 rounded-2xl bg-[#021841] p-4"
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") step(-1);
            if (e.key === "ArrowRight") step(1);
          }}
        >
          <button type="button" onClick={() => step(-1)} aria-label="Page before" className="h-10 w-10 rounded-full bg-[#13306b] text-lg focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]">‹</button>
          <PageImage key={`${current.res}-${current.page}`} load={() => render(current, 900)} label={current.label} big />
          <button type="button" onClick={() => step(1)} aria-label="Next page" className="h-10 w-10 rounded-full bg-[#13306b] text-lg focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]">›</button>
          <p className="col-span-3 m-0 text-center text-[13px] text-[#9fb0d6]" aria-live="polite">
            Page {at + 1} of {pages.length}: {current.label}
          </p>
        </div>
      )}
      {pages.length > 0 && (
        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(120px,1fr))]">
          {pages.map((p, i) => (
            <button
              key={`${p.res}-${p.page}`}
              type="button"
              onClick={() => setAt(i)}
              aria-current={i === at}
              className="group grid gap-1.5 text-left outline-none"
            >
              <span className={`block rounded-[5px] outline outline-[3px] outline-offset-2 ${i === at ? "outline-[#ffd30c]" : "outline-transparent group-focus-visible:outline-[#ffd30c]"}`}>
                <PageImage load={() => render(p, 240)} label={p.label} />
              </span>
              <small className="text-xs text-[#9fb0d6]">{i + 1}. {p.label}</small>
            </button>
          ))}
        </div>
      )}
      {others.length > 0 && (
        <ul className="m-0 grid gap-2 p-0 list-none">
          {others.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noopener" className="text-[#f4f1ff] underline underline-offset-[3px]">
                Open {r.title}
              </a>
              <span className="text-[#9fb0d6] text-sm"> (print it from the page that opens)</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2.5">
        {pages.length > 0 && (
          <>
            <button type="button" className={ghost} disabled={printing} onClick={() => void print(pages)}>
              {printing ? "Getting the pages ready…" : `Print all ${pages.length} page${pages.length === 1 ? "" : "s"}`}
            </button>
            {current && pages.length > 1 && (
              <button type="button" className={ghost} disabled={printing} onClick={() => void print([current])}>
                Print this page
              </button>
            )}
          </>
        )}
        {list.filter((r) => printedKind(r.url) !== "other").map((r) => (
          <a key={r.url} href={r.url} target="_blank" rel="noopener" className={ghost}>
            Open {list.length > 1 ? r.title : "the file"}
          </a>
        ))}
      </div>
    </div>
  );
}

/** One page, drawn when it is first shown. Paper-shaped while it loads. */
function PageImage({ load, label, big = false }: { load: () => Promise<string>; label: string; big?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    load().then(
      (s) => live && setSrc(s),
      () => live && setFailed(true),
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (src) return <img src={src} alt={label} className={`block w-full rounded-[5px] bg-white ${big ? "shadow-lg" : ""}`} />;
  return (
    <div className="grid aspect-[210/297] w-full place-items-center rounded-[5px] bg-[#fff4e3] p-2 text-center text-xs text-[#5b5346]">
      {failed ? "This page could not be shown. Open the file instead." : "Loading the page…"}
    </div>
  );
}
