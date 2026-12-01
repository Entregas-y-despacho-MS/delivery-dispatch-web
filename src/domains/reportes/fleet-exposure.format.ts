import type { KpiEvaluation } from "./types/fleet-exposure.types";

/**
 * Textos del dashboard Flota y repartidores (ST-386.4). El back manda códigos (`detail`, `reason`, estados); aquí se
 * traducen para que la pantalla y la exportación nunca muestren un código crudo.
 */

const CAUSAS_ND: Record<string, string> = {
  no_operating_days: "No hubo jornadas-vehículo operadas en el período.",
  no_opportunities: "No hubo oportunidades ejecutables en el período.",
};

const MOTIVOS: Record<string, string> = {
  no_rule: "Todavía no hay una meta aprobada: el valor es solo informativo.",
  no_cases: "No hubo casos que medir en el período.",
  value_unavailable: "El valor no se pudo calcular (N/D).",
  sample_below_minimum: "La muestra es menor al mínimo de la regla: no se compara contra la meta.",
};

/** Por qué el valor sale N/D o el estado no se evaluó contra la meta; null si se evaluó normalmente. */
export function explicacionEvaluacion(evaluation: Pick<KpiEvaluation, "reason" | "detail">, nd: string | null = null): string | null {
  const causa = nd ?? evaluation.detail;
  if (causa) return CAUSAS_ND[causa] ?? MOTIVOS.value_unavailable;
  if (evaluation.reason) return MOTIVOS[evaluation.reason] ?? MOTIVOS.value_unavailable;
  return null;
}

/** Bajo la muestra mínima de la regla el back no juzga: la persona o la placa no se compara. */
export const muestraBaja = (evaluation: Pick<KpiEvaluation, "reason">) => evaluation.reason === "sample_below_minimum";

const ESTADOS_DESPACHO: Record<string, string> = {
  pending: "Pendiente",
  address_review: "Dirección en revisión",
  in_planning: "En planificación",
  scheduled: "Programado",
  assigned: "Asignado",
  out_for_delivery: "Salió a reparto",
  in_transit: "En camino",
  delivered: "Entregado",
  not_delivered: "No entregado",
  incident: "Con incidencia",
  rescheduled: "Reprogramado",
  returned: "Devuelto",
  returned_to_warehouse: "Devuelto al almacén",
  cancelled: "Cancelado",
};

export const etiquetaEstadoDespacho = (estado: string) => ESTADOS_DESPACHO[estado] ?? estado;

const ESTADOS_MANTENIMIENTO: Record<string, string> = {
  pending: "Pendiente",
  in_progress: "En curso",
  completed: "Completado",
};

export const etiquetaEstadoMantenimiento = (estado: string | null) =>
  estado === null ? "Sin estado" : ESTADOS_MANTENIMIENTO[estado] ?? estado;
