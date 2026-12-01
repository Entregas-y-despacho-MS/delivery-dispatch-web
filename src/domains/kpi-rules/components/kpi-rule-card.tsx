import type { ReactNode } from "react";
import { Archive, Clock3, History, PencilLine } from "lucide-react";

import { formatKpiDate, formatKpiValue, directionLabel, ruleScopeLabel, semanticStatus } from "../kpi-rules.format";
import type { KpiRuleItem } from "../types/kpi-rules.types";
import { Button } from "@/shared/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader } from "@/shared/components/ui/card";

interface KpiRuleCardProps {
  item: KpiRuleItem;
  zoneName?: string;
  canEdit: boolean;
  historyOpen: boolean;
  readOnlyMessage?: string;
  onEdit: () => void;
  onToggleHistory: () => void;
  /** Solo se pasa cuando la regla mostrada sigue abierta y se puede retirar. */
  onRetire?: () => void;
}

function RuleValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1 rounded-lg bg-muted/40 p-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/** Sin regla el KPI es Informativo: la etiqueta usa el mismo estilo que la leyenda de estados. */
const INFORMATIVO = semanticStatus("informative");

export function KpiRuleCard({ item, zoneName, canEdit, historyOpen, readOnlyMessage, onEdit, onToggleHistory, onRetire }: KpiRuleCardProps) {
  const { rule } = item;
  const headingId = `kpi-rule-${item.code}`;

  return (
    <Card aria-labelledby={headingId} className="gap-0 overflow-hidden">
      <CardHeader className="relative border-b px-4 pb-4 pt-5 sm:px-5">
        <div className="min-w-0 space-y-2 pr-28 sm:pr-40">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${rule ? "border-border bg-muted text-foreground" : INFORMATIVO.className}`}>
              {rule ? "Regla configurada" : INFORMATIVO.label}
            </span>
            {rule && (
              <span className="text-xs text-muted-foreground">Versión {rule.ruleVersionId}</span>
            )}
          </div>
          <h3 id={headingId} className="text-lg font-semibold leading-6">{item.name}</h3>
          <CardDescription>
            {directionLabel(item.betterDirection)} · Unidad: {formatKpiValue(1, item.unit).replace(/^1\s*/, "")}
          </CardDescription>
        </div>
        <CardAction className="flex flex-col items-end gap-2">
          {canEdit && (
            <Button type="button" size="sm" onClick={onEdit} aria-label={`Editar regla de ${item.name}`}>
              <PencilLine aria-hidden /> <span className="hidden sm:inline">Editar regla</span><span className="sm:hidden">Editar</span>
            </Button>
          )}
          {canEdit && onRetire && (
            <Button type="button" size="sm" variant="outline" onClick={onRetire} aria-label={`Retirar regla de ${item.name}`}>
              <Archive aria-hidden /> <span className="hidden sm:inline">Retirar</span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-expanded={historyOpen}
            aria-controls={`${headingId}-history`}
            aria-label={`${historyOpen ? "Ocultar historial" : "Ver historial"} de ${item.name}`}
            onClick={onToggleHistory}
          >
            <History aria-hidden /> <span className="hidden sm:inline">{historyOpen ? "Ocultar historial" : "Historial"}</span>
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="px-4 py-4 sm:px-5">
        {rule ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <RuleValue label="Meta">{formatKpiValue(rule.targetValue, item.unit)}</RuleValue>
              <RuleValue label="Límite crítico">{formatKpiValue(rule.criticalValue, item.unit)}</RuleValue>
              <RuleValue label="Muestra mínima">{rule.minSample.toLocaleString("es-BO")}</RuleValue>
              <RuleValue label="Período de evaluación">{rule.evaluationWindowDays} días</RuleValue>
              <RuleValue label="Ámbito">{ruleScopeLabel(rule, zoneName)}</RuleValue>
              <RuleValue label="Vigencia">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-3.5 text-muted-foreground" aria-hidden />
                  Desde {formatKpiDate(rule.validFrom)}
                </span>
                {rule.validTo && <span className="mt-1 block text-xs font-normal text-muted-foreground">Deja de regir desde {formatKpiDate(rule.validTo)}</span>}
              </RuleValue>
              <RuleValue label="Alerta adicional">
                {rule.alertCountThreshold === null || rule.alertWindowDays === null
                  ? "No configurada"
                  : `${rule.alertCountThreshold} eventos en ${rule.alertWindowDays} días`}
              </RuleValue>
              <RuleValue label="Motivo registrado">{rule.changeReason}</RuleValue>
              {rule.exceptionJustification && <RuleValue label="Justificación de zona">{rule.exceptionJustification}</RuleValue>}
            </dl>
          </>
        ) : (
          <div className="rounded-lg border border-dashed bg-muted/20 p-4">
            <p className="text-sm font-medium">No hay una regla vigente en este ámbito y fecha.</p>
            <p className="mt-1 text-sm text-muted-foreground">El KPI se muestra como informativo hasta que se configure una regla.</p>
          </div>
        )}
        {!canEdit && readOnlyMessage && (
          <p className="mt-3 text-xs text-muted-foreground">
            {readOnlyMessage}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
