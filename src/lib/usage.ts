// Helpers for the admin Usage tab and the housekeeping clean-up.

import { supabase } from "@/integrations/supabase/client";

export function bytes(n: number | null | undefined): string {
  if (!n) return "0 MB";
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  return `${(n / 1024 ** 2).toFixed(n < 10 * 1024 ** 2 ? 1 : 0)} MB`;
}

/** Runs the housekeeping edge function. Without force it does nothing if it ran in the last hour. */
export async function runHousekeeping(force = false) {
  const { data, error } = await supabase.functions.invoke("housekeeping", { body: { force } });
  if (error) throw new Error(error.message);
  if (data?.ok === false) throw new Error(data.error ?? "Clean-up failed.");
  return data as { skipped?: boolean; ended?: number; summarised?: number; cleared?: number; removed_practice?: number; drawings_deleted?: number };
}
