import { useState } from "react";
import { ChevronDown, ChevronRight, TriangleAlert } from "lucide-react";

import { formatKpiDateTime, formatKpiValue, semanticStatus } from "@/domains/kpi-rules";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { PaginationControls } from "@/shared/components/common/pagination-controls";
import { etiquetaEstadoMantenimiento, explicacionEvaluacion, muestraBaja } from "../../fleet-exposure.format";
import type { ExposurePagination, FleetFailureEvent, FleetVehicle } from "../../types/fleet-exposure.types";
import { useVehicleFailureEvents } from "../../hooks/use-fleet-exposure-dashboard";

function severityLabel(value: string): string {
  if (value === "critical") return "Crítica";
  if (value === "moderate") return "Moderada";
  if (value === "minor") return "Leve";
  return value;
}

function classificationLabel(value: string): string {
  if (value === "mechanical_breakdown") return "Avería mecánica";
  if (value === "accident") return "Accidente";
  if (value === "routine_maintenance") return "Mantenimiento rutinario";
  return value;
}

function FailureEventList({
  vehicleId,
  plate,
  from,
  to,
}: {
  vehicleId: number;
  plate: string;
  from: string;
  to: string;
}) {
  const [page, setPage] = useState(1);
  const query = useVehicleFailureEvents(vehicleId, { from, to, page, limit: 5 }, true);
  const pagination = query.data?.meta;

  if (query.isPending && !query.data) {
    return <p className="py-3 text-sm text-muted-foreground" role="status">Cargando eventos de {plate}…</p>;
  }

  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" role="alert">
        <span>No se cargó el historial de {plate}.</span>
        <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );
  }

  if (!query.data || query.data.data.length === 0) {
    return <p className="py-3 text-sm text-muted-foreground">No hay registros para esta placa durante el período seleccionado.</p>;
  }

  return (
    <div className="space-y-3 py-2">
      <p className="text-xs text-muted-foreground">
        Historial completo de la placa dentro de la semana, de todas las clasificaciones. El servicio no recibe filtro de turno para eventos; el turno sí filtra los indicadores y la lista de placas.
        La columna “En la tasa” distingue las averías válidas de los registros excluidos.
      </p>
      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ocurrió</TableHead>
              <TableHead>Registro</TableHead>
              <TableHead>Clasificación</TableHead>
              <TableHead>Severidad</TableHead>
              <TableHead>En la tasa</TableHead>
              <TableHead>Mantenimiento</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.data.map((event) => <FailureEventRow key={event.failureId} event={event} />)}
          </TableBody>
        </Table>
      </div>
      {pagination && (
        <PaginationControls
          page={page}
          totalPages={pagination.pages}
          total={pagination.total}
          onPageChange={setPage}
          busy={query.isFetching}
        />
      )}
    </div>
  );
}

function FailureEventRow({ event }: { event: FleetFailureEvent }) {
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{formatKpiDateTime(event.occurredAt)}</TableCell>
      <TableCell className="whitespace-nowrap">{formatKpiDateTime(event.reportedAt)}</TableCell>
      <TableCell>{classificationLabel(event.classification)}</TableCell>
      <TableCell>{severityLabel(event.severity)}</TableCell>
      <TableCell>
        <Badge variant={event.countsAsFailure ? "default" : "outline"}>
          {event.countsAsFailure ? "Sí" : "Excluido"}
        </Badge>
      </TableCell>
      <TableCell>{event.vehicleMaintenanceId === null ? "—" : etiquetaEstadoMantenimiento(event.maintenanceStatus)}</TableCell>
    </TableRow>
  );
}

function VehicleFailureRow({
  vehicle,
  open,
  from,
  to,
  onToggle,
}: {
  vehicle: FleetVehicle;
  open: boolean;
  from: string;
  to: string;
  onToggle: () => void;
}) {
  const status = semanticStatus(vehicle.evaluation.status);
  const explicacion = explicacionEvaluacion(vehicle.evaluation);

  return (
    <>
      <TableRow>
        <TableCell>
          <div className="flex min-w-44 items-center gap-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label={`${open ? "Ocultar" : "Ver"} eventos de ${vehicle.plate}`}
              aria-expanded={open}
              aria-controls={open ? `vehicle-events-${vehicle.vehicleId}` : undefined}
              onClick={onToggle}
            >
              {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
            </Button>
            <div>
              <p className="font-semibold">{vehicle.plate}</p>
              <p className="text-xs text-muted-foreground">{vehicle.vehicleType}</p>
            </div>
          </div>
        </TableCell>
        <TableCell className="text-right tabular-nums">{vehicle.vehicleDays}</TableCell>
        <TableCell className="text-right tabular-nums">{vehicle.failures}</TableCell>
        <TableCell className="text-right tabular-nums">{vehicle.minor} / {vehicle.moderate} / {vehicle.critical}</TableCell>
        <TableCell>
          {vehicle.openInspectionAlert ? (
            <Badge className="border-amber-700 bg-amber-700 text-white">
              <TriangleAlert aria-hidden /> Inspección abierta
            </Badge>
          ) : <span className="text-sm text-muted-foreground">Sin alerta abierta</span>}
        </TableCell>
        <TableCell>
          <div className="space-y-1">
            <Badge className={status.className}>{vehicle.evaluation.label || status.label}</Badge>
            <p className="text-xs text-muted-foreground">
              {vehicle.value === null ? "N/D" : formatKpiValue(vehicle.value, "per_100_vehicle_days")}
              {muestraBaja(vehicle.evaluation) && ` · muestra baja (${vehicle.evaluation.sample} jornadas)`}
            </p>
            {vehicle.value === null && explicacion && <p className="max-w-48 text-xs text-muted-foreground">{explicacion}</p>}
          </div>
        </TableCell>
        <TableCell>
          <p>{formatKpiDateTime(vehicle.lastFailureAt)}</p>
          {vehicle.lastMaintenanceAt && (
            <p className="text-xs text-muted-foreground">
              Mant.: {formatKpiDateTime(vehicle.lastMaintenanceAt)} · {etiquetaEstadoMantenimiento(vehicle.lastMaintenanceStatus)}
            </p>
          )}
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={`vehicle-events-${vehicle.vehicleId}`}>
          <TableCell colSpan={7} className="bg-muted/20 px-5 py-3">
            <FailureEventList vehicleId={vehicle.vehicleId} plate={vehicle.plate} from={from} to={to} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function FleetVehicleFailuresTable({
  rows,
  pagination,
  page,
  from,
  to,
  loading,
  onPageChange,
}: {
  rows: readonly FleetVehicle[];
  pagination: ExposurePagination | undefined;
  page: number;
  from: string;
  to: string;
  loading: boolean;
  onPageChange: (page: number) => void;
}) {
  const [expandedVehicleId, setExpandedVehicleId] = useState<number | null>(null);

  return (
    <Card className="min-w-0 border-border/80 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Averías por placa</CardTitle>
        <CardDescription>
          Ordenadas por placa, no por tasa. La alerta de inspección es una señal independiente del KPI.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No hay vehículos operados para los filtros seleccionados.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[1000px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Placa</TableHead>
                    <TableHead className="text-right">Jornadas</TableHead>
                    <TableHead className="text-right">Averías</TableHead>
                    <TableHead className="text-right">Leve / mod. / crítica</TableHead>
                    <TableHead>Señal</TableHead>
                    <TableHead>Estado KPI</TableHead>
                    <TableHead>Última avería / mant.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((vehicle) => (
                    <VehicleFailureRow
                      key={vehicle.vehicleId}
                      vehicle={vehicle}
                      open={expandedVehicleId === vehicle.vehicleId}
                      from={from}
                      to={to}
                      onToggle={() => setExpandedVehicleId((current) => current === vehicle.vehicleId ? null : vehicle.vehicleId)}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            {pagination && (
              <PaginationControls
                page={page}
                reportedPage={pagination.page}
                totalPages={pagination.pages}
                total={pagination.total}
                onPageChange={onPageChange}
                busy={loading}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
