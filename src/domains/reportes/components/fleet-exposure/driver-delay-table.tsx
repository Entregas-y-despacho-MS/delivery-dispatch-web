import { useState } from "react";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

import { ROLES, hasRole } from "@/config/roles";
import { formatKpiDateTime, formatKpiValue, semanticStatus } from "@/domains/kpi-rules";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { PaginationControls } from "@/shared/components/common/pagination-controls";
import { useAuthStore } from "@/shared/store/use-auth-store";
import { etiquetaEstadoDespacho, explicacionEvaluacion, muestraBaja } from "../../fleet-exposure.format";
import type { DelayCase, DelayCause, DriverDelayRow, ExposurePagination } from "../../types/fleet-exposure.types";
import { useDriverDelayCases } from "../../hooks/use-fleet-exposure-dashboard";

const CAUSE_LABELS: Record<DelayCause, string> = {
  driver_controllable: "Atribuible al repartidor",
  impossible_route: "Ruta imposible",
  vehicle_failure: "Falla del vehículo",
  customer_change: "Cambio del cliente",
  force_majeure: "Fuerza mayor",
  other_external: "Otra causa externa",
  unattributed: "Sin atribuir",
};

const SHIFT_LABELS = { morning: "Mañana", afternoon: "Tarde" } as const;

function CaseList({
  driver,
  filters,
  canOpenDispatch,
}: {
  driver: DriverDelayRow;
  filters: { from: string; to: string; vehicleType?: string; shift?: "morning" | "afternoon" };
  canOpenDispatch: boolean;
}) {
  const [page, setPage] = useState(1);
  const query = useDriverDelayCases({ ...filters, driverId: driver.driverId, page, limit: 10 }, true);
  const pagination = query.data?.meta;

  if (query.isPending && !query.data) {
    return <p className="py-3 text-sm text-muted-foreground" role="status">Cargando oportunidades de {driver.driverName}…</p>;
  }

  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" role="alert">
        <span>No se pudieron cargar las causas y los despachos de {driver.driverName}.</span>
        <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );
  }

  if (!query.data || query.data.data.length === 0) {
    return <p className="py-3 text-sm text-muted-foreground">No hay oportunidades vencidas para mostrar en el período.</p>;
  }

  return (
    <div className="space-y-3 py-2">
      <p className="text-xs text-muted-foreground">
        Evidencia de retrasos vencidos, ordenada por fecha prometida. Una causa sin confirmar no cuenta contra la persona.
      </p>
      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Promesa</TableHead>
              <TableHead>Código / despacho</TableHead>
              <TableHead>Zona y turno</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Causa confirmada</TableHead>
              <TableHead>Motivo</TableHead>
              {canOpenDispatch && <TableHead>Enlace</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.data.map((item) => (
              <DelayCaseRow key={item.dispatchId} item={item} canOpenDispatch={canOpenDispatch} />
            ))}
          </TableBody>
        </Table>
      </div>
      {pagination && (
        <PaginationControls page={page} totalPages={pagination.pages} total={pagination.total} onPageChange={setPage} busy={query.isFetching} />
      )}
    </div>
  );
}

function DelayCaseRow({ item, canOpenDispatch }: { item: DelayCase; canOpenDispatch: boolean }) {
  return (
    <TableRow>
      <TableCell className="min-w-44 whitespace-nowrap">
        <p>{formatKpiDateTime(item.windowEnd)}</p>
        <p className="text-xs text-muted-foreground">Cerrado: {formatKpiDateTime(item.closedAt)}</p>
      </TableCell>
      <TableCell>
        <p className="font-medium">{item.trackingCode || `Despacho #${item.dispatchId}`}</p>
        <p className="text-xs text-muted-foreground">Ruta #{item.routeBatchId}</p>
      </TableCell>
      <TableCell>{item.zoneId ? `Zona ${item.zoneId}` : "Sin zona"} · {SHIFT_LABELS[item.shift]}</TableCell>
      <TableCell>{etiquetaEstadoDespacho(item.status)}</TableCell>
      <TableCell>
        <Badge variant={item.cause === "driver_controllable" ? "destructive" : "outline"}>{CAUSE_LABELS[item.cause]}</Badge>
      </TableCell>
      <TableCell className="max-w-64 whitespace-normal">{item.causeReason || "Sin motivo registrado"}</TableCell>
      {canOpenDispatch && (
        <TableCell>
          <Button asChild type="button" variant="outline" size="sm">
            <Link to={`/app/despachos/${item.dispatchId}`} aria-label={`Abrir ficha del despacho ${item.dispatchId}`}>
              <ExternalLink aria-hidden /> Abrir
            </Link>
          </Button>
        </TableCell>
      )}
    </TableRow>
  );
}

function DriverDelayRowDetails({
  driver,
  filters,
  canOpenDispatch,
}: {
  driver: DriverDelayRow;
  filters: { from: string; to: string; vehicleType?: string; shift?: "morning" | "afternoon" };
  canOpenDispatch: boolean;
}) {
  return <CaseList driver={driver} filters={filters} canOpenDispatch={canOpenDispatch} />;
}

function DriverRow({
  driver,
  open,
  filters,
  canOpenDispatch,
  onToggle,
}: {
  driver: DriverDelayRow;
  open: boolean;
  filters: { from: string; to: string; vehicleType?: string; shift?: "morning" | "afternoon" };
  canOpenDispatch: boolean;
  onToggle: () => void;
}) {
  const status = semanticStatus(driver.evaluation.status);
  // Bajo la muestra mínima no se muestra la tasa de la persona: con pocos casos un porcentaje engaña.
  const sinComparar = muestraBaja(driver.evaluation);
  const sampleStatus = sinComparar
    ? `Muestra baja (${driver.evaluation.sample} oportunidades): no se calcula ni se compara su tasa.`
    : explicacionEvaluacion(driver.evaluation, driver.nd) ?? `${driver.evaluation.sample} oportunidades en la muestra`;

  return (
    <>
      <TableRow>
        <TableCell>
          <div className="flex min-w-48 items-center gap-2">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label={`${open ? "Ocultar" : "Ver"} causas de ${driver.driverName}`}
              aria-expanded={open}
              aria-controls={open ? `driver-cases-${driver.driverId}` : undefined}
              onClick={onToggle}
            >
              {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
            </Button>
            <span className="font-semibold">{driver.driverName}</span>
          </div>
        </TableCell>
        <TableCell className="text-right tabular-nums">{driver.opportunities}</TableCell>
        <TableCell className="text-right tabular-nums">{driver.late}</TableCell>
        <TableCell className="text-right tabular-nums">{driver.attributable}</TableCell>
        <TableCell className="text-right tabular-nums">{driver.unattributed}</TableCell>
        <TableCell>
          <div className="space-y-1">
            <Badge className={status.className}>{driver.evaluation.label || status.label}</Badge>
            {!sinComparar && (
              <p className="text-xs text-muted-foreground">
                {driver.value === null ? "N/D" : formatKpiValue(driver.value, "percent")}
              </p>
            )}
            <p className="max-w-48 text-xs text-muted-foreground">{sampleStatus}</p>
          </div>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={`driver-cases-${driver.driverId}`}>
          <TableCell colSpan={6} className="bg-muted/20 px-5 py-3">
            <DriverDelayRowDetails driver={driver} filters={filters} canOpenDispatch={canOpenDispatch} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

export function DriverDelayTable({
  rows,
  pagination,
  page,
  filters,
  loading,
  onPageChange,
}: {
  rows: readonly DriverDelayRow[];
  pagination: ExposurePagination | undefined;
  page: number;
  filters: { from: string; to: string; vehicleType?: string; shift?: "morning" | "afternoon" };
  loading: boolean;
  onPageChange: (page: number) => void;
}) {
  const [expandedDriverId, setExpandedDriverId] = useState<number | null>(null);
  const roleId = useAuthStore((state) => state.user?.rol.id);
  const canOpenDispatch = hasRole(roleId, [ROLES.COORDINADOR, ROLES.SUPERVISOR]);

  return (
    <Card className="min-w-0 border-border/80 shadow-sm">
      <CardHeader>
        <CardTitle className="text-base">Oportunidades por repartidor</CardTitle>
        <CardDescription>
          Orden alfabético, no es un ranking. El porcentaje depende de su propia muestra; revisa oportunidades y causas antes de interpretarlo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No hay oportunidades vencidas para los filtros seleccionados.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border">
              <Table className="min-w-[850px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Repartidor</TableHead>
                    <TableHead className="text-right">Oportunidades</TableHead>
                    <TableHead className="text-right">Retrasos</TableHead>
                    <TableHead className="text-right">Atribuidos</TableHead>
                    <TableHead className="text-right">Sin atribuir</TableHead>
                    <TableHead>Estado y muestra</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((driver) => (
                    <DriverRow
                      key={driver.driverId}
                      driver={driver}
                      open={expandedDriverId === driver.driverId}
                      filters={filters}
                      canOpenDispatch={canOpenDispatch}
                      onToggle={() => setExpandedDriverId((current) => current === driver.driverId ? null : driver.driverId)}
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
