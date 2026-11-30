import { useMemo, useState } from "react";
import { Gauge, Settings2 } from "lucide-react";

import { KpiRuleCard } from "@/domains/kpi-rules/components/kpi-rule-card";
import { KpiRuleHistory } from "@/domains/kpi-rules/components/kpi-rule-history";
import { KpiStatusLegend } from "@/domains/kpi-rules/components/kpi-status-legend";
import { RuleVersionForm } from "@/domains/kpi-rules/components/rule-version-form";
import {
  canEditKpiRule,
  useCreateKpiRuleVersion,
  useKpiRulePermissions,
  useKpiRules,
} from "@/domains/kpi-rules/hooks/use-kpi-rules";
import { useKpiRuleZones } from "@/domains/kpi-rules/hooks/use-kpi-rule-zones";
import { boliviaToday } from "@/domains/kpi-rules/kpi-rules.format";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { PageHeader } from "@/shared/components/common/page-header";
import { Skeleton } from "@/shared/components/ui/skeleton";

const GLOBAL_SCOPE = "global";
const KPI_COUNT = 7;

function parseZoneScope(value: string): number | null {
  return value === GLOBAL_SCOPE ? null : Number(value);
}

export default function KpiRulesPage() {
  const today = boliviaToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const [zoneScope, setZoneScope] = useState(GLOBAL_SCOPE);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [historyCode, setHistoryCode] = useState<string | null>(null);
  const selectedZoneId = parseZoneScope(zoneScope);
  const scope = useMemo(() => ({ zoneId: selectedZoneId, date: selectedDate }), [selectedZoneId, selectedDate]);
  const rules = useKpiRules(scope);
  const permissions = useKpiRulePermissions();
  const zones = useKpiRuleZones();
  const createVersion = useCreateKpiRuleVersion();

  const selectedZone = zones.data?.find((zone) => zone.id === selectedZoneId);
  const isHistoricalDate = selectedDate < today;

  const cambiarFecha = (date: string) => {
    if (!date) return;
    setSelectedDate(date);
    setEditingCode(null);
  };

  const cambiarAmbito = (value: string) => {
    setZoneScope(value);
    setEditingCode(null);
  };

  const guardarVersion = async (code: string, payload: Parameters<typeof createVersion.mutateAsync>[0]["payload"]) => {
    await createVersion.mutateAsync({ code, payload });
    setEditingCode(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administración"
        title="Configuración de KPI"
        icon={Settings2}
        description="Consulta reglas vigentes e historial. Los cambios crean versiones auditables para los siete indicadores."
      />

      <section aria-label="Filtros de configuración KPI" className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-end sm:p-5">
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="kpi-scope" className="text-sm font-medium">Ámbito de lectura y edición</label>
            <select
              id="kpi-scope"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              value={zoneScope}
              onChange={(event) => cambiarAmbito(event.target.value)}
              disabled={zones.isPending || createVersion.isPending}
              aria-describedby="kpi-scope-help"
            >
              <option value={GLOBAL_SCOPE}>Global</option>
              {zones.data?.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
            </select>
            <p id="kpi-scope-help" className="text-xs text-muted-foreground">En una zona se aplica su excepción vigente; si no existe, el servicio muestra la regla global.</p>
          </div>
          <div className="space-y-2">
            <label htmlFor="kpi-date" className="text-sm font-medium">Reglas vigentes para la fecha</label>
            <input
              id="kpi-date"
              type="date"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              value={selectedDate}
              onChange={(event) => cambiarFecha(event.target.value)}
              disabled={createVersion.isPending}
            />
            <p className="text-xs text-muted-foreground">Las fechas pasadas son de consulta; las versiones nuevas rigen desde hoy o después.</p>
          </div>
        </div>
        {editingCode && (
          <Button type="button" size="sm" variant="outline" onClick={() => setEditingCode(null)} disabled={createVersion.isPending}>
            Cancelar edición
          </Button>
        )}
      </section>

      {zones.isError && (
        <ErrorAlert
          error={zones.error}
          title="No se pudieron cargar todas las zonas"
          onRetry={() => zones.refetch()}
          isRetrying={zones.isFetching}
        />
      )}

      {permissions.isError && (
        <Alert variant="warning">
          <Gauge aria-hidden />
          <AlertTitle>Permisos de edición no disponibles</AlertTitle>
          <AlertDescription>No se habilitarán cambios hasta confirmar los permisos con el servidor. Puedes seguir consultando las reglas.</AlertDescription>
        </Alert>
      )}

      {isHistoricalDate && (
        <Alert variant="info">
          <AlertTitle>Consulta histórica en modo de solo lectura</AlertTitle>
          <AlertDescription>El historial conserva las reglas aplicadas en esa fecha. Selecciona hoy o una fecha futura para proponer una nueva versión.</AlertDescription>
        </Alert>
      )}

      <KpiStatusLegend />

      {rules.isPending ? (
        <div className="grid gap-4 xl:grid-cols-2" role="status" aria-label="Cargando reglas KPI">
          {Array.from({ length: KPI_COUNT }, (_, index) => <Skeleton key={index} className="h-72 rounded-xl" />)}
        </div>
      ) : rules.isError ? (
        <ErrorAlert
          error={rules.error}
          title="No se pudieron cargar las reglas KPI"
          onRetry={() => rules.refetch()}
          isRetrying={rules.isFetching}
        />
      ) : (
        <section aria-labelledby="kpi-rules-list-title" className="space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="kpi-rules-list-title" className="font-semibold">Reglas de los siete KPI</h2>
            <span className="text-sm text-muted-foreground">{rules.data.items.length} de {KPI_COUNT} indicadores</span>
          </header>

          {rules.data.items.length !== KPI_COUNT && (
            <Alert variant="warning">
              <AlertTitle>Respuesta incompleta del servicio</AlertTitle>
              <AlertDescription>El servidor devolvió {rules.data.items.length} de los {KPI_COUNT} indicadores. No se completan los faltantes con valores de muestra.</AlertDescription>
            </Alert>
          )}

          <div className="grid items-start gap-4 xl:grid-cols-2">
            {rules.data.items.map((item) => {
              const hasPermission = canEditKpiRule(item.code, permissions.data);
              const canEdit = hasPermission && !isHistoricalDate && !permissions.isPending && !permissions.isError;
              const readOnlyMessage = isHistoricalDate
                ? "Vista histórica de solo lectura; no se crean reglas para fechas pasadas."
                : permissions.isPending || permissions.isError
                  ? undefined
                  : hasPermission
                    ? undefined
                    : "Vista de solo lectura: tu usuario no tiene permiso para editar las reglas de este KPI.";
              const isEditing = editingCode === item.code;
              const isHistoryOpen = historyCode === item.code;

              return (
                <article key={item.code} className="space-y-3">
                  <KpiRuleCard
                    item={item}
                    zoneName={selectedZone?.name}
                    canEdit={canEdit}
                    historyOpen={isHistoryOpen}
                    readOnlyMessage={readOnlyMessage}
                    onEdit={() => setEditingCode(item.code)}
                    onToggleHistory={() => setHistoryCode(isHistoryOpen ? null : item.code)}
                  />
                  {isEditing && canEdit && (
                    <RuleVersionForm
                      key={`${item.code}-${zoneScope}-${item.rule?.ruleVersionId ?? "sin-regla"}`}
                      item={item}
                      rule={item.rule}
                      zoneId={selectedZoneId}
                      zoneName={selectedZone?.name}
                      today={today}
                      saving={createVersion.isPending}
                      onCancel={() => setEditingCode(null)}
                      onSave={(payload) => guardarVersion(item.code, payload)}
                    />
                  )}
                  <KpiRuleHistory item={item} zoneId={selectedZoneId} open={isHistoryOpen} />
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
