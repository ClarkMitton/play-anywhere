// Reads every row of a query, a page at a time.
//
// The database hands back at most 1,000 rows per request (it may be set lower),
// and it does so silently: a report that read "all answers" in one go simply
// lost the older ones once there were more than that. This keeps asking until
// a page comes back empty, moving on by the number of rows actually returned,
// so it is right whatever the server's page limit is.
//
// The query must have a stable order (for example created_at then id) or rows
// can be skipped or repeated between pages.

export type PageResult<T> = { data: T[] | null; error: unknown };

export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  { pageSize = 1000, maxPages = 500 }: { pageSize?: number; maxPages?: number } = {},
): Promise<{ data: T[]; error: unknown }> {
  const out: T[] = [];
  let from = 0;
  for (let i = 0; i < maxPages; i++) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { data: out, error };
    if (!data || data.length === 0) break;
    out.push(...data);
    from += data.length;
  }
  return { data: out, error: null };
}
