import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { SalesMutation } from "./salesValidation";

type Result = { data: unknown; error: { message: string } | null };
type Call = (input: { data: SalesMutation }) => Promise<Result>;
/** A Sales-only lazy write adapter. No write executes in the browser Data API. */
export function createSalesClient(
  base: SupabaseClient<Database>,
  call: Call,
): SupabaseClient<Database> {
  return new Proxy(base, {
    get(target, key) {
      if (key !== "from") return Reflect.get(target, key);
      return (table: SalesMutation["table"]) => {
        const read = target.from(table);
        return new Proxy(read, {
          get(query, method) {
            if (
              !["insert", "update", "upsert", "delete"].includes(String(method))
            )
              return Reflect.get(query, method);
            return (values?: unknown) => {
              const filters: SalesMutation["filters"] = [];
              let single = false;
              const builder = {
                eq(
                  column: SalesMutation["filters"][number]["column"],
                  value: string | number,
                ) {
                  filters.push({ column, value });
                  return builder;
                },
                select() {
                  return builder;
                },
                single() {
                  single = true;
                  return builder;
                },
                then(
                  resolve: (v: Result) => unknown,
                  reject: (e: unknown) => unknown,
                ) {
                  return call({
                    data: {
                      table,
                      operation: method as SalesMutation["operation"],
                      values: values ?? null,
                      filters,
                    },
                  }).then(
                    (r) =>
                      resolve({
                        ...r,
                        data:
                          single && Array.isArray(r.data)
                            ? (r.data[0] ?? null)
                            : r.data,
                      }),
                    reject,
                  );
                },
              };
              return builder;
            };
          },
        });
      };
    },
  });
}
