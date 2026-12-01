import { useMemo } from "react";
import { BarChart3, Lock } from "lucide-react";

import { ROLES, hasRole } from "@/config/roles";
import {
  DriverDelayTable,
  FleetExposureExport,
  FleetExposureFilters,
  FleetExposureKpiCards,
  FleetExposureTrends,
  FleetVehicleFailuresTable,
  useFleetExposureDashboard,
} from "@/domains/reportes";
import { KpiStatusLegend } from "@/domains/kpi-rules";
import { PageHeader } from "@/shared/components/common/page-header";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useAuthStore } from "@/shared/store/use-auth-store";

function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Cargando rendimiento de flota y repartidores">
      <div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>
      <div className="grid gap-4 xl:grid-cols-2"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>
      <Skeleton className="h-80" />
    </div>
  );
}

export default function FlotaRendimientoPage() {
  const roleId = useAuthStore((state) => state.user?.rol.id);
  const canViewSensitiveDetails = hasRole(roleId, [ROLES.COORDINADOR, ROLES.SUPERVISOR]);
  const dashboard = useFleetExposureDashboard({ enabled: canViewSensitiveDetails });
  const queries = [dashboard.resumenAverias, dashboard.vehiculos, dashboard.resumenRetrasos, dashboard.repartidores];
  const hasData = Boolean(
    dashboard.resumenAverias.data
    && dashboard.vehiculos.data
    && dashboard.resumenRetrasos.data
    && dashboard.repartidores.data,
  );
  const firstError = queries.find((query) => query.isError)?.error;
  const loading = queries.some((query) => query.isPending && !query.data);
  const refreshing = queries.some((query) => query.isFetching);
  const shiftLabel = dashboard.shift === "morning" ? "Mañana" : dashboard.shift === "afternoon" ? "Tarde" : "Todos";

  const exportData = useMemo(() => {
    if (!dashboard.resumenAverias.data || !dashboard.resumenRetrasos.data || !dashboard.vehiculos.data || !dashboard.repartidores.data) return null;
    return {
      from: dashboard.range.from,
      to: dashboard.range.to,
      vehicleType: dashboard.vehicleType,
      shift: shiftLabel,
      averias: dashboard.resumenAverias.data,
      retrasos: dashboard.resumenRetrasos.data,
      vehicles: dashboard.vehiculos.data.data,
      drivers: dashboard.repartidores.data.data,
    };
  }, [dashboard.range.from, dashboard.range.to, dashboard.repartidores.data, dashboard.resumenAverias.data, dashboard.resumenRetrasos.data, dashboard.vehicleType, dashboard.vehiculos.data, shiftLabel]);

  if (!canViewSensitiveDetails) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Control" title="Flota y repartidores" icon={BarChart3} />
        <EmptyState
          icon={<Lock className="size-6" aria-hidden />}
          title="Dashboard disponible para Coordinación y Supervisión"
          description="El detalle de placas, causas y despachos requiere permisos de Coordinador de Despachos o Supervisor de Flota."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Control · ES-403"
        title="Flota y repartidores"
        icon={BarChart3}
        description="Dos indicadores con tendencia diaria y evidencia separada por placa y por repartidor. Las tasas usan denominadores distintos."
        action={exportData ? <FleetExposureExport data={exportData} disabled={refreshing || Boolean(firstError)} /> : undefined}
      />

      <FleetExposureFilters
        key={`${dashboard.week}|${dashboard.vehicleType}|${dashboard.shift}`}
        week={dashboard.week}
        vehicleType={dashboard.vehicleType}
        shift={dashboard.shift}
        from={dashboard.range.from}
        to={dashboard.range.to}
        onApply={dashboard.applyFilters}
        onRefresh={() => void dashboard.refrescar()}
        refreshing={refreshing}
      />

      <p className="rounded-lg border border-blue-700/20 bg-blue-700/5 px-4 py-3 text-sm text-muted-foreground">
        Las tasas explican rendimiento operativo para orientar inspecciones y acompañamiento; no automatizan decisiones laborales. Una muestra insuficiente se muestra como N/D, nunca como cero.
      </p>

      {!hasData && loading && <DashboardSkeleton />}

      {!hasData && !loading && firstError && (
        <ErrorAlert
          error={firstError}
          title="No se pudo cargar el dashboard"
          description="Verifica la conexión e intenta actualizar los indicadores y sus detalles."
          onRetry={dashboard.refrescar}
          isRetrying={refreshing}
        />
      )}

      {hasData && (
        <div className={refreshing ? "space-y-6 opacity-70 transition-opacity" : "space-y-6"} aria-busy={refreshing}>
          {firstError && (
            <ErrorAlert
              error={firstError}
              title="No se actualizaron todos los datos"
              description="Se mantienen visibles los últimos resultados recibidos. Reintenta la consulta para sincronizar el dashboard."
              onRetry={dashboard.refrescar}
              isRetrying={refreshing}
            />
          )}
          {dashboard.resumenAverias.data && dashboard.resumenRetrasos.data && (
            <FleetExposureKpiCards
              averias={dashboard.resumenAverias.data}
              retrasos={dashboard.resumenRetrasos.data}
            />
          )}
          {dashboard.resumenAverias.data && dashboard.resumenRetrasos.data && (
            <FleetExposureTrends
              averias={dashboard.resumenAverias.data}
              retrasos={dashboard.resumenRetrasos.data}
            />
          )}
          <div className="grid min-w-0 gap-4 2xl:grid-cols-2">
            <FleetVehicleFailuresTable
              key={`vehicles|${dashboard.range.from}|${dashboard.range.to}|${dashboard.vehicleType}|${dashboard.shift}`}
              rows={dashboard.vehiculos.data?.data ?? []}
              pagination={dashboard.vehiculos.data?.meta}
              page={dashboard.vehiclePage}
              from={dashboard.range.from}
              to={dashboard.range.to}
              loading={dashboard.vehiculos.isFetching}
              onPageChange={dashboard.setVehiclePage}
            />
            <DriverDelayTable
              key={`drivers|${dashboard.range.from}|${dashboard.range.to}|${dashboard.vehicleType}|${dashboard.shift}`}
              rows={dashboard.repartidores.data?.data ?? []}
              pagination={dashboard.repartidores.data?.meta}
              page={dashboard.driverPage}
              filters={{
                ...dashboard.range,
                ...(dashboard.vehicleType ? { vehicleType: dashboard.vehicleType } : {}),
                ...(dashboard.shift ? { shift: dashboard.shift } : {}),
              }}
              loading={dashboard.repartidores.isFetching}
              onPageChange={dashboard.setDriverPage}
            />
          </div>
        </div>
      )}

      <KpiStatusLegend />
    </div>
  );
}
