import { History, LoaderCircle, RotateCw } from "lucide-react";

import { useKpiRuleHistory } from "../hooks/use-kpi-rules";
import { formatKpiDate, formatKpiDateTime, formatKpiValue, ruleScopeLabel } from "../kpi-rules.format";
import type { KpiRuleItem, KpiRuleHistoryEntry } from "../types/kpi-rules.types";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";

interface KpiRuleHistoryProps {
  item: KpiRuleItem;
  zoneId: number | null;
  open: boolean;
}

function HistoryEntry({ entry, unit }: { entry: KpiRuleHistoryEntry; unit: KpiRuleItem["unit"] }) {
  const { rule } = entry;
  const author = entry.createdBy.username ?? `Usuario #${entry.createdBy.id}`;
  const closer = entry.closedBy?.username ?? (entry.closedBy ? `Usuario #${entry.closedBy.id}` : null);

  return (
    <li className="relative border-l-2 border-border pb-5 pl-5 last:border-l-transparent last:pb-0">
      <span aria-hidden className="absolute -left-[7px] top-1 size-3 rounded-full border-2 border-background bg-brand-turquoise" />
      <article className="space-y-3 rounded-lg border bg-card p-4">
        <header className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h4 className="font-semibold">Versión {rule.ruleVersionId}</h4>
            <p className="text-sm text-muted-foreground">Configurada por {author} · {formatKpiDateTime(entry.createdAt)}</p>
          </div>
          <span className="w-fit rounded-full border bg-muted px-2.5 py-1 text-xs font-medium">
            {ruleScopeLabel(rule)}
          </span>
        </header>

        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">Meta</dt><dd className="text-sm font-medium">{formatKpiValue(rule.targetValue, unit)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Límite crítico</dt><dd className="text-sm font-medium">{formatKpiValue(rule.criticalValue, unit)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Muestra mínima</dt><dd className="text-sm font-medium">{rule.minSample.toLocaleString("es-BO")}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Período</dt><dd className="text-sm font-medium">{rule.evaluationWindowDays} días</dd></div>
          <div><dt className="text-xs text-muted-foreground">Alerta adicional</dt><dd className="text-sm font-medium">
            {rule.alertCountThreshold === null || rule.alertWindowDays === null
              ? "No configurada"
              : `${rule.alertCountThreshold} eventos en ${rule.alertWindowDays} días`}
          </dd></div>
          <div><dt className="text-xs text-muted-foreground">Vigente desde</dt><dd className="text-sm font-medium">{formatKpiDate(rule.validFrom)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Vigencia</dt><dd className="text-sm font-medium">{rule.validTo ? `Deja de regir desde ${formatKpiDate(rule.validTo)}` : "Sigue vigente"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Versión anterior</dt><dd className="text-sm font-medium">{entry.previousVersionId ? `#${entry.previousVersionId}` : "Primera versión"}</dd></div>
        </dl>

        <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Motivo del cambio</p>
            <p className="mt-1 text-sm leading-5">{rule.changeReason}</p>
          </div>
          {rule.exceptionJustification && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Justificación de la excepción</p>
              <p className="mt-1 text-sm leading-5">{rule.exceptionJustification}</p>
            </div>
          )}
          {entry.closedAt && (
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-muted-foreground">Cierre de la versión</p>
              <p className="mt-1 text-sm leading-5">
                {closer ? `Cerrada por ${closer} · ` : ""}{formatKpiDateTime(entry.closedAt)}
                {entry.closeReason ? ` · ${entry.closeReason}` : ""}
              </p>
            </div>
          )}
        </div>
      </article>
    </li>
  );
}

export function KpiRuleHistory({ item, zoneId, open }: KpiRuleHistoryProps) {
  const history = useKpiRuleHistory(item.code, zoneId, open);

  return (
    <div id={`kpi-rule-${item.code}-history`} hidden={!open} aria-live="polite" className="border-t bg-muted/15 px-4 py-4 sm:px-5">
      {open && (
        <section aria-labelledby={`kpi-rule-${item.code}-history-title`} className="space-y-4">
          <header className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" aria-hidden />
            <h3 id={`kpi-rule-${item.code}-history-title`} className="font-semibold">Historial de versiones</h3>
          </header>

          {history.isPending ? (
            <p role="status" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden /> Cargando historial…
            </p>
          ) : history.isError ? (
            <ErrorAlert
              error={history.error}
              title="No se pudo cargar el historial"
              onRetry={() => history.refetch()}
              isRetrying={history.isFetching}
            />
          ) : history.data.entries.length === 0 ? (
            <EmptyState
              title="Todavía no hay cambios registrados"
              description="Cuando se guarde una nueva versión, aparecerán aquí la persona responsable, la vigencia y el motivo."
              icon={<RotateCw className="size-5" aria-hidden />}
              bordered={false}
              className="py-8"
            />
          ) : (
            <ol aria-label={`Versiones de ${item.name}`} className="space-y-0">
              {history.data.entries.map((entry) => (
                <HistoryEntry key={entry.rule.ruleVersionId} entry={entry} unit={item.unit} />
              ))}
            </ol>
          )}
          <div className="flex justify-end">
            <Button type="button" size="sm" variant="ghost" onClick={() => history.refetch()} disabled={history.isFetching}>
              <RotateCw className={history.isFetching ? "animate-spin" : ""} aria-hidden /> Actualizar historial
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
