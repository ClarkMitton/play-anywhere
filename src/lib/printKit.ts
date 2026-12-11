// Printed resources made by Create, drawn as real A4 pages with the print kit
// (public/print-kit/print-kit.css, docs/lessons/PRINT-STYLE.md). The same
// pages are previewed on the Create page, in the library's details sheet and
// sent to the printer, so what a tutor sees is what prints. Nothing is
// stored: the words live in the session (ai_notes.create.printables_wanted).
//
// No database or DOM import, so it is tested in printKit.test.ts.

export type MadePrintable = {
  step?: string;
  activity?: string;
  piece?: string;
  title?: string;
  per?: string;
  items?: string[];
};

/** The least each piece needs to be worth printing (the AI is told the same). */
export const MIN_ITEMS: Record<string, number> = {
  "big cards (9)": 9,
  "cards (12)": 12,
  "small cards with headings (18)": 12,
  "challenge ladder": 10,
  "strips with a trap": 5,
  "case file": 4,
  "role cards": 2,
  mat: 2,
  "take-away card": 4,
  worksheet: 7,
};

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

/** "💡 Light on your face" → the emoji and the words. */
export function splitIcon(item: string): { icon: string; text: string } {
  const m =
    /^\s*((?:\p{Extended_Pictographic}|\p{Emoji_Presentation})(?:️|‍(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})|\p{Emoji_Modifier})*)\s*(.*)$/u.exec(
      item,
    );
  return m ? { icon: m[1], text: m[2].trim() } : { icon: "", text: item.trim() };
}

const LEVELS = [
  ["bronze", "l1", "🥉", "BRONZE"],
  ["silver", "l2", "🥈", "SILVER"],
  ["gold", "l3", "🥇", "GOLD"],
  ["boss", "", "🏆", "BOSS"],
] as const;

/** "Silver: 3/4 - 2/5" → level and question. */
export function splitLevel(item: string): { level: (typeof LEVELS)[number] | null; text: string } {
  const { text } = splitIcon(item);
  const m = /^(bronze|silver|gold|boss)\s*\d*\s*[:.\-–]\s*(.*)$/i.exec(text);
  if (!m) return { level: null, text };
  return { level: LEVELS.find((l) => l[0] === m[1].toLowerCase()) ?? null, text: m[2].trim() };
}

const DECOY = /\s*\((?:bin|decoy|trap)\)\s*$/i;
const FAKE = /\s*\((?:fake|false|myth|wrong|decoy|trap)\)\s*$/i;
const isHeading = (s: string) =>
  /^\s*#\s*/.test(s) || (/^[A-Z0-9 ,'&/-]{3,}$/.test(s.trim()) && s.trim().length <= 28);

function cut(title: string, per: string, how: string) {
  return `<p class="cut"><b>${esc(title)}</b> · ${esc(per)} · ${esc(how)}</p>`;
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out.length ? out : [[]];
}

/** A stable shuffle (same order every time for the same words), so strips print jumbled but predictable. */
function jumble<T>(list: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const COLOURS = ["blue", "orange", "pink", "amber", "green"];

/** The HTML pages (each a `.page` div) for one printed resource. */
export function piecePages(p: MadePrintable, n: number): string[] {
  const title = p.title || "Printed resource";
  const per = p.per ? `one per ${p.per}` : "";
  const piece = (p.piece ?? "").toLowerCase();
  // "(fake)" marks a false card for the tutor's eyes; printed, it would give
  // the game away (found in the ten test sessions, 8 Dec 2026). Strips keep
  // their "(bin)" marker until they are counted below.
  const items = (p.items ?? [])
    .map((x) => String(x))
    .map((x) => (piece.startsWith("strips") ? x : x.replace(FAKE, "")))
    .filter((x) => x.trim());
  const colour = COLOURS[n % COLOURS.length];
  const tag = esc(title.toUpperCase().slice(0, 30));
  const card = (raw: string, cls = colour) => {
    const { icon, text } = splitIcon(raw);
    return `<div class="c ${cls}"><span class="tag">${tag}</span>${icon ? `<span class="ic">${esc(icon)}</span>` : ""}<b>${esc(text)}</b></div>`;
  };

  if (piece.startsWith("big cards"))
    return chunk(items, 9).map(
      (g) =>
        `<div class="page">${cut(title, per, "cut on the dashes")}<div class="grid g9">${g.map((x) => card(x)).join("")}</div></div>`,
    );

  if (piece.startsWith("small cards")) {
    const heads = items.filter(isHeading).map((h) => h.replace(/^\s*#\s*/, ""));
    const rest = items.filter((x) => !isHeading(x));
    const cells = [
      ...heads.map((h) => `<div class="c head">${esc(h.toUpperCase())}</div>`),
      ...rest.map((x) => card(x)),
    ];
    return chunk(cells, 18).map(
      (g) =>
        `<div class="page">${cut(title, per, `${heads.length ? `${heads.length} headings + ` : ""}${rest.length} cards · cut on the dashes`)}<div class="grid g18">${g.join("")}</div></div>`,
    );
  }

  if (piece.startsWith("challenge ladder")) {
    const cells = items.map((x) => {
      const { level, text } = splitLevel(x);
      const { icon } = splitIcon(x);
      const cls = level?.[0] === "boss" ? "green" : "amber";
      return `<div class="c ${cls}"><span class="tag">${tag}</span><span class="ic">${esc(level?.[2] ?? (icon || "⭐"))}</span><b>${esc(splitIcon(text).text)}</b>${level ? `<span class="lvl ${level[1]}">${level[3]}</span>` : ""}</div>`;
    });
    return chunk(cells, 12).map(
      (g) =>
        `<div class="page">${cut(title, per, "start at bronze, climb when you get one right · boss cards for pairs who finish")}<div class="grid g12">${g.join("")}</div></div>`,
    );
  }

  if (piece.startsWith("cards"))
    return chunk(items, 12).map(
      (g) =>
        `<div class="page">${cut(title, per, "cut on the dashes")}<div class="grid g12">${g.map((x) => card(x)).join("")}</div></div>`,
    );

  if (piece.startsWith("strips")) {
    const bins = items.filter((x) => DECOY.test(x)).length;
    const strips = jumble(
      items.map((x) => splitIcon(x.replace(DECOY, "")).text),
      title,
    );
    const set = `<div class="set"><div class="sethead">${tag} · put it in order${bins ? ` · bin ${bins}` : ""}</div>${strips.map((x) => `<div class="strip">${esc(x)}</div>`).join("")}</div>`;
    return [
      `<div class="page">${cut(title, per, "cut into strips (keep them jumbled)")}${set}${strips.length <= 7 ? set : ""}</div>`,
    ];
  }

  if (piece.startsWith("case file")) {
    const ev = items.map((x, i) => {
      const { icon, text } = splitIcon(x);
      const at = text.indexOf(":");
      const head = at > 0 && at < 50 ? text.slice(0, at) : `Exhibit ${String.fromCharCode(65 + i)}`;
      const body = at > 0 && at < 50 ? text.slice(at + 1).trim() : text;
      return `<div class="ev"><span class="evno">EXHIBIT ${String.fromCharCode(65 + i)}</span>${i === 0 ? '<span class="stamp">CONFIDENTIAL</span>' : ""}${icon ? `<span class="ic">${esc(icon)}</span>` : ""}<b>${esc(head)}</b><p>${esc(body)}</p></div>`;
    });
    return chunk(ev, 4).map(
      (g) =>
        `<div class="page">${cut(title, per, "open it when the timer starts")}<div class="evidence">${g.join("")}</div></div>`,
    );
  }

  if (piece.startsWith("role")) {
    const roles = items.map((x, i) => {
      const { icon, text } = splitIcon(x);
      // "Secret: ..." for most learners; "Say: ..." (the lines to say, no secret) at Entry 1.
      const main = text.split(/\s*(?:Secret|Your goal|Goal|Say)\s*:\s*/i)[0];
      const kept = /\b(?:Secret|Your goal|Goal)\s*:\s*(.*?)(?=\s*\bSay\s*:|$)/i.exec(text)?.[1].trim() ?? "";
      const secret = /^none\.?$/i.test(kept) ? "" : kept;
      const say = /\bSay\s*:\s*(.*)$/i.exec(text)?.[1].trim() ?? "";
      const at = main.indexOf(":");
      const who = at > 0 && at < 40 ? main.slice(0, at) : `Role ${i + 1}`;
      const body = at > 0 && at < 40 ? main.slice(at + 1).trim() : main;
      return `<div class="role${i % 2 ? " b" : ""}"><div class="rh">${icon ? `<span class="ic">${esc(icon)}</span>` : ""}<b>You are: ${esc(who.replace(/^you are\s*:?\s*/i, ""))}</b></div><p>${esc(body)}</p>${say ? `<p><b>Say:</b> ${esc(say)}</p>` : ""}${secret ? `<div class="secret">${esc(secret)}</div>` : ""}</div>`;
    });
    return chunk(roles, 4).map(
      (g) =>
        `<div class="page">${cut(title, per, "one card each · read only your own")}<div class="roles">${g.join("")}</div></div>`,
    );
  }

  if (piece.startsWith("take-away")) {
    const checks = items
      .filter((x) => /^\s*(☐|\[ ?\]|-|•|✓)/.test(x))
      .map((x) => x.replace(/^\s*(☐|\[ ?\]|-|•|✓)\s*/, ""));
    const sections = items.filter((x) => !/^\s*(☐|\[ ?\]|-|•|✓)/.test(x));
    const one = `<div class="card"><div class="head"><b>${esc(title.toUpperCase())}</b><span>Keep this card</span></div>${sections
      .slice(0, 4)
      .map((x, i) => {
        const t = splitIcon(x).text.replace(/^\d+[.)]\s*/, "");
        const starter = t.endsWith("...") || t.endsWith("…") ? t : "";
        return `<div><h3>${i + 1}. ${esc(starter ? starter.replace(/(\.\.\.|…)$/, "") : t)}</h3><div class="w">${esc(starter ? "" : "")}</div><div class="w"></div><div class="w"></div></div>`;
      })
      .join(
        "",
      )}<div class="check">${checks.map((c) => `<div><span class="tick"></span>${esc(c)}</div>`).join("")}<div><b>Take a photo of this card.</b></div></div></div>`;
    return [`<div class="page">${one}${one}</div>`];
  }

  if (piece.startsWith("worksheet")) {
    const qs = items.map((x) => splitLevel(x));
    let n0 = 0;
    const rows = qs
      .map(({ level, text }) => {
        n0++;
        const lv = level
          ? `<span class="wlvl ${level[1] || "boss"}">${level[2]} ${level[3]}</span>`
          : "";
        const lead = /^(worked example|example|text|case|case study)\s*[:.]\s*/i.exec(text);
        if (lead) n0--;
        const name = lead
          ? /^(worked )?example/i.test(lead[1])
            ? "Worked example"
            : /^case/i.test(lead[1])
              ? "The case"
              : "Read this"
          : "";
        return lead
          ? `<div class="wq ex"><b>${name}</b><p>${esc(text.slice(lead[0].length))}</p></div>`
          : `<div class="wq"><div class="wh"><span class="wn">${n0}</span>${lv}<p>${esc(splitIcon(text).text)}</p></div><div class="ws"></div></div>`;
      })
      .join("");
    return [
      `<div class="page"><div class="mathead">${esc(title)} <span>Name: ______________</span></div><p class="cut">${esc(per || "one each")} · show your working in the box</p><div class="wsheet">${rows}</div></div>`,
    ];
  }

  // A mat, or anything else: the items as columns to work in.
  const cols = Math.min(4, Math.max(2, items.length));
  return [
    `<div class="page"><div class="mat"><div class="mathead">${esc(title)} <span>${esc(per)}</span></div><div class="cols${cols}">${items
      .slice(0, 4)
      .map((x) => `<div class="col"><h3>${esc(splitIcon(x).text)}</h3></div>`)
      .join("")}</div></div></div>`,
  ];
}

/** Extra styles for pieces the print kit's sample did not have (the worksheet). */
export const PRINT_EXTRA = `
.wsheet{display:grid;gap:3mm}
.wq{border:2px solid #021841;border-radius:4mm;padding:3mm 4mm;break-inside:avoid}
.wq.ex{background:#e6eeff;border-color:#1b4fb5}.wq.ex b{color:#1b4fb5;font-size:10pt;letter-spacing:.06em;text-transform:uppercase}.wq.ex p{margin:1mm 0 0;font-size:12pt}
.wh{display:flex;align-items:center;gap:3mm}.wh p{margin:0;font-size:13pt;font-weight:600}
.wn{width:8mm;height:8mm;border-radius:99px;background:#021841;color:#ffd30c;font-weight:800;display:grid;place-items:center;flex:none}
.wlvl{font-size:8pt;font-weight:800;border-radius:99px;padding:.5mm 2.5mm;color:#fff;background:#021841;white-space:nowrap}
.wlvl.l1{background:#1b4fb5}.wlvl.l2{background:#fd9404;color:#021841}.wlvl.l3{background:#f44614}
.ws{height:22mm;margin-top:2mm;border-radius:2mm;background:repeating-linear-gradient(#fff 0 6.5mm,#c9d1e3 6.5mm calc(6.5mm + 1px))}
`;

/** Every page for a list of printed resources, in session order. */
export function printKitBody(list: MadePrintable[]): string {
  return list.flatMap((p, i) => piecePages(p, i)).join("");
}

/** A whole HTML document (for a preview frame or the printer). `origin` is where /print-kit/ is served. */
export function printKitDocument(title: string, list: MadePrintable[], origin: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${origin}/print-kit/print-kit.css"><style>${PRINT_EXTRA}</style></head><body>${printKitBody(list)}</body></html>`;
}

/** How many more items a printed piece needs to reach the least worth printing (0 when it has enough). */
export function itemsShort(p: MadePrintable): number {
  const piece = (p.piece ?? "").toLowerCase();
  const key = Object.keys(MIN_ITEMS).find((k) => piece.startsWith(k.split(" (")[0]));
  const min = key ? MIN_ITEMS[key] : 0;
  const n = (p.items ?? []).filter((x) => String(x).trim()).length;
  return Math.max(0, min - n);
}

/** Problems with a printed resource's words: too few to be worth printing. */
export function printableProblems(p: MadePrintable): string[] {
  const piece = (p.piece ?? "").toLowerCase();
  const key = Object.keys(MIN_ITEMS).find((k) => piece.startsWith(k.split(" (")[0]));
  const min = key ? MIN_ITEMS[key] : 0;
  const n = (p.items ?? []).filter((x) => String(x).trim()).length;
  return n < min
    ? [
        `the printed "${p.title ?? p.piece}" has ${n} item${n === 1 ? "" : "s"} (a ${key} needs at least ${min})`,
      ]
    : [];
}
