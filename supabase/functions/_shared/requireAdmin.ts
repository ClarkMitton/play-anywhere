// Shared check for admin-only edge functions: the request must carry a
// signed-in person's token and that person must have the 'admin' role.
// Returns the service client and the caller, or a ready-made error response.

import { createClient, type SupabaseClient, type User } from "https://esm.sh/@supabase/supabase-js@2";
import { json } from "./cors.ts";

export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireAdmin(
  req: Request,
): Promise<{ admin: SupabaseClient; caller: User } | { error: Response }> {
  const admin = serviceClient();
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const caller = data?.user;
  if (!caller) return { error: json({ ok: false, error: "Sign in first." }, 401) };
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", caller.id);
  if (!(roles ?? []).some((r: { role: string }) => r.role === "admin"))
    return { error: json({ ok: false, error: "Admins only." }, 403) };
  return { admin, caller };
}
