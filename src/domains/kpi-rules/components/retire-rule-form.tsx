import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useForm, type FieldPath } from "react-hook-form";
import { z } from "zod";

import { formatKpiDate, ruleScopeLabel } from "../kpi-rules.format";
import type { KpiRuleItem, KpiRuleVersion, RetireKpiRulePayload } from "../types/kpi-rules.types";
import { parseApiError } from "@/shared/lib/api-error";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

interface RetireRuleFormProps {
  item: KpiRuleItem;
  /** Regla abierta (sin `validTo`) que se va a cerrar. */
  rule: KpiRuleVersion;
  zoneName?: string;
  today: string;
  saving: boolean;
  onCancel: () => void;
  onRetire: (payload: RetireKpiRulePayload) => Promise<void>;
}

interface RetireFormValues {
  validTo: string;
  reason: string;
}

const MAX_REASON = 500;

/** Misma validación que el back (`RetireKpiRuleDto`): fecha desde hoy y no antes del inicio de la regla; motivo 1–500. */
function retireSchema(rule: KpiRuleVersion, today: string) {
  const minimo = rule.validFrom > today ? rule.validFrom : today;
  return z.object({
    validTo: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha desde la que deja de regir.")
      .refine((value) => value >= today, "No se puede retirar una regla en una fecha pasada.")
      .refine((value) => value >= minimo, `La regla empieza el ${formatKpiDate(rule.validFrom)}; elige esa fecha o una posterior.`),
    reason: z
      .string()
      .trim()
      .min(1, "Escribe por qué se retira la regla.")
      .max(MAX_REASON, `Usa ${MAX_REASON} caracteres o menos.`),
  });
}

function mensajeErrorRetiro(error: unknown): { field?: FieldPath<RetireFormValues>; message: string } {
  const parsed = parseApiError(error);
  switch (parsed.code) {
    case "INVALID_KPI_RULE_DATE":
      return { field: "validTo", message: "El servidor rechazó la fecha. Usa hoy o una fecha posterior al inicio de la regla." };
    case "KPI_RULE_NOT_FOUND":
      return { message: "Esta regla ya no está abierta: otra persona la cambió o la retiró. Recarga las reglas." };
    case "KPI_NOT_FOUND":
      return { message: "El servidor no reconoce este indicador. Recarga la página." };
    case "KPI_RULE_EDIT_NOT_ALLOWED":
      return { message: "Tu permiso para editar este KPI ya no está vigente. Recarga la página." };
    default:
      if (parsed.kind === "validation") return { message: `El servidor no aceptó los datos. ${parsed.validationMessages.join(" ")}`.trim() };
      return { message: parsed.message };
  }
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm text-destructive">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {message}
    </p>
  );
}

/**
 * Retira la regla abierta de un ámbito sin crear otra (POST /kpi-rules/:code/retire). Desde la fecha elegida el KPI
 * queda Informativo en ese ámbito; las evaluaciones anteriores conservan su regla.
 */
export function RetireRuleForm({ item, rule, zoneName, today, saving, onCancel, onRetire }: RetireRuleFormProps) {
  const base = `retire-${item.code}`;
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<RetireFormValues>({
    resolver: zodResolver(retireSchema(rule, today)),
    defaultValues: { validTo: rule.validFrom > today ? rule.validFrom : today, reason: "" },
  });

  const enviar = handleSubmit(async (values) => {
    clearErrors("root.serverError");
    try {
      await onRetire({ deliveryZoneId: rule.deliveryZoneId, validTo: values.validTo, reason: values.reason.trim() });
    } catch (error) {
      const info = mensajeErrorRetiro(error);
      if (info.field) setError(info.field, { type: "server", message: info.message }, { shouldFocus: true });
      else setError("root.serverError", { type: "server", message: info.message });
    }
  });

  const ambito = ruleScopeLabel(rule, zoneName);

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-labelledby={`${base}-title`}
      className="space-y-4 rounded-xl border border-rose-700/30 bg-card p-4 shadow-sm sm:p-5"
    >
      <header className="flex items-start justify-between gap-4 border-b pb-4">
        <div className="space-y-1">
          <h3 id={`${base}-title`} className="font-semibold">Retirar regla de {item.name}</h3>
          <p className="text-sm text-muted-foreground">
            Ámbito: {ambito} · versión {rule.ruleVersionId}. Desde la fecha elegida el indicador queda como Informativo en este
            ámbito; los períodos anteriores conservan su regla.
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Cancelar retiro" onClick={onCancel} disabled={saving}>
          <X aria-hidden />
        </Button>
      </header>

      {errors.root?.serverError?.message && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden />
          <AlertTitle>No se retiró la regla</AlertTitle>
          <AlertDescription>{errors.root.serverError.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
        <div className="space-y-2">
          <Label htmlFor={`${base}-validTo`}>Deja de regir desde</Label>
          <Input
            id={`${base}-validTo`}
            type="date"
            min={rule.validFrom > today ? rule.validFrom : today}
            aria-invalid={Boolean(errors.validTo)}
            aria-describedby={errors.validTo ? `${base}-validTo-error` : `${base}-validTo-help`}
            {...register("validTo")}
          />
          <FieldError id={`${base}-validTo-error`} message={errors.validTo?.message} />
          {!errors.validTo && <p id={`${base}-validTo-help`} className="text-xs leading-5 text-muted-foreground">Hoy o una fecha futura.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${base}-reason`}>Motivo del retiro</Label>
          <Textarea
            id={`${base}-reason`}
            rows={2}
            maxLength={MAX_REASON}
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={errors.reason ? `${base}-reason-error` : `${base}-reason-help`}
            {...register("reason")}
          />
          <FieldError id={`${base}-reason-error`} message={errors.reason?.message} />
          {!errors.reason && <p id={`${base}-reason-help`} className="text-xs leading-5 text-muted-foreground">Queda en el historial y en la auditoría.</p>}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancelar</Button>
        <Button type="submit" variant="destructive" disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" aria-hidden /> : <Archive aria-hidden />}
          {saving ? "Retirando…" : "Retirar regla"}
        </Button>
      </div>
    </form>
  );
}
