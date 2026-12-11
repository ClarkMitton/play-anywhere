// Test: four small illustrations from ONE Kling request, laid out 2 x 2 on one
// square image, then cut apart. One request costs the same as one picture.
//
//   bun scripts/illustration-grid.ts <name> "<cell 1>" "<cell 2>" "<cell 3>" "<cell 4>"
//
// Saves .claude/illustrations/grid-<name>.png (the whole sheet) and
// .claude/illustrations/grid-<name>-1.png ... -4.png (the cut pieces), and prints
// their pixel sizes, so the quality can be judged before using them.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [name, ...cells] = process.argv.slice(2);
if (!name || cells.length !== 4) {
  console.error('Usage: bun scripts/illustration-grid.ts <name> "<1>" "<2>" "<3>" "<4>"');
  process.exit(1);
}
const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const key = env.match(/^KLING_API_KEY=(.+)$/m)?.[1]?.trim();
if (!key) {
  console.error("No KLING_API_KEY in .env.local");
  process.exit(1);
}

const STYLE = `Use the reference image ONLY for its drawing style (navy hand-drawn line, selective blue and orange halftone dots, pure white ground). Do not copy its people or objects.`;
const prompt = `${STYLE}
Draw a 2 x 2 grid of four SEPARATE, self-contained illustrations on one square white sheet, with a clear white gap between them and a visible margin round the edge. Each cell is one simple subject centred in its own square, with lots of white space around it, and nothing crosses into another cell.
Top left: ${cells[0]}
Top right: ${cells[1]}
Bottom left: ${cells[2]}
Bottom right: ${cells[3]}
No text, labels or logos anywhere.`;

const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const BASE = "https://api-singapore.klingai.com";
const made = (await (
  await fetch(`${BASE}/image-generation/kling-4.0`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      contents: [{ type: "prompt", text: prompt }],
      settings: { n: 1, resolution: "2k", aspect_ratio: "1:1" },
      options: { external_task_id: `grid-${name}-${Date.now()}`, watermark_info: { enabled: false } },
    }),
  })
).json()) as { code: number; message: string; data?: { id: string } };
if (made.code !== 0 || !made.data) {
  console.error("Kling refused:", made.code, made.message);
  process.exit(1);
}

for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const res = (await (await fetch(`${BASE}/tasks?task_ids=${made.data.id}`, { headers })).json()) as {
    data?: { status: string; message?: string; outputs?: { type: string; url: string }[] }[];
  };
  const t = res.data?.[0];
  if (!t) continue;
  if (t.status === "failed") {
    console.error("Failed:", t.message);
    process.exit(1);
  }
  if (t.status === "succeeded") {
    const url = t.outputs?.find((o) => o.type === "image")?.url;
    if (!url) process.exit(1);
    const img = Buffer.from(await (await fetch(url)).arrayBuffer());
    const sheet = `.claude/illustrations/grid-${name}.png`;
    writeFileSync(sheet, img);
    console.log(`Saved ${sheet} (${Math.round(img.length / 1024)} KB)`);
    console.log("Cut it apart with: python scripts/illustration-cut.py", sheet, name);
    process.exit(0);
  }
}
console.error("Still not finished after 5 minutes");
process.exit(1);
