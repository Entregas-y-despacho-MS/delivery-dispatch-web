import { Activity, UsersRound, type LucideIcon } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatKpiDate, formatKpiValue } from "@/domains/kpi-rules";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { DriverDelayReport, FleetFailureReport } from "../../types/fleet-exposure.types";

function shortDate(value: string): string {
  const [, month, day] = value.split("-");
  return month && day ? `${day}/${month}` : value;
}

function TrendCard({
  title,
  description,
  icon: Icon,
  data,
  unit,
  valueLabel,
  numeratorLabel,
  sampleLabel,
  secondaryCountLabel,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  data: { period: string; value: number | null; numerator: number; sample: number; secondaryCount?: number }[];
  unit: "per_100_vehicle_days" | "percentage";
  valueLabel: string;
  numeratorLabel: string;
  sampleLabel: string;
  secondaryCountLabel?: string;
}) {
  const validPoints = data.filter((point) => point.value !== null);
  const valueUnit = unit === "percentage" ? "percent" : unit;

  return (
    <Card className="min-w-0 border-border/80 shadow-sm">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="space-y-1">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {validPoints.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Sin datos diarios para graficar en esta semana.
          </p>
        ) : (
          <figure aria-label={`${title}, tendencia diaria`}>
            <div className="h-64 w-full" role="img" aria-label={`Gráfico de ${title} entre ${formatKpiDate(data[0]?.period)} y ${formatKpiDate(data.at(-1)?.period)}. Consulta la tabla accesible debajo para los valores.`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="period"
                    tickFormatter={shortDate}
                    tick={{ fontSize: 12 }}
                    minTickGap={18}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    width={64}
                    tickFormatter={(value: number) => formatKpiValue(value, valueUnit)}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals
                  />
                  <Tooltip
                    labelFormatter={(label) => formatKpiDate(String(label))}
                    formatter={(value) => [typeof value === "number" ? formatKpiValue(value, valueUnit) : "N/D", valueLabel]}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    name={valueLabel}
                    stroke="var(--chart-2)"
                    strokeWidth={2.5}
                    dot={{ r: 3, strokeWidth: 1 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="sr-only">{description} Cada gráfico conserva su propia escala y unidad.</figcaption>
            <div className="mt-4 overflow-x-auto rounded-lg border">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">Valores diarios de {title}</caption>
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Día</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{numeratorLabel}</th>
                    {secondaryCountLabel && <th scope="col" className="px-3 py-2 text-right font-medium">{secondaryCountLabel}</th>}
                    <th scope="col" className="px-3 py-2 text-right font-medium">{sampleLabel}</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">{valueLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((point) => (
                    <tr key={point.period} className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">{formatKpiDate(point.period)}</th>
                      <td className="px-3 py-2 text-right tabular-nums">{point.numerator}</td>
                      {secondaryCountLabel && <td className="px-3 py-2 text-right tabular-nums">{point.secondaryCount ?? 0}</td>}
                      <td className="px-3 py-2 text-right tabular-nums">{point.sample}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {point.value === null ? "N/D" : formatKpiValue(point.value, valueUnit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </figure>
        )}
      </CardContent>
    </Card>
  );
}

export function FleetExposureTrends({
  averias,
  retrasos,
}: {
  averias: FleetFailureReport;
  retrasos: DriverDelayReport;
}) {
  const failureData = averias.trend.map(({ period, value, failures, vehicleDays }) => ({
    period,
    value,
    numerator: failures,
    sample: vehicleDays,
  }));
  const delayData = retrasos.trend.map(({ period, value, attributable, opportunities, late }) => ({
    period,
    value,
    numerator: attributable,
    sample: opportunities,
    secondaryCount: late,
  }));

  return (
    <section aria-label="Tendencias comparables de los KPI" className="grid min-w-0 gap-4 xl:grid-cols-2">
      <p className="text-sm text-muted-foreground xl:col-span-2">
        Ambos gráficos usan los mismos días. Cada uno conserva su propia unidad y escala; sus tasas no se comparan como un solo indicador.
      </p>
      <TrendCard
        title="Tendencia de averías"
        description="Fallas válidas por cada 100 jornadas-vehículo. Se excluyen mantenimiento rutinario, accidentes y registros anulados."
        icon={Activity}
        data={failureData}
        unit={averias.unit}
        valueLabel="Averías / 100 jornadas-vehículo"
        numeratorLabel="Averías válidas"
        sampleLabel="Jornadas-vehículo"
      />
      <TrendCard
        title="Tendencia de retrasos atribuibles"
        description="Retrasos confirmados bajo control del repartidor por cada 100 oportunidades ejecutables."
        icon={UsersRound}
        data={delayData}
        unit={retrasos.unit}
        valueLabel="Retrasos atribuibles (%)"
        numeratorLabel="Atribuidos"
        sampleLabel="Oportunidades"
        secondaryCountLabel="Retrasos totales"
      />
    </section>
  );
}
