import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getGovernanceDocument,
  getGovernanceRegister,
} from "@/lib/governance/governance.functions";
import type { GovernanceId } from "@/lib/governance/governanceModel";

export function GovernanceRegister() {
  const [selected, setSelected] = useState<GovernanceId | null>(null);
  const readRegister = useServerFn(getGovernanceRegister);
  const readDocument = useServerFn(getGovernanceDocument);
  const register = useQuery({
    queryKey: ["governance", "register"],
    queryFn: () => readRegister(),
    retry: false,
    gcTime: 0,
  });
  const document = useQuery({
    queryKey: ["governance", "document", selected],
    queryFn: () => {
      if (!selected) throw new Error("Select a document");
      return readDocument({ data: { id: selected } });
    },
    enabled: selected !== null,
    retry: false,
    gcTime: 0,
  });
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <FileText className="h-6 w-6 text-primary" /> Business governance
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Private drafts · Counsel and founder review required · Public policies
          unchanged
        </p>
      </header>
      {register.isPending && <p role="status">Loading private register...</p>}
      {register.isError && (
        <div role="alert">
          <p>Register unavailable. No review status can be confirmed.</p>
          <Button variant="outline" onClick={() => void register.refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      )}
      {!register.isError && register.data && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <nav aria-label="Private governance documents" className="space-y-3">
            {register.data.map((entry) => (
              <article key={entry.id} className="border-b border-border pb-3">
                <Button
                  variant={selected === entry.id ? "secondary" : "ghost"}
                  className="h-auto w-full justify-start whitespace-normal text-left"
                  onClick={() => setSelected(entry.id)}
                  aria-pressed={selected === entry.id}
                >
                  {entry.title}
                </Button>
                <p className="mt-1 text-xs text-muted-foreground">
                  {entry.status} · {entry.reviewedAt}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Owner: {entry.owner}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Evidence: {entry.evidence}
                </p>
                <p className="mt-1 break-all text-xs text-muted-foreground">
                  {entry.source}
                </p>
              </article>
            ))}
          </nav>
          <section aria-label="Selected private draft" className="min-w-0">
            {!selected && (
              <p className="text-muted-foreground">No draft selected.</p>
            )}
            {selected && document.isPending && (
              <p role="status">Loading selected draft...</p>
            )}
            {selected && document.isError && (
              <div role="alert">
                <p>Draft unavailable.</p>
                <Button
                  variant="outline"
                  onClick={() => void document.refetch()}
                >
                  Retry draft
                </Button>
              </div>
            )}
            {selected && !document.isError && document.data && (
              <>
                <h2 className="text-xl font-semibold">{document.data.title}</h2>
                <article className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {document.data.text}
                </article>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
