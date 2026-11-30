import { KPI_STATUS_LEGEND } from "../kpi-rules.format";

export function KpiStatusLegend() {
  return (
    <section aria-labelledby="kpi-semantic-legend" className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="mb-3 space-y-1">
        <h2 id="kpi-semantic-legend" className="font-semibold">Significado de los estados</h2>
        <p className="text-sm text-muted-foreground">El color siempre se acompaña de una etiqueta y una explicación.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {KPI_STATUS_LEGEND.map(({ status, label, description, className }) => (
          <li key={status} className={`flex min-h-24 flex-col justify-center gap-2 rounded-lg border p-3 ${className}`}>
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-xs leading-5 text-white/95">{description}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
