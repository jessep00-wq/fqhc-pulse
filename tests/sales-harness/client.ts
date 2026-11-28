import type { QuerySpec } from "./sqlClient";
export async function request(path: string, body: unknown = {}) {
  const r = await fetch("http://localhost:8092" + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-fixture-role": localStorage.getItem("fixture_role") ?? "anon",
    },
    body: JSON.stringify(body),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(json.error ?? "Isolated request failed");
  return json;
}
export const supabase = {
  auth: {
    getUser: async () => ({
      data: { user: { id: "11111111-1111-1111-1111-111111111111" } },
      error: null,
    }),
  },
  from: (table: string) => {
    const spec: QuerySpec = { table, filters: [], order: [] };
    const b = {
      select: () => b,
      eq: (column: string, value: unknown) => {
        spec.filters?.push({ column, value });
        return b;
      },
      order: (column: string, o?: { ascending: boolean }) => {
        spec.order?.push({ column, ascending: o?.ascending ?? true });
        return b;
      },
      range: (from: number, to: number) => {
        spec.from = from;
        spec.to = to;
        return b;
      },
      limit: (n: number) => {
        spec.from = 0;
        spec.to = n - 1;
        return b;
      },
      maybeSingle: () => {
        spec.single = true;
        return b;
      },
      then: (
        resolve: (v: unknown) => unknown,
        reject: (e: unknown) => unknown,
      ) => request("/read", spec).then(resolve, reject),
    };
    return b;
  },
};
