import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/integrations/supabase/types";
import { FOUNDER } from "../salesDbFixture";
export interface QuerySpec {
  table: string;
  operation?: string;
  values?: Record<string, unknown>[] | Record<string, unknown>;
  filters?: { column: string; value: unknown; kind?: string }[];
  order?: { column: string; ascending: boolean }[];
  from?: number;
  to?: number;
  single?: boolean;
  onConflict?: string;
}
const identifier = (v: string) => {
  if (!/^[a-z_]+$/.test(v)) throw new Error("Invalid test SQL identifier");
  return '"' + v + '"';
};
export async function execute(db: PGlite, spec: QuerySpec) {
  const params: unknown[] = [];
  const bind = (v: unknown) => {
    params.push(
      v && typeof v === "object" && !(v instanceof Date)
        ? JSON.stringify(v)
        : v,
    );
    return "$" + params.length;
  };
  const table = "public." + identifier(spec.table);
  const where = (spec.filters ?? [])
    .map((f) =>
      f.kind === "is" && f.value === null
        ? `${identifier(f.column)} IS NULL`
        : f.kind === "in"
          ? `${identifier(f.column)} IN (${(f.value as unknown[]).map(bind).join(",") || "NULL"})`
          : f.kind === "ilike"
            ? `${identifier(f.column)} ILIKE ${bind(f.value)}`
            : `${identifier(f.column)}=${bind(f.value)}`,
    )
    .join(" AND ");
  let sql = "";
  if (spec.operation === "insert" || spec.operation === "upsert") {
    const rows = Array.isArray(spec.values) ? spec.values : [spec.values ?? {}];
    const keys = Object.keys(rows[0] ?? {});
    sql = `INSERT INTO ${table} (${keys.map(identifier).join(",")}) VALUES ${rows.map((r) => "(" + keys.map((k) => bind(r[k] ?? null)).join(",") + ")").join(",")}`;
    if (spec.operation === "upsert")
      sql += ` ON CONFLICT (${(spec.onConflict ?? "id").split(",").map(identifier).join(",")}) DO UPDATE SET ${keys.map((k) => `${identifier(k)}=EXCLUDED.${identifier(k)}`).join(",")}`;
    sql += " RETURNING *";
  } else if (spec.operation === "update") {
    const values = Array.isArray(spec.values)
      ? (spec.values[0] ?? {})
      : (spec.values ?? {});
    sql = `UPDATE ${table} SET ${Object.entries(values)
      .map(([k, v]) => `${identifier(k)}=${bind(v)}`)
      .join(",")} WHERE ${where || "false"} RETURNING *`;
  } else if (spec.operation === "delete")
    sql = `DELETE FROM ${table} WHERE ${where || "false"} RETURNING *`;
  else {
    sql = `SELECT * FROM ${table}${where ? " WHERE " + where : ""}`;
    if (spec.order?.length)
      sql +=
        " ORDER BY " +
        spec.order
          .map((o) => identifier(o.column) + (o.ascending ? " ASC" : " DESC"))
          .join(",");
    if (spec.to !== undefined)
      sql += ` LIMIT ${Math.max(0, spec.to - (spec.from ?? 0) + 1)} OFFSET ${spec.from ?? 0}`;
  }
  try {
    const result = await db.query<Record<string, unknown>>(sql, params);
    const dateOnly = new Set([
      "source_date",
      "verified_at",
      "due_date",
      "next_action_due",
    ]);
    const rows = result.rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
          key,
          value instanceof Date
            ? dateOnly.has(key)
              ? value.toISOString().slice(0, 10)
              : value.toISOString()
            : value,
        ]),
      ),
    );
    return { data: spec.single ? (rows[0] ?? null) : rows, error: null };
  } catch (e) {
    return {
      data: null,
      error: { message: e instanceof Error ? e.message : String(e) },
    };
  }
}
export function sqlClient(db: PGlite): SupabaseClient<Database> {
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: FOUNDER } }, error: null }),
      admin: { listUsers: async () => ({ data: { users: [] }, error: null }) },
    },
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name === "is_founder_admin")
        return { data: args["_user_id"] === FOUNDER, error: null };
      try {
        const result = await db.query<{ id: string }>(
          "SELECT public.sales_promote_inbound($1,$2) AS id",
          [args["p_source"], args["p_source_id"]],
        );
        return { data: result.rows[0]?.id, error: null };
      } catch (e) {
        return { data: null, error: { message: String(e) } };
      }
    },
    from: (table: string) => {
      const spec: QuerySpec = { table, filters: [], order: [] };
      const b = {
        select: () => b,
        insert: (values: QuerySpec["values"]) => {
          spec.operation = "insert";
          spec.values = values;
          return b;
        },
        update: (values: QuerySpec["values"]) => {
          spec.operation = "update";
          spec.values = values;
          return b;
        },
        upsert: (
          values: QuerySpec["values"],
          options?: { onConflict?: string },
        ) => {
          spec.operation = "upsert";
          spec.values = values;
          spec.onConflict = options?.onConflict;
          return b;
        },
        delete: () => {
          spec.operation = "delete";
          return b;
        },
        eq: (column: string, value: unknown) => {
          spec.filters?.push({ column, value });
          return b;
        },
        ilike: (column: string, value: unknown) => {
          spec.filters?.push({ column, value, kind: "ilike" });
          return b;
        },
        is: (column: string, value: unknown) => {
          spec.filters?.push({ column, value, kind: "is" });
          return b;
        },
        in: (column: string, value: unknown) => {
          spec.filters?.push({ column, value, kind: "in" });
          return b;
        },
        order: (column: string, options?: { ascending?: boolean }) => {
          spec.order?.push({ column, ascending: options?.ascending ?? true });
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
        single: () => {
          spec.single = true;
          return b;
        },
        maybeSingle: () => {
          spec.single = true;
          return b;
        },
        then: (
          resolve: (r: unknown) => unknown,
          reject: (e: unknown) => unknown,
        ) => execute(db, spec).then(resolve, reject),
      };
      return b;
    },
  } as unknown as SupabaseClient<Database>;
}
