import { useId, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@/lib/router-compat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { capturePublicLead } from "@/lib/readiness/leadCapture.functions";
import { HRSA_CHECKLIST, type HRSA_GUIDES } from "@/lib/readiness/leadCapture";

export function HrsaChecklistCallout({
  source,
}: {
  source: (typeof HRSA_GUIDES)[number];
}) {
  const id = useId();
  const [email, setEmail] = useState("");
  const save = useServerFn(capturePublicLead);
  const mutation = useMutation({ mutationFn: save });
  return (
    <aside
      aria-label="Free QI/QA checklist"
      className="mt-8 rounded-xl border border-primary/20 bg-primary/5 p-6"
    >
      <h2 className="text-lg font-semibold">
        Get the QI/QA preparation checklist
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        A short checklist based on these HRSA guides. Enter your email to unlock
        it here, then print or save it. No account needed.
      </p>
      {mutation.isSuccess ? (
        <div role="status" className="mt-4">
          <p className="font-medium">Your checklist is ready.</p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
            {HRSA_CHECKLIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Preparation aid, not an HRSA-issued checklist or a compliance
            determination. Verify current HRSA guidance. Do not send patient
            records or patient-identifying information to MeasureWise.
          </p>
          <p className="mt-2 text-sm">
            <Link
              to="/resources/hrsa-osv-qi-qa-documents"
              className="underline"
            >
              Review the guide and official sources
            </Link>
          </p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => {
              const text = `MeasureWise QI/QA preparation checklist\n\n${HRSA_CHECKLIST.map((s) => `[ ] ${s}`).join("\n")}\n\nPreparation aid, not an HRSA-issued form. Verify current HRSA guidance. Keep patient records in your secure systems.\nhttps://measurewise.org/resources/hrsa-osv-qi-qa-documents`;
              const url = URL.createObjectURL(
                new Blob([text], { type: "text/plain" }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "MeasureWise-QI-QA-preparation-checklist.txt";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Save checklist
          </Button>
          <Button
            className="ml-2 mt-4"
            variant="outline"
            onClick={() => window.print()}
          >
            Print
          </Button>
        </div>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({ data: { email, source } });
          }}
        >
          <Label htmlFor={id}>Work email</Label>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Input
              id={id}
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourhealthcenter.org"
            />
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : "Get the checklist"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            By requesting the checklist, you agree Jessica may contact you about
            MeasureWise. No automatic marketing enrollment.
          </p>
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              We couldn't save your email. Please try again.
            </p>
          )}
        </form>
      )}
    </aside>
  );
}
