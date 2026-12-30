import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useMemo } from "react";
import { createSalesClient } from "@/lib/sales/salesClient";
import {
  getSalesAccounts,
  getOutreachStatus,
  getSalesInbound,
  mutateSales,
} from "@/lib/sales/sales.functions";
import { mergeSettings, type SalesSettings } from "@/lib/sales/salesModel";

type T = Database["public"]["Tables"];
export type Prospect = T["sales_prospects"]["Row"];
export type Contact = T["sales_contacts"]["Row"];
export type Note = T["sales_notes"]["Row"];
export type StageEvent = T["sales_stage_history"]["Row"];
export type SalesTask = T["sales_tasks"]["Row"];
export type Draft = T["sales_outreach_drafts"]["Row"];
export type Suppression = T["sales_suppressions"]["Row"];

export const KEY = ["sales"] as const;

function rows<R>(table: keyof T, order = "created_at") {
  return async () => {
    const all: R[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .order(order, { ascending: false })
        .order("id")
        .range(from, from + 499);
      if (error) throw new Error(error.message);
      all.push(...((data ?? []) as unknown as R[]));
      if ((data?.length ?? 0) < 500) return all;
      if (all.length >= 50000)
        throw new Error(
          "Too many Sales records to load safely. Narrow the query before continuing.",
        );
    }
  };
}

export const useProspects = () =>
  useQuery({
    queryKey: [...KEY, "prospects"],
    queryFn: rows<Prospect>("sales_prospects", "updated_at"),
  });
export const useContacts = () =>
  useQuery({
    queryKey: [...KEY, "contacts"],
    queryFn: rows<Contact>("sales_contacts"),
  });
export const useNotes = () =>
  useQuery({ queryKey: [...KEY, "notes"], queryFn: rows<Note>("sales_notes") });
export const useStageHistory = () =>
  useQuery({
    queryKey: [...KEY, "history"],
    queryFn: rows<StageEvent>("sales_stage_history", "changed_at"),
  });
export const useTasks = () =>
  useQuery({
    queryKey: [...KEY, "tasks"],
    queryFn: rows<SalesTask>("sales_tasks"),
  });
export const useDrafts = () =>
  useQuery({
    queryKey: [...KEY, "drafts"],
    queryFn: rows<Draft>("sales_outreach_drafts", "updated_at"),
  });
export const useSuppressions = () =>
  useQuery({
    queryKey: [...KEY, "suppressions"],
    queryFn: rows<Suppression>("sales_suppressions"),
  });

export function useSettings() {
  return useQuery({
    queryKey: [...KEY, "settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales_settings")
        .select("value")
        .eq("key", "main")
        .maybeSingle();
      if (error) throw new Error(error.message);
      return mergeSettings(
        (data?.value ?? null) as Partial<SalesSettings> | null,
      );
    },
  });
}

export function useInbound() {
  const fn = useServerFn(getSalesInbound);
  return useQuery({ queryKey: [...KEY, "inbound"], queryFn: () => fn() });
}
export function useOutreachStatus() {
  const fn = useServerFn(getOutreachStatus);
  return useQuery({
    queryKey: [...KEY, "outreach-status"],
    queryFn: () => fn(),
  });
}
export function useAccounts() {
  const fn = useServerFn(getSalesAccounts);
  return useQuery({ queryKey: [...KEY, "accounts"], queryFn: () => fn() });
}

/** Runs a write against a founder-only table, then refreshes every sales list. */
export function useSalesWrite<V>(
  write: (v: V) => PromiseLike<{ error: { message: string } | null }>,
  success?: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: V) => {
      const { error } = await write(v);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: KEY });
      if (success) toast.success(success);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function downloadCsv(name: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export const fieldClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
export const usd = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
export const stageLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function useSalesClient() {
  const call = useServerFn(mutateSales);
  return useMemo(() => createSalesClient(supabase, call), [call]);
}
