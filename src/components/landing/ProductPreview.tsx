// Homepage hero preview of the PDSA Lab board. Column names and colors mirror
// the real board in src/pages/PDSALab.tsx. All values are illustrative.

const COLUMNS = [
  {
    label: "Plan",
    tone: "bg-primary/10 text-primary",
    edge: "border-l-primary",
    cards: [{ code: "CMS124", title: "Same-day Pap scheduling", owner: "Nurse Manager" }],
  },
  {
    label: "Do",
    tone: "bg-info/10 text-info",
    edge: "border-l-info",
    cards: [
      { code: "CMS165", title: "Recheck BP before checkout", owner: "MA Team Lead" },
      { code: "CMS122", title: "A1c standing orders", owner: "Care Coordinator" },
    ],
  },
  {
    label: "Study",
    tone: "bg-warning/10 text-warning",
    edge: "border-l-warning",
    cards: [{ code: "CMS130", title: "FIT kit pre-ordering", owner: "MA Team Lead" }],
  },
  {
    label: "Act",
    tone: "bg-accent/10 text-accent",
    edge: "border-l-accent",
    cards: [{ code: "CMS2", title: "Depression screen at rooming", owner: "QI Director" }],
  },
] as const;

export function ProductPreview() {
  return (
    <figure className="rounded-xl border border-border bg-card shadow-lg overflow-hidden text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <p className="text-sm font-semibold text-foreground">PDSA Lab</p>
        <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground">
          Illustrative example, not customer data
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3">
        {COLUMNS.map((col) => (
          <div key={col.label} className="min-w-0 space-y-2">
            <p className={`rounded-md px-2 py-1 text-xs font-semibold ${col.tone}`}>
              {col.label} <span className="font-normal">({col.cards.length})</span>
            </p>
            {col.cards.map((c) => (
              <div
                key={c.title}
                className={`rounded-md border border-border border-l-4 ${col.edge} bg-background px-2 py-1.5`}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{c.code}</p>
                <p className="text-xs font-medium leading-snug text-foreground">{c.title}</p>
                <p className="text-[11px] text-muted-foreground">{c.owner}</p>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="border-t border-border px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-xs font-semibold text-foreground">CMS130 Colorectal screening, monthly rate</p>
          <p className="text-xs text-muted-foreground">
            Baseline 41% <span aria-hidden="true">→</span>
            <span className="sr-only">to</span> <span className="font-semibold text-foreground">46%</span>
          </p>
        </div>
        <svg
          viewBox="0 0 300 70"
          className="w-full h-16"
          role="img"
          aria-label="Run chart: the monthly rate holds near the baseline, then rises after the change starts"
        >
          <line x1="0" y1="46" x2="300" y2="46" className="stroke-muted-foreground" strokeDasharray="4 4" strokeWidth="1" />
          <line x1="190" y1="4" x2="190" y2="66" className="stroke-border" strokeWidth="1" />
          <polyline
            fill="none"
            className="stroke-primary"
            strokeWidth="2.5"
            strokeLinejoin="round"
            points="10,50 50,46 90,52 130,47 170,49 210,34 250,27 290,22"
          />
          {[10, 50, 90, 130, 170, 210, 250, 290].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={[50, 46, 52, 47, 49, 34, 27, 22][i] ?? 0}
              r="2.5"
              className="fill-primary"
            />
          ))}
        </svg>
        <p className="text-[11px] text-muted-foreground">Dashed line: baseline. Vertical line: change started.</p>
      </div>
      <figcaption className="sr-only">
        Example of the MeasureWise PDSA Lab board with cycles in Plan, Do, Study and Act, and a run chart for one measure.
      </figcaption>
    </figure>
  );
}
