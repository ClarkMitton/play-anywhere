// Prints a small HTML document through a hidden frame, so the library page
// itself (with its sheet over it) never has to be laid out for paper.

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

/** Prints `body` (HTML) with `css`. Waits for every picture before printing. */
export function printHtml(title: string, body: string, css = ""): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{margin:0;font-family:Lexend,system-ui,sans-serif;color:#021841}${css}</style></head><body>${body}</body></html>`);
  doc.close();
  const imgs = Array.from(doc.images);
  const ready = Promise.all(
    imgs.map((img) => (img.complete ? Promise.resolve() : new Promise<void>((r) => { img.onload = img.onerror = () => r(); }))),
  );
  void ready.then(() => {
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    // Leave the frame long enough for the print dialog to read it.
    setTimeout(() => frame.remove(), 60_000);
  });
}

/** One picture per sheet of paper: printed pages rendered from a PDF or a picture file. */
export function printPages(title: string, pages: string[]): void {
  printHtml(
    title,
    pages.map((src) => `<div class="pg"><img src="${src}" alt=""></div>`).join(""),
    "@page{margin:0}.pg{page-break-after:always;break-after:page;height:100vh;display:flex;align-items:center;justify-content:center}.pg:last-child{page-break-after:auto;break-after:auto}.pg img{max-width:100%;max-height:100vh}",
  );
}

/** Prints a whole HTML document (the print kit's pages) through a hidden frame, once its styles have loaded. */
export function printDocument(html: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  frame.onload = () => {
    const win = frame.contentWindow!;
    const fonts = (win.document as Document & { fonts?: FontFaceSet }).fonts;
    void Promise.race([fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]).then(() => {
      win.focus();
      win.print();
      setTimeout(() => frame.remove(), 60_000);
    });
  };
  frame.srcdoc = html;
}
