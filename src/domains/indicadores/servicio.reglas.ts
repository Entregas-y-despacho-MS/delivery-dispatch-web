import { enteroPositivo, esFecha, PERIODO_POR_DEFECTO, rangoDeDias } from "./indicadores.reglas";
import type { CausaNdOtd, ClasesOtd, DimensionOtd, GranularidadOtd, ParamsOtd, ResultadoCasoOtd } from "./types/servicio.types";

/* Reglas del dashboard Servicio y promesas (ST-383.3). La UI no recalcula el OTD: solo lo presenta. */

export const CASOS_POR_PAGINA = 10;

export const CAUSAS_ND_OTD: Record<string, string> = {
  no_valid_cohort: "Ninguna promesa venció en el período: no hay nada que medir.",
  history_coverage_incomplete: "Hay entregas notificadas sin historial de promesa: no se pueden medir todavía.",
};
export const causaNdOtd = (causa: CausaNdOtd | null | undefined) => (causa ? CAUSAS_ND_OTD[causa] ?? causa : null);

export const CLASES_OTD: { clave: keyof ClasesOtd; etiqueta: string; color: string }[] = [
  { clave: "onTime", etiqueta: "A tiempo", color: "var(--chart-2)" },
  { clave: "late", etiqueta: "Entregas tardías", color: "#f5a524" },
  { clave: "openOverdue", etiqueta: "Abiertos vencidos", color: "#d9546a" },
  { clave: "closedUndelivered", etiqueta: "Cerrados sin entrega", color: "#7c5cd6" },
];

export const RESULTADOS_CASO: Record<ResultadoCasoOtd, string> = {
  on_time: "A tiempo",
  late: "Tardía",
  open_overdue: "Abierto vencido",
  closed_undelivered: "Cerrado sin entrega",
  excluded_by_cancellation: "Excluido por cancelación",
};

export const TURNOS: Record<string, string> = { morning: "Mañana", afternoon: "Tarde" };

/** Casos fuera de plazo: todo lo que no fue a tiempo (lo que la tarjeta resta del 100 %). */
export const fueraDePlazo = (c: ClasesOtd) => c.late + c.openOverdue + c.closedUndelivered;

/** «82 de cada 100 promesas se cumplieron» (redondeado hacia abajo, como lo leería el cliente). */
export const deCadaCien = (porcentaje: number) => `${Math.floor(porcentaje)} de cada 100 promesas se cumplieron`;

/** Semanas cuando el rango es largo, días cuando es corto (para que la tendencia se pueda leer). */
export const granularidadPara = (dias: number): GranularidadOtd => (dias > 14 ? "week" : "day");

/**
 * Zonas a revisar primero: por volumen de casos fuera de plazo y luego por denominador, no solo por porcentaje
 * (una zona chica con 50 % pesa menos que una grande con 80 %). Las filas N/D van al final.
 */
export function ordenarZonasPrioritarias<T extends ClasesOtd & { denominator: number; percentage: number | null }>(filas: readonly T[]): T[] {
  return [...filas].sort((a, b) =>
    Number(a.percentage === null) - Number(b.percentage === null)
    || fueraDePlazo(b) - fueraDePlazo(a)
    || b.denominator - a.denominator);
}

/** Sugerencia de acción según el estado que calculó el back. */
export function accionSugerida(estado: string | null, clases: ClasesOtd | null): string | null {
  if (!clases || (estado !== "critical" && estado !== "warning")) return null;
  return clases.openOverdue >= clases.late ? "Cerrar los abiertos vencidos" : "Corregir zonas y turnos con más tardías";
}

/* ── Filtros en la URL ── */

export interface FiltrosServicio {
  desde: string;
  hasta: string;
  zona: number | null;
  nivel: number | null;
  detalle: boolean;
  resultado: ResultadoCasoOtd | null;
  pagina: number;
}

export function leerFiltrosServicio(url: URLSearchParams, ahora = Date.now()): FiltrosServicio {
  const base = rangoDeDias(PERIODO_POR_DEFECTO, ahora);
  const desde = url.get("desde");
  const hasta = url.get("hasta");
  const resultado = url.get("resultado");
  return {
    desde: esFecha(desde) ? desde : base.desde,
    hasta: esFecha(hasta) ? hasta : base.hasta,
    zona: enteroPositivo(url.get("zona")),
    nivel: enteroPositivo(url.get("nivel")),
    detalle: url.get("detalle") === "1",
    resultado: resultado && resultado in RESULTADOS_CASO ? (resultado as ResultadoCasoOtd) : null,
    pagina: enteroPositivo(url.get("pagina")) ?? 1,
  };
}

export function escribirFiltrosServicio(f: FiltrosServicio, base: URLSearchParams): URLSearchParams {
  const url = new URLSearchParams(base);
  const poner = (clave: string, valor: string | number | null) => {
    if (valor === null || valor === "") url.delete(clave);
    else url.set(clave, String(valor));
  };
  poner("desde", f.desde);
  poner("hasta", f.hasta);
  poner("zona", f.zona);
  poner("nivel", f.nivel);
  poner("detalle", f.detalle ? 1 : null);
  poner("resultado", f.resultado);
  poner("pagina", f.pagina > 1 ? f.pagina : null);
  return url;
}

export const hayFiltrosServicio = (f: FiltrosServicio) => Boolean(f.zona || f.nivel);

export function paramsOtd(f: FiltrosServicio): ParamsOtd {
  const params: ParamsOtd = { from: f.desde, to: f.hasta };
  if (f.zona) params.zoneId = f.zona;
  if (f.nivel) params.serviceLevelId = f.nivel;
  return params;
}

export const DIMENSION_ZONAS: DimensionOtd = "zone";
export const DIMENSION_NIVELES: DimensionOtd = "serviceLevel";

/** Opciones que el endpoint OTD ya permite consultar a coordinador y supervisor. */
export function opcionesDesdeDesglose(
  filas: readonly { key: string | null; label: string | null }[],
  tipo: "Zona" | "Nivel",
) {
  return filas
    .flatMap(({ key, label }) => {
      const id = key === null ? Number.NaN : Number(key);
      if (!Number.isSafeInteger(id) || id <= 0) return [];
      return [{ id, nombre: label?.trim() || `${tipo} #${id}` }];
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
