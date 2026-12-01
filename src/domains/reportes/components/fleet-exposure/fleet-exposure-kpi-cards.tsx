import { Activity, UsersRound, type LucideIcon } from "lucide-react";

import { formatKpiValue, semanticStatus } from "@/domains/kpi-rules";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { DriverDelayReport, FleetFailureReport, KpiEvaluation } from "../../types/fleet-exposure.types";

const integerFormat = new Intl.NumberFormat("es-BO");

function formatValue(value: number | null, unit: "per_100_vehicle_days" | "percentage"): string {
  if (value === null) return "N/D";
  return formatKpiValue(value, unit === "percentage" ? "percent" : unit);
}

function reasonLabel(reason: string | null, detail: string | null): string | undefined {
  if (detail) return detail;
  if (reason === "sample_below_minimum") return "La muestra no alcanza el mínimo configurado para evaluar.";
  return undefined;
}

function EvaluationBadge({ evaluation }: { evaluation: KpiEvaluation }) {
  const status = semanticStatus(evaluation.status);
  return <Badge className={status.className}>{evaluation.label || status.label}</Badge>;
}

function KpiExposureCard({
  title,
  description,
  icon: Icon,
  value,
  unit,
  evaluation,
  sampleLabel,
  supportingValues,
  nd,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  value: number | null;
  unit: "per_100_vehicle_days" | "percentage";
  evaluation: KpiEvaluation;
  sampleLabel: string;
  supportingValues: { label: string; value: number }[];
  nd: string | null;
}) {
  const noDataDescription = nd === "no_operating_days"
    ? "No hubo jornadas de vehículo en el período seleccionado."
    : nd === "no_opportunities"
      ? "No hubo oportunidades ejecutables en el período seleccionado."
      : reasonLabel(evaluation.reason, evaluation.detail);

  return (
    <Card className="relative overflow-hidden border-border/80 shadow-sm transition-shadow hover:shadow-md">
      <div className="absolute inset-x-0 top-0 h-1 bg-primary/70" aria-hidden />
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div className="space-y-1.5">
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatValue(value, unit)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{sampleLabel}</p>
          </div>
          <EvaluationBadge evaluation={evaluation} />
        </div>

        {noDataDescription && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">{noDataDescription}</p>
        )}

        <dl className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-3">
          {supportingValues.map(({ label, value: count }) => (
            <div key={label} className="space-y-1">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">{integerFormat.format(count)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

export function FleetExposureKpiCards({
  averias,
  retrasos,
}: {
  averias: FleetFailureReport;
  retrasos: DriverDelayReport;
}) {
  return (
    <section aria-label="Indicadores de flota y repartidores" className="grid gap-4 xl:grid-cols-2">
      <KpiExposureCard
        title="Averías durante la operación"
        description="Fallas mecánicas por cada 100 jornadas-vehículo operadas."
        icon={Activity}
        value={averias.value}
        unit={averias.unit}
        evaluation={averias.evaluation}
        sampleLabel={`${integerFormat.format(averias.vehicleDays)} jornadas-vehículo · ${integerFormat.format(averias.vehicles)} vehículos`}
        supportingValues={[
          { label: "Averías contabilizadas", value: averias.failures },
          { label: "Jornadas reconstruidas", value: averias.reconstructedDays },
        ]}
        nd={averias.nd}
      />
      <KpiExposureCard
        title="Retrasos atribuibles al repartidor"
        description="Oportunidades vencidas con una causa confirmada bajo su control."
        icon={UsersRound}
        value={retrasos.value}
        unit={retrasos.unit}
        evaluation={retrasos.evaluation}
        sampleLabel={`${integerFormat.format(retrasos.opportunities)} oportunidades ejecutables · muestra del período`}
        supportingValues={[
          { label: "Retrasos totales", value: retrasos.late },
          { label: "Atribuidos", value: retrasos.attributable },
          { label: "Retrasos sin causa", value: retrasos.unattributed },
        ]}
        nd={retrasos.nd}
      />
    </section>
  );
}
