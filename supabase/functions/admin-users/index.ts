// admin-users: the admin page's People tab.
//
// Creating accounts, resetting passwords and switching people off need the
// service key, which must never reach the browser, so they happen here. Every
// call must carry a signed-in person's token and that person must have the
// 'admin' role; anything else is refused before any change is made.
//
// Actions (POST JSON, { action, ... }):
//   create         { email, display_name, role: 'admin'|'staff' } -> { user_id, temp_password }
//   reset_password { user_id }                                    -> { temp_password }
//   set_active     { user_id, active: boolean }
//   set_role       { user_id, role: 'admin'|'staff' }
//
// Temporary passwords are returned once for the admin to pass on and are not
// stored. The person must choose their own the first time they sign in.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json, preflight } from "../_shared/cors.ts";

const ROLES = new Set(["admin", "staff"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NEVER = "876000h"; // about 100 years: how Supabase switches an account off

function tempPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = "";
  bytes.forEach((b, i) => {
    out += alphabet[b % alphabet.length];
    if (i === 3 || i === 7) out += "-";
  });
  return out;
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (req.method !== "POST") return json({ ok: false, error: "POST only." }, 405);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // Who is asking?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const caller = who?.user;
  if (!caller) return json({ ok: false, error: "Sign in first." }, 401);
  const { data: callerRoles } = await admin.from("user_roles").select("role").eq("user_id", caller.id);
  if (!(callerRoles ?? []).some((r: { role: string }) => r.role === "admin"))
    return json({ ok: false, error: "Only admins can manage people." }, 403);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Send JSON." }, 400);
  }

  try {
    switch (body?.action) {
      case "create": {
        const email = String(body.email ?? "").trim().toLowerCase();
        const name = String(body.display_name ?? "").trim().slice(0, 80) || null;
        const role = String(body.role ?? "staff");
        if (!EMAIL.test(email)) return json({ ok: false, error: "That email address does not look right." }, 400);
        if (!ROLES.has(role)) return json({ ok: false, error: "Role must be admin or staff." }, 400);

        const password = tempPassword();
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { display_name: name },
        });
        if (error || !data.user) {
          const taken = /already|registered|exists/i.test(error?.message ?? "");
          return json(
            { ok: false, error: taken ? "That person already has an account. Find them in the list." : error?.message ?? "Could not create the account." },
            taken ? 409 : 500,
          );
        }
        const id = data.user.id;
        const { error: pErr } = await admin
          .from("profiles")
          .upsert({ id, email, display_name: name, active: true, must_change_password: true });
        const { error: rErr } = await admin.from("user_roles").upsert({ user_id: id, role });
        if (pErr || rErr) return json({ ok: false, error: (pErr ?? rErr)!.message }, 500);
        return json({ ok: true, user_id: id, temp_password: password });
      }

      case "reset_password": {
        const id = String(body.user_id ?? "");
        const password = tempPassword();
        const { error } = await admin.auth.admin.updateUserById(id, { password });
        if (error) return json({ ok: false, error: error.message }, 500);
        await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
        return json({ ok: true, temp_password: password });
      }

      case "set_active": {
        const id = String(body.user_id ?? "");
        const active = body.active === true;
        if (id === caller.id && !active) return json({ ok: false, error: "You cannot switch off your own account." }, 400);
        const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : NEVER });
        if (error) return json({ ok: false, error: error.message }, 500);
        await admin.from("profiles").update({ active }).eq("id", id);
        return json({ ok: true });
      }

      case "set_role": {
        const id = String(body.user_id ?? "");
        const role = String(body.role ?? "");
        if (!ROLES.has(role)) return json({ ok: false, error: "Role must be admin or staff." }, 400);
        if (id === caller.id && role !== "admin")
          return json({ ok: false, error: "You cannot take away your own admin role. Ask another admin." }, 400);
        const { error: dErr } = await admin.from("user_roles").delete().eq("user_id", id).neq("role", role);
        const { error: iErr } = await admin.from("user_roles").upsert({ user_id: id, role });
        if (dErr || iErr) return json({ ok: false, error: (dErr ?? iErr)!.message }, 500);
        return json({ ok: true });
      }

      default:
        return json({ ok: false, error: "Unknown action." }, 400);
    }
  } catch (e) {
    console.error("admin-users failed:", e);
    return json({ ok: false, error: "Something went wrong. Try again." }, 500);
  }
});
