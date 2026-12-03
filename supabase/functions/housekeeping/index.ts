// housekeeping: keeps storage flat however many classes run.
//
// Called by the admin page when an admin opens it (at most once an hour unless
// { force: true }), and by the "Run clean-up now" button. Admins only.
//
//   1. housekeeping_prepare (SQL): ends lessons left running for 14 hours,
//      writes the kept summary of every finished class that lacks one, and
//      lists classes past keep_days (default 7) and practice runs over a day old.
//   2. Here: deletes those sessions' whiteboard drawings from storage. Files
//      must go through the Storage API; deleting rows from storage.objects
//      would leave the files behind.
//   3. housekeeping_finish (SQL): deletes their answers (only for classes that
//      have a summary), clears their slide state, removes the practice runs,
//      and records when and what was done.

import { json, preflight } from "../_shared/cors.ts";
import { requireAdmin } from "../_shared/requireAdmin.ts";

const BUCKET = "lesson-media";
const HOUR = 60 * 60 * 1000;

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json({ ok: false, error: "POST only." }, 405);

  const who = await requireAdmin(req);
  if ("error" in who) return who.error;
  const { admin } = who;

  let force = false;
  try {
    force = (await req.json())?.force === true;
  } catch {
    /* no body is fine */
  }

  try {
    const { data: settings } = await admin.from("app_settings").select("last_housekeeping_at").maybeSingle();
    const last = settings?.last_housekeeping_at ? new Date(settings.last_housekeeping_at).getTime() : 0;
    if (!force && Date.now() - last < HOUR) return json({ ok: true, skipped: true, last_run: settings?.last_housekeeping_at });

    const { data: plan, error: pErr } = await admin.rpc("housekeeping_prepare", { p_limit: 200 });
    if (pErr) return json({ ok: false, error: pErr.message }, 500);
    const clear: string[] = plan?.clear ?? [];
    const remove: string[] = plan?.remove ?? [];

    // Drawings live in session-uploads/<session>/ (older ones in
    // lesson-media/whiteboards/<session>/).
    let files = 0;
    for (const id of [...clear, ...remove]) {
      for (const [bucket, prefix] of [["session-uploads", id], [BUCKET, `whiteboards/${id}`]]) {
        const { data: list } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
        const paths = (list ?? []).filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
        if (!paths.length) continue;
        const { error } = await admin.storage.from(bucket).remove(paths);
        if (error) console.error("Could not remove drawings for", id, error.message);
        else files += paths.length;
      }
    }

    const report = {
      at: new Date().toISOString(),
      ended: plan?.ended ?? 0,
      summarised: plan?.summarised ?? 0,
      cleared: clear.length,
      removed_practice: remove.length,
      drawings_deleted: files,
      keep_days: plan?.keep_days,
    };
    const { error: fErr } = await admin.rpc("housekeeping_finish", { p_clear: clear, p_remove: remove, p_report: report });
    if (fErr) return json({ ok: false, error: fErr.message }, 500);
    return json({ ok: true, ...report });
  } catch (e) {
    console.error("housekeeping failed:", e);
    return json({ ok: false, error: "Clean-up failed. Try again later." }, 500);
  }
});
