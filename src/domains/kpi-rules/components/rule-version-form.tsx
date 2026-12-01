import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Save, TriangleAlert, X } from "lucide-react";
import { useForm, type FieldPath } from "react-hook-form";

import { unitLabel } from "../kpi-rules.format";
import { formToKpiRulePayload, createKpiRuleSchema, ruleToFormValues, type KpiRuleFormValues } from "../schemas/kpi-rule.schema";
import type { KpiRuleItem, KpiRuleVersion } from "../types/kpi-rules.types";
import { parseApiError } from "@/shared/lib/api-error";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import type { CreateKpiRuleVersionPayload } from "../types/kpi-rules.types";

interface RuleVersionFormProps {
  item: KpiRuleItem;
  rule: KpiRuleVersion | null;
  zoneId: number | null;
  zoneName?: string;
  today: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (payload: CreateKpiRuleVersionPayload) => Promise<void>;
}

type NumericFieldName =
  | "targetValue"
  | "criticalValue"
  | "minSample"
  | "evaluationWindowDays"
  | "alertCountThreshold"
  | "alertWindowDays";

interface NumericField {
  name: NumericFieldName;
  label: string;
  help: string;
  integer?: boolean;
  optional?: boolean;
}

const NUMERIC_FIELDS: readonly NumericField[] = [
  { name: "targetValue", label: "Meta", help: "Valor a partir del que el indicador está en meta." },
  { name: "criticalValue", label: "Límite crítico", help: "El límite debe quedar del lado desfavorable de la meta." },
  { name: "minSample", label: "Muestra mínima", help: "Mínimo de casos necesarios para evaluar el indicador.", integer: true },
  { name: "evaluationWindowDays", label: "Período de evaluación", help: "Cantidad de días que abarca el indicador.", integer: true },
  { name: "alertCountThreshold", label: "Eventos para alerta adicional", help: "Opcional. Cantidad de eventos que activa una alerta.", integer: true, optional: true },
  { name: "alertWindowDays", label: "Días de la ventana de alerta", help: "Opcional. Completa este campo junto con la cantidad de eventos.", integer: true, optional: true },
] as const;

function mensajeErrorServidor(error: unknown): { field?: FieldPath<KpiRuleFormValues>; message: string } {
  const parsed = parseApiError(error);
  switch (parsed.code) {
    case "INVALID_KPI_RULE_LIMITS":
      return { field: "criticalValue", message: "El servidor rechazó la relación entre la meta y el límite crítico. Revisa la dirección del KPI." };
    case "INVALID_KPI_RULE_ALERT":
      return { field: "alertCountThreshold", message: "El servidor requiere completar juntos los dos valores de la alerta." };
    case "INVALID_KPI_RULE_SCOPE":
      return { field: "exceptionJustification", message: "El servidor requiere justificar la regla específica de esta zona." };
    case "INVALID_KPI_RULE_DATE":
      return { field: "validFrom", message: "El servidor rechazó la vigencia. Usa hoy o una fecha posterior a la última versión." };
    case "KPI_RULE_OVERLAP":
      return { message: "La regla se cruza con otra versión de este KPI y ámbito. Actualiza la fecha y vuelve a intentar." };
    case "KPI_RULE_EDIT_NOT_ALLOWED":
      return { message: "Tu permiso para editar este KPI ya no está vigente. Recarga la página." };
    default:
      if (parsed.kind === "validation") return { message: `El servidor no aceptó los datos. ${parsed.validationMessages.join(" ")}`.trim() };
      return { message: parsed.message };
  }
}

/**
 * Error de un campo. Sin `role="alert"`: con validación onChange se anunciaría en cada tecla. El campo lo enlaza con
 * `aria-describedby` y `aria-invalid`, así se lee al enfocarlo; el resumen de envío sí es una alerta.
 */
function FormFieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-destructive">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {message}
    </p>
  );
}

export function RuleVersionForm({ item, rule, zoneId, zoneName, today, saving, onCancel, onSave }: RuleVersionFormProps) {
  const schema = createKpiRuleSchema(item, zoneId, today);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isDirty, isValid },
  } = useForm<KpiRuleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: ruleToFormValues(rule, today),
    mode: "onChange",
  });

  const enviar = handleSubmit(async (values) => {
    clearErrors("root.serverError");
    try {
      await onSave(formToKpiRulePayload(values, zoneId));
    } catch (error) {
      const info = mensajeErrorServidor(error);
      if (info.field) setError(info.field, { type: "server", message: info.message }, { shouldFocus: true });
      else setError("root.serverError", { type: "server", message: info.message });
    }
  });

  return (
    <form onSubmit={enviar} noValidate className="space-y-5 rounded-xl border border-brand-blue/20 bg-card p-4 shadow-sm sm:p-5">
      <header className="flex items-start justify-between gap-4 border-b pb-4">
        <div className="space-y-1">
          <h3 className="font-semibold">Nueva versión de {item.name}</h3>
          <p className="text-sm text-muted-foreground">
            Ámbito: {zoneId === null ? "Global" : `Zona ${zoneName ?? `#${zoneId}`}`}. La fórmula, población, unidad y dirección del KPI no se pueden modificar.
          </p>
          <p className="text-xs text-muted-foreground">Unidad: {unitLabel(item.unit)} · Dirección: {item.betterDirection === "higher" ? "Mayor es mejor" : "Menor es mejor"}</p>
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Cancelar edición" onClick={onCancel} disabled={saving}>
          <X aria-hidden />
        </Button>
      </header>

      {errors.root?.serverError?.message && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>No se guardó la regla</AlertTitle>
          <AlertDescription>{errors.root.serverError.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {NUMERIC_FIELDS.map(({ name, label, help, integer, optional }) => {
          const id = `rule-${item.code}-${name}`;
          const error = errors[name]?.message;
          const isValue = name === "targetValue" || name === "criticalValue";
          const numericInputMode = integer ? "numeric" : "decimal";
          return (
            <div key={name} className="space-y-2">
              <Label htmlFor={id}>{label}{optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}</Label>
              <div className="relative">
                <Input
                  id={id}
                  type="text"
                  inputMode={numericInputMode}
                  autoComplete="off"
                  placeholder={isValue ? "Ingresa un valor" : undefined}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${id}-error` : `${id}-help`}
                  className={isValue ? "pr-28" : undefined}
                  {...register(name)}
                />
                {isValue && <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unitLabel(item.unit)}</span>}
              </div>
              <FormFieldError id={id} message={error} />
              {!error && <p id={`${id}-help`} className="text-xs leading-5 text-muted-foreground">{help}</p>}
            </div>
          );
        })}

        <div className="space-y-2">
          <Label htmlFor={`rule-${item.code}-validFrom`}>Vigente desde</Label>
          <Input
            id={`rule-${item.code}-validFrom`}
            type="date"
            min={today}
            aria-invalid={Boolean(errors.validFrom)}
            aria-describedby={errors.validFrom ? `rule-${item.code}-validFrom-error` : `rule-${item.code}-validFrom-help`}
            {...register("validFrom")}
          />
          <FormFieldError id={`rule-${item.code}-validFrom`} message={errors.validFrom?.message} />
          {!errors.validFrom && <p id={`rule-${item.code}-validFrom-help`} className="text-xs leading-5 text-muted-foreground">Se aceptan hoy o fechas posteriores; una versión nunca modifica períodos pasados.</p>}
        </div>

        {zoneId !== null && (
          <div className="space-y-2 sm:col-span-2 xl:col-span-3">
            <Label htmlFor={`rule-${item.code}-exceptionJustification`}>Justificación de la excepción por zona</Label>
            <Textarea
              id={`rule-${item.code}-exceptionJustification`}
              maxLength={500}
              rows={2}
              aria-invalid={Boolean(errors.exceptionJustification)}
              aria-describedby={errors.exceptionJustification ? `rule-${item.code}-exceptionJustification-error` : `rule-${item.code}-exceptionJustification-help`}
              {...register("exceptionJustification")}
            />
            <FormFieldError id={`rule-${item.code}-exceptionJustification`} message={errors.exceptionJustification?.message} />
            {!errors.exceptionJustification && <p id={`rule-${item.code}-exceptionJustification-help`} className="text-xs text-muted-foreground">Explica por qué esta zona necesita límites diferentes a la regla global.</p>}
          </div>
        )}

        <div className="space-y-2 sm:col-span-2 xl:col-span-3">
          <Label htmlFor={`rule-${item.code}-changeReason`}>Motivo del cambio</Label>
          <Textarea
            id={`rule-${item.code}-changeReason`}
            maxLength={500}
            rows={3}
            aria-invalid={Boolean(errors.changeReason)}
            aria-describedby={errors.changeReason ? `rule-${item.code}-changeReason-error` : `rule-${item.code}-changeReason-help`}
            {...register("changeReason")}
          />
          <FormFieldError id={`rule-${item.code}-changeReason`} message={errors.changeReason?.message} />
          {!errors.changeReason && <p id={`rule-${item.code}-changeReason-help`} className="text-xs text-muted-foreground">Este texto queda registrado en el historial de auditoría.</p>}
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-end">
        {!isValid && <p role="status" className="text-sm text-muted-foreground sm:mr-auto">Completa los campos requeridos y corrige los errores para guardar.</p>}
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancelar</Button>
        <Button type="submit" disabled={!isDirty || !isValid || saving}>
          {saving ? <LoaderCircle className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {saving ? "Guardando…" : "Guardar nueva versión"}
        </Button>
      </footer>
    </form>
  );
}
