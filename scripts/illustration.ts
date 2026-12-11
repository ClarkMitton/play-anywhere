// Makes one house-style illustration with Kling (docs/illustrations/LIST.md).
//
//   bun scripts/illustration.ts <id> <16:9|1:1> "<scene>" ["<cast>"]
//
// Reads KLING_API_KEY from .env.local (git ignores it; never put the key in
// .env, which is committed). Sends the shared style prompt, the scene and the
// approved reference picture (.claude/illustrations/reference.jpg), waits for
// the result and saves it to .claude/illustrations/<id>.png for checking. Nothing is
// uploaded to the app from here.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [id, ratio, scene, cast = ""] = process.argv.slice(2);
if (!id || !ratio || !scene) {
  console.error('Usage: bun scripts/illustration.ts <id> <16:9|1:1> "<scene>" ["<cast>"]');
  process.exit(1);
}
const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const key = process.env.KLING_API_KEY ?? env.match(/^KLING_API_KEY=(.+)$/m)?.[1]?.trim();
if (!key) {
  console.error("No KLING_API_KEY in .env.local");
  process.exit(1);
}

const BASE = "https://api-singapore.klingai.com";
const STYLE = `Use the reference image ONLY for its drawing style (line, colours, halftone). Do NOT copy its people, clothes, poses or layout: draw new, different individuals with their own faces, hairstyles, builds, heights and outfits (vary jackets, shirts, jumpers, dresses; not everyone in a hoodie, not everyone in glasses). Draw exactly the people listed under PEOPLE IN THIS PICTURE, no extra staff. Make white people clearly white and Black people clearly Black, not all one in-between look.
STYLE: confident hand-drawn line in deep navy (#22307a), slightly wobbly, varied weight, like a fine brush pen. Pure white background edge to edge; no background shapes, walls or sky, only a light line for a floor or table edge; plenty of white space. Selective risograph colour: only a few things filled, only royal blue (#2f5fd0) and orange-red (#ff5b2e), purple only where they overlap; everything else white inside the line. Fills are a clean risograph halftone: round dots on a regular visible grid, denser where darker, 1-2 mm out of register with the line. Not speckle, stipple, sand or noise. No gradients, no 3D.
SKIN: a person's skin may be left untinted (line only) or tinted; either is fine, and it is a design choice per picture. What matters is that within a picture the tint is never decided by skin tone: do not tint only the darker-skinned people and leave the lighter-skinned ones plain, or the other way round. Where skin is tinted, use orange-red halftone, with dot density setting the tone.
PEOPLE: 16-18 year old students and adult staff, young-adult proportions, heads about one-seventh of body height, natural relaxed poses, everyday clothes (hoodies, cargo trousers, trainers, lanyards), workwear where the scene says. Simple faces drawn with a few lines; no round baby faces, no rosy cheeks, no cartoon expressions.`;
const shape = ratio === "1:1" ? "1:1 square, one subject, plenty of white space around it." : "16:9 landscape.";
const prompt = `${STYLE}\nSCENE (${shape}): ${scene}${cast ? `\nPEOPLE IN THIS PICTURE: ${cast}.` : ""}\nNo text, labels or logos.`;
if (prompt.length > 2500) {
  console.error(`Prompt is ${prompt.length} characters; Kling allows 2,500.`);
  process.exit(1);
}

const ref = readFileSync(".claude/illustrations/reference.jpg").toString("base64");
const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
// Each attempt carries its own external id, so after a dropped connection we can
// ask Kling whether the task was made before sending it again (never pay twice).
type Task = { id: string; status: string; message?: string; outputs?: { type: string; url: string }[]; billing?: unknown };
const tries = (fn: () => Promise<Response>) => async () => {
  for (let n = 0; ; n++) {
    try {
      return await fn();
    } catch (e) {
      if (n >= 4) throw e;
      await new Promise((r) => setTimeout(r, 3000 * (n + 1)));
    }
  }
};
const ext = `${id}-${Date.now()}`;
const lookup = async (): Promise<Task | undefined> => {
  const r = await tries(() => fetch(`${BASE}/tasks?external_task_ids=${ext}`, { headers }))();
  return ((await r.json()) as { data?: Task[] }).data?.[0];
};
let task = "";
for (let n = 0; n < 3 && !task; n++) {
  if (n > 0) {
    const found = await lookup().catch(() => undefined);
    if (found) {
      task = found.id;
      break;
    }
  }
  try {
    const create = await fetch(`${BASE}/image-generation/kling-4.0`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contents: [
          { type: "prompt", text: prompt },
          { type: "refer_image", url: ref },
        ],
        settings: { n: 1, resolution: "2k", aspect_ratio: ratio },
        options: { external_task_id: ext, watermark_info: { enabled: false } },
      }),
    });
    const made = (await create.json()) as { code: number; message: string; data?: { id: string } };
    if (made.code !== 0 || !made.data) {
      console.error("Kling refused:", made.code, made.message);
      process.exit(1);
    }
    task = made.data.id;
  } catch (e) {
    console.error("Connection dropped while sending; checking before trying again:", (e as Error).message);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
if (!task) {
  console.error("Could not send the task");
  process.exit(1);
}
console.log("Task", task, "submitted");

for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 5000));
  const q = await tries(() => fetch(`${BASE}/tasks?task_ids=${task}`, { headers }))().catch(() => null);
  if (!q) continue;
  const res = (await q.json().catch(() => ({}))) as { data?: Task[] };
  const t = res.data?.[0];
  if (!t) continue;
  if (t.status === "failed") {
    console.error("Failed:", t.message);
    process.exit(1);
  }
  if (t.status === "succeeded") {
    const url = t.outputs?.find((o) => o.type === "image")?.url;
    if (!url) {
      console.error("Succeeded with no image");
      process.exit(1);
    }
    const img = Buffer.from(await (await tries(() => fetch(url))()).arrayBuffer());
    writeFileSync(`.claude/illustrations/${id}.png`, img);
    console.log(`Saved .claude/illustrations/${id}.png (${Math.round(img.length / 1024)} KB)`, JSON.stringify(t.billing ?? ""));
    process.exit(0);
  }
}
console.error("Still not finished after 5 minutes; task", task);
process.exit(1);
