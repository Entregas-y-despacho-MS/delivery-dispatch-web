import { enteroPositivo, esFecha, formatearMomento, PERIODO_POR_DEFECTO, rangoDeDias } from "./indicadores.reglas";
import type {
  CasosColaPlanificacion,
  FiltrosPlanificacion,
  PuntoTendenciaPlanificacion,
  ReporteCoberturaPlanificacion,
  TurnoPlanificacion,
} from "./types/planificacion.types";

export const CASOS_POR_PAGINA_PLANIFICACION = 10;
const TURNOS_VALIDOS: readonly TurnoPlanificacion[] = ["morning", "afternoon"];

export function leerFiltrosPlanificacion(params: URLSearchParams, ahora = Date.now()): FiltrosPlanificacion {
  const defecto = rangoDeDias(PERIODO_POR_DEFECTO, ahora);
  const turno = params.get("turno");
  return {
    desde: esFecha(params.get("desde")) ? params.get("desde")! : defecto.desde,
    hasta: esFecha(params.get("hasta")) ? params.get("hasta")! : defecto.hasta,
    zona: enteroPositivo(params.get("zona")),
    turno: TURNOS_VALIDOS.includes(turno as TurnoPlanificacion) ? turno as TurnoPlanificacion : null,
    pagina: enteroPositivo(params.get("pagina")) ?? 1,
  };
}

export function escribirFiltrosPlanificacion(filtros: FiltrosPlanificacion, actuales: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(actuales);
  params.set("desde", filtros.desde);
  params.set("hasta", filtros.hasta);
  if (filtros.zona === null) params.delete("zona");
  else params.set("zona", String(filtros.zona));
  if (filtros.turno === null) params.delete("turno");
  else params.set("turno", filtros.turno);
  if (filtros.pagina <= 1) params.delete("pagina");
  else params.set("pagina", String(filtros.pagina));
  return params;
}

export function parametrosCoberturaPlanificacion(filtros: FiltrosPlanificacion) {
  return {
    from: filtros.desde,
    to: filtros.hasta,
    ...(filtros.zona === null ? {} : { zoneId: filtros.zona }),
    ...(filtros.turno === null ? {} : { shift: filtros.turno }),
  };
}

export function parametrosCasosPlanificacion(filtros: FiltrosPlanificacion) {
  return {
    ...parametrosCoberturaPlanificacion(filtros),
    status: "unrouted" as const,
    page: filtros.pagina,
    limit: CASOS_POR_PAGINA_PLANIFICACION,
  };
}

export function ultimoCortePlanificacion(trend: readonly PuntoTendenciaPlanificacion[] | undefined) {
  return trend?.slice().reverse().find((point) => point.cutoff !== null)?.cutoff ?? null;
}

const HORA_BOLIVIA = new Intl.DateTimeFormat("es-BO", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/La_Paz",
});

export function formatearVentanaPlanificacion(value: string | null): string {
  if (!value) return "Sin ventana registrada";
  return HORA_BOLIVIA.format(new Date(value));
}

export function detalleCausaNdPlanificacion(reason: string | null): string | null {
  if (!reason) return null;
  if (reason === "no_snapshot") return "No hubo un corte de confirmación para las fechas elegidas.";
  if (reason === "no_eligible_dispatches") return "No hubo despachos elegibles en los cortes seleccionados.";
  return "El reporte no está disponible: " + reason + ".";
}

export function nombreBloqueoPlanificacion(detail: string | null, code: string | null): string {
  if (detail?.trim()) return detail;
  if (!code) return "Motivo no informado";
  return code.replaceAll("_", " ");
}

export function etiquetaCortePlanificacion(reporte: ReporteCoberturaPlanificacion | undefined): string | null {
  const corte = ultimoCortePlanificacion(reporte?.trend);
  if (!corte) return null;
  return "Corte " + formatearMomento(corte.cutoffAt) + " · snapshot " + formatearMomento(corte.snapshotAt) +
    " · versión de elegibilidad v" + corte.eligibilityRuleVersion;
}

export function cantidadColaPlanificacion(casos: CasosColaPlanificacion | undefined): number {
  return casos?.meta.total ?? 0;
}
