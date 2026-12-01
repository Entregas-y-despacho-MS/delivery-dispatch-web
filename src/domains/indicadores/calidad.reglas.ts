import { diasDelRango, enteroPositivo, esFecha, PERIODO_POR_DEFECTO, rangoDeDias, sumarDias } from "./indicadores.reglas";
import type { CausaIncidencia, GravedadIncidencia, ParamsCalidadEjecucion } from "./types/calidad.types";

/* Reglas del dashboard Calidad (ST-385.3). La tasa, los conteos y el estado vienen del back. */

export const EVENTOS_POR_PAGINA = 10;
/** Tramos de la tendencia: cada uno es una consulta al mismo endpoint, nunca un cálculo en la pantalla. */
export const MAX_TRAMOS_TENDENCIA = 8;

export const CAUSAS: Record<CausaIncidencia, { etiqueta: string; color: string }> = {
  customer: { etiqueta: "Cliente", color: "#4f6fd6" },
  dispatch: { etiqueta: "Despacho / operación", color: "#e3a04a" },
  vehicle: { etiqueta: "Vehículo (avería confirmada)", color: "#d9546a" },
  product: { etiqueta: "Producto", color: "#2fa98c" },
  other: { etiqueta: "Sin confirmar", color: "#8a94a6" },
};

export const GRAVEDADES: Record<GravedadIncidencia, { etiqueta: string; color: string }> = {
  high: { etiqueta: "Alta", color: "#d9546a" },
  low: { etiqueta: "Baja", color: "#e3a04a" },
};

export const CAUSAS_ND_CALIDAD: Record<string, string> = {
  empty_cohort: "Ningún despacho empezó su ejecución en el período: no hay nada que medir.",
  execution_start_not_recorded: "Hay despachos del período sin su evento de salida: la tasa no se puede calcular todavía.",
};
export const causaNdCalidad = (causa: string | null | undefined) => (causa ? CAUSAS_ND_CALIDAD[causa] ?? causa : null);

/** Explica cuántos despachos iniciados registraron al menos una incidencia. */
export const fraseCalidad = (afectados: number, iniciados: number) =>
  `${afectados} de ${iniciados} despachos iniciados ${afectados === 1 ? "registró una incidencia" : "registraron incidencias"}`;

/** La causa con más despachos afectados (para la acción sugerida); null si no hubo incidencias. */
export function causaPrincipal(porCausa: readonly { key: CausaIncidencia; dispatchCount: number }[]): CausaIncidencia | null {
  const mayor = [...porCausa].sort((a, b) => b.dispatchCount - a.dispatchCount)[0];
  return mayor && mayor.dispatchCount > 0 ? mayor.key : null;
}

/**
 * Tramos del período para la tendencia: hasta 8, de igual cantidad de días, terminando en `hasta`.
 * Cada tramo se consulta al back con sus propias fechas.
 */
export function tramosDelPeriodo(desde: string, hasta: string, maximo = MAX_TRAMOS_TENDENCIA): { desde: string; hasta: string }[] {
  const dias = diasDelRango(desde, hasta);
  const largo = Math.max(1, Math.ceil(dias / maximo));
  const tramos: { desde: string; hasta: string }[] = [];
  for (let fin = hasta; fin >= desde; fin = sumarDias(fin, -largo)) {
    const inicio = sumarDias(fin, -(largo - 1));
    tramos.unshift({ desde: inicio < desde ? desde : inicio, hasta: fin });
  }
  return tramos;
}

/* ── Filtros en la URL ── */

export interface FiltrosCalidad {
  desde: string;
  hasta: string;
  zona: number | null;
  causa: CausaIncidencia | null;
  gravedad: GravedadIncidencia | null;
  intento: boolean | null;
  pagina: number;
  orden: "asc" | "desc";
}

export function leerFiltrosCalidad(url: URLSearchParams, ahora = Date.now()): FiltrosCalidad {
  const base = rangoDeDias(PERIODO_POR_DEFECTO, ahora);
  const desde = url.get("desde");
  const hasta = url.get("hasta");
  const causa = url.get("causa");
  const gravedad = url.get("gravedad");
  const intento = url.get("intento");
  return {
    desde: esFecha(desde) ? desde : base.desde,
    hasta: esFecha(hasta) ? hasta : base.hasta,
    zona: enteroPositivo(url.get("zona")),
    causa: causa && Object.prototype.hasOwnProperty.call(CAUSAS, causa) ? (causa as CausaIncidencia) : null,
    gravedad: gravedad && Object.prototype.hasOwnProperty.call(GRAVEDADES, gravedad) ? (gravedad as GravedadIncidencia) : null,
    intento: intento === "si" ? true : intento === "no" ? false : null,
    pagina: enteroPositivo(url.get("pagina")) ?? 1,
    orden: url.get("orden") === "asc" ? "asc" : "desc",
  };
}

export function escribirFiltrosCalidad(f: FiltrosCalidad, base: URLSearchParams): URLSearchParams {
  const url = new URLSearchParams(base);
  const poner = (clave: string, valor: string | number | null) => {
    if (valor === null || valor === "") url.delete(clave);
    else url.set(clave, String(valor));
  };
  poner("desde", f.desde);
  poner("hasta", f.hasta);
  poner("zona", f.zona);
  poner("causa", f.causa);
  poner("gravedad", f.gravedad);
  poner("intento", f.intento === null ? null : f.intento ? "si" : "no");
  poner("pagina", f.pagina > 1 ? f.pagina : null);
  poner("orden", f.orden === "asc" ? "asc" : null);
  return url;
}

export const hayFiltrosCalidad = (f: FiltrosCalidad) => Boolean(f.zona || f.causa || f.gravedad || f.intento !== null);

export function paramsCalidad(f: FiltrosCalidad, rango: { desde: string; hasta: string } = f): ParamsCalidadEjecucion {
  const params: ParamsCalidadEjecucion = { from: rango.desde, to: rango.hasta, page: f.pagina, limit: EVENTOS_POR_PAGINA, order: f.orden };
  if (f.zona) params.zoneId = f.zona;
  if (f.causa) params.causalClass = f.causa;
  if (f.gravedad) params.severity = f.gravedad;
  if (f.intento !== null) params.countsAsAttempt = f.intento;
  return params;
}
