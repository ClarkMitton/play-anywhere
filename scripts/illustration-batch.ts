// Makes the next pictures in docs/illustrations/queue.json, one at a time,
// skipping any already saved in .claude/illustrations/. Stops at the first refusal.
//
//   bun scripts/illustration-batch.ts <how many>

import { existsSync, readFileSync } from "node:fs";

type Item = { id: string; ratio: string; scene: string; cast: string };
const queue = JSON.parse(readFileSync("docs/illustrations/queue.json", "utf8")) as Item[];
const want = Number(process.argv[2] ?? 6);
const have = (id: string) => existsSync(`.claude/illustrations/${id}.png`) || existsSync(`.claude/illustrations/${id}.jpg`);

let made = 0;
for (const it of queue) {
  if (made >= want) break;
  if (have(it.id)) continue;
  const scene = it.id.startsWith("o-") ? `${it.scene}. Just the object on its own, no people, no hands.` : it.scene;
  console.log(`\n[${it.id}]`);
  const r = Bun.spawnSync(["bun", "scripts/illustration.ts", it.id, it.ratio, scene, it.cast], { stdout: "inherit", stderr: "inherit" });
  if (r.exitCode !== 0) {
    console.error(`Stopped at ${it.id}`);
    process.exit(1);
  }
  made++;
}
console.log(`\nMade ${made}. Left: ${queue.filter((q) => !have(q.id)).length}`);
