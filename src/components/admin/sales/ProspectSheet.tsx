import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { STAGES, icpScore, safeWebUrl } from "@/lib/sales/salesModel";
import {
  useSalesClient,
  fieldClass,
  stageLabel,
  useContacts,
  useNotes,
  useProspects,
  useSalesWrite,
  useStageHistory,
  useTasks,
  useDrafts,
} from "./data";

export function ProspectSheet({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const { data: prospects = [] } = useProspects();
  const p = prospects.find((x) => x.id === id) ?? null;
  return (
    <Sheet open={!!p} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto motion-reduce:animate-none sm:max-w-xl">
        {p && <Detail key={p.id} id={p.id} p={p} />}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ id, p }: { id: string; p: import("./data").Prospect }) {
  const supabase = useSalesClient();
  const { data: prospects = [] } = useProspects();
  const { data: contacts = [] } = useContacts();
  const { data: notes = [] } = useNotes();
  const { data: history = [] } = useStageHistory();
  const { data: tasks = [] } = useTasks();
  const { data: drafts = [] } = useDrafts();
  const [f, setF] = useState({
    stage: p.stage,
    next_action: p.next_action ?? "",
    next_action_due: p.next_action_due ?? "",
    estimated:
      p.estimated_value_cents != null
        ? String(p.estimated_value_cents / 100)
        : "",
    site_count: p.site_count != null ? String(p.site_count) : "",
    state: p.state ?? "",
    is_fqhc: p.is_fqhc == null ? "" : String(p.is_fqhc),
    research_notes: p.research_notes ?? "",
    source_url: p.source_url ?? "",
    source_date: p.source_date ?? "",
  });
  useEffect(() => {
    setF((x) => ({ ...x, stage: p.stage }));
  }, [p.stage]);
  const mine = contacts.filter((c) => c.prospect_id === id);
  const score = icpScore({
    state: p.state,
    siteCount: p.site_count,
    isFqhc: p.is_fqhc,
    hasVerifiedDecisionMaker:
      mine.some((c) => c.is_decision_maker && !!c.verified_source_url) || null,
  });

  const save = useSalesWrite(
    async () =>
      supabase
        .from("sales_prospects")
        .update({
          stage: f.stage,
          next_action: f.next_action.trim() || null,
          next_action_due: f.next_action_due || null,
          estimated_value_cents: f.estimated
            ? Math.round(Number(f.estimated) * 100)
            : null,
          site_count: f.site_count ? Number(f.site_count) : null,
          state: f.state.trim().toUpperCase() || null,
          is_fqhc: f.is_fqhc === "" ? null : f.is_fqhc === "true",
          research_notes: f.research_notes.trim() || null,
          source_url: f.source_url.trim() || null,
          source_date: f.source_date || null,
        })
        .eq("id", id),
    "Saved",
  );
  const optOut = useSalesWrite(
    async (on: boolean) =>
      supabase
        .from("sales_prospects")
        .update({
          opted_out_at: on ? new Date().toISOString() : null,
          stage: on ? "lost" : p.stage,
        })
        .eq("id", id),
    "Updated",
  );

  const [note, setNote] = useState("");
  const addNote = useSalesWrite(async () => {
    const { data: u } = await supabase.auth.getUser();
    return supabase.from("sales_notes").insert({
      prospect_id: id,
      body: note.trim(),
      created_by: u.user?.id ?? null,
    });
  }, "Note added");
  const [task, setTask] = useState({ title: "", due: "" });
  const addTask = useSalesWrite(
    async () =>
      supabase.from("sales_tasks").insert({
        prospect_id: id,
        title: task.title.trim(),
        due_date: task.due || null,
      }),
    "Task added",
  );
  const [c, setC] = useState({
    full_name: "",
    title: "",
    email: "",
    linkedin_url: "",
    verified_source_url: "",
    is_decision_maker: false,
  });
  const addContact = useSalesWrite(
    async () =>
      supabase.from("sales_contacts").insert({
        prospect_id: id,
        full_name: c.full_name.trim(),
        title: c.title.trim() || null,
        email: c.email.trim() || null,
        linkedin_url: c.linkedin_url.trim() || null,
        verified_source_url: c.verified_source_url.trim() || null,
        verified_at: c.verified_source_url
          ? new Date().toISOString().slice(0, 10)
          : null,
        is_decision_maker: c.is_decision_maker,
      }),
    "Contact added",
  );
  const contactOptOut = useSalesWrite(
    async (cid: string) =>
      supabase
        .from("sales_contacts")
        .update({ opted_out_at: new Date().toISOString() })
        .eq("id", cid),
    "Marked as opted out",
  );
  const newDraft = useSalesWrite(async () => {
    const { data: u } = await supabase.auth.getUser();
    return supabase.from("sales_outreach_drafts").insert({
      prospect_id: id,
      contact_id: mine[0]?.id ?? null,
      body: "Write your message here.",
      created_by: u.user?.id ?? null,
    });
  }, "Draft created. Edit it in the Outreach tab.");

  const set =
    (k: keyof typeof f) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-6">
      <SheetHeader>
        <SheetTitle>{p.name}</SheetTitle>
        <SheetDescription>
          Fit score {score.score}/100
          {score.unknowns.length
            ? `. Unknown: ${score.unknowns.join(", ")}`
            : ""}
          {p.opted_out_at ? ". Opted out." : ""}
        </SheetDescription>
      </SheetHeader>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Details">
        <div>
          <Label htmlFor="d-stage">Stage</Label>
          <select
            id="d-stage"
            className={fieldClass}
            value={f.stage}
            onChange={set("stage")}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="d-est">Estimated annual value ($)</Label>
          <Input
            id="d-est"
            type="number"
            min={0}
            value={f.estimated}
            onChange={set("estimated")}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="d-next">Next action</Label>
          <Input
            id="d-next"
            value={f.next_action}
            onChange={set("next_action")}
          />
        </div>
        <div>
          <Label htmlFor="d-due">Due</Label>
          <Input
            id="d-due"
            type="date"
            value={f.next_action_due}
            onChange={set("next_action_due")}
          />
        </div>
        <div>
          <Label htmlFor="d-state">State</Label>
          <Input
            id="d-state"
            maxLength={2}
            value={f.state}
            onChange={set("state")}
          />
        </div>
        <div>
          <Label htmlFor="d-sites">Sites</Label>
          <Input
            id="d-sites"
            type="number"
            min={0}
            value={f.site_count}
            onChange={set("site_count")}
          />
        </div>
        <div>
          <Label htmlFor="d-fqhc">FQHC?</Label>
          <select
            id="d-fqhc"
            className={fieldClass}
            value={f.is_fqhc}
            onChange={set("is_fqhc")}
          >
            <option value="">Unknown</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </div>
        <div>
          <Label htmlFor="d-src">Source link</Label>
          <Input
            id="d-src"
            type="url"
            value={f.source_url}
            onChange={set("source_url")}
          />
        </div>
        <div>
          <Label htmlFor="d-srcd">Source date</Label>
          <Input
            id="d-srcd"
            type="date"
            value={f.source_date}
            onChange={set("source_date")}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="d-notes">Research notes</Label>
          <textarea
            id="d-notes"
            className={`${fieldClass} h-24 py-2`}
            value={f.research_notes}
            onChange={set("research_notes")}
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button
            onClick={() => save.mutate(undefined)}
            disabled={save.isPending}
          >
            Save details
          </Button>
          <Button
            variant="outline"
            onClick={() => optOut.mutate(!p.opted_out_at)}
          >
            {p.opted_out_at ? "Clear opt-out" : "Mark opted out"}
          </Button>
          <Button
            variant="outline"
            onClick={() => newDraft.mutate(undefined)}
            disabled={!!p.opted_out_at}
          >
            New outreach draft
          </Button>
        </div>
      </section>

      <section aria-label="Decision makers" className="space-y-2">
        <h3 className="font-semibold">Decision makers</h3>
        {!mine.length && (
          <p className="text-sm text-muted-foreground">
            No contacts yet. Only add people from a public source you can link
            to.
          </p>
        )}
        {mine.map((m) => (
          <div key={m.id} className="rounded-md border p-2 text-sm">
            <div className="font-medium">
              {m.full_name}
              {m.is_decision_maker && (
                <Badge className="ml-2" variant="secondary">
                  Decision maker
                </Badge>
              )}
              {m.opted_out_at && (
                <Badge className="ml-2" variant="destructive">
                  Opted out
                </Badge>
              )}
            </div>
            <div className="text-muted-foreground">
              {[m.title, m.email].filter(Boolean).join(" · ")}
            </div>
            {safeWebUrl(m.verified_source_url) ? (
              <a
                className="text-xs text-primary underline"
                href={safeWebUrl(m.verified_source_url) ?? "#"}
                target="_blank"
                rel="noreferrer"
              >
                Verified source ({m.verified_at})
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">
                Not verified
              </span>
            )}
            {!m.opted_out_at && (
              <Button
                size="sm"
                variant="ghost"
                className="ml-2"
                onClick={() => contactOptOut.mutate(m.id)}
              >
                Opted out
              </Button>
            )}
          </div>
        ))}
        <form
          className="grid gap-2 rounded-md border p-2 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (c.full_name.trim())
              addContact.mutate(undefined, {
                onSuccess: () =>
                  setC({
                    full_name: "",
                    title: "",
                    email: "",
                    linkedin_url: "",
                    verified_source_url: "",
                    is_decision_maker: false,
                  }),
              });
          }}
        >
          <Input
            aria-label="Contact name"
            placeholder="Name"
            value={c.full_name}
            onChange={(e) => setC({ ...c, full_name: e.target.value })}
          />
          <Input
            aria-label="Contact title"
            placeholder="Title"
            value={c.title}
            onChange={(e) => setC({ ...c, title: e.target.value })}
          />
          <Input
            aria-label="Contact email"
            placeholder="Work email"
            type="email"
            value={c.email}
            onChange={(e) => setC({ ...c, email: e.target.value })}
          />
          <Input
            aria-label="Verified source link"
            placeholder="Verified source link"
            type="url"
            value={c.verified_source_url}
            onChange={(e) =>
              setC({ ...c, verified_source_url: e.target.value })
            }
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={c.is_decision_maker}
              onChange={(e) =>
                setC({ ...c, is_decision_maker: e.target.checked })
              }
            />
            Decision maker
          </label>
          <Button type="submit" size="sm" variant="outline">
            Add contact
          </Button>
        </form>
      </section>

      <section aria-label="Tasks" className="space-y-2">
        <h3 className="font-semibold">Tasks</h3>
        {tasks
          .filter((t) => t.prospect_id === id)
          .map((t) => (
            <div key={t.id} className="text-sm">
              {t.done_at ? "✓ " : "• "}
              {t.title}
              {t.due_date ? ` (due ${t.due_date})` : ""}
            </div>
          ))}
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (task.title.trim())
              addTask.mutate(undefined, {
                onSuccess: () => setTask({ title: "", due: "" }),
              });
          }}
        >
          <Input
            aria-label="Task"
            placeholder="New task"
            value={task.title}
            onChange={(e) => setTask({ ...task, title: e.target.value })}
          />
          <Input
            aria-label="Task due date"
            type="date"
            className="w-40"
            value={task.due}
            onChange={(e) => setTask({ ...task, due: e.target.value })}
          />
          <Button type="submit" size="sm" variant="outline">
            Add
          </Button>
        </form>
      </section>

      <section aria-label="Notes" className="space-y-2">
        <h3 className="font-semibold">Notes</h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim())
              addNote.mutate(undefined, { onSuccess: () => setNote("") });
          }}
        >
          <Input
            aria-label="New note"
            placeholder="Add a note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button type="submit" size="sm" variant="outline">
            Add
          </Button>
        </form>
        {notes
          .filter((n) => n.prospect_id === id)
          .map((n) => (
            <div key={n.id} className="rounded-md bg-muted/40 p-2 text-sm">
              <div className="text-xs text-muted-foreground">
                {new Date(n.created_at).toLocaleString()}
              </div>
              {n.body}
            </div>
          ))}
      </section>

      <section aria-label="Stage history" className="space-y-1">
        <h3 className="font-semibold">Stage history</h3>
        {history
          .filter((h) => h.prospect_id === id)
          .map((h) => (
            <div key={h.id} className="text-sm text-muted-foreground">
              {new Date(h.changed_at).toLocaleDateString()}:{" "}
              {h.from_stage ? `${stageLabel(h.from_stage)} → ` : ""}
              {stageLabel(h.to_stage)}
            </div>
          ))}
        <p className="text-xs text-muted-foreground">
          {drafts.filter((d) => d.prospect_id === id).length} outreach draft(s)
        </p>
      </section>
    </div>
  );
}
