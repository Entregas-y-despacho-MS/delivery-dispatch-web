import { enteroPositivo, esFecha, PERIODO_POR_DEFECTO, rangoDeDias } from "./indicadores.reglas";
import type { CategoriaCita, CategoriaRma, ParamsCitas, ParamsRma } from "./types/recojos.types";

/*
 * Reglas del dashboard Recojos y devoluciones (ST-387.3). Dos secciones con filtros separados: una puede mostrar
 * su avance aunque la otra esté cargando, vacía o con error.
 */

export const DETALLE_POR_PAGINA = 10;

export interface PuntoTendenciaRma {
  mediana: number | null;
  abiertas: number | null;
  duracionDias: number | null;
}

/** No interpreta una mediana menor como progreso general cuando crece la cohorte abierta. */
export function hayTendenciaMixtaRma(puntos: readonly PuntoTendenciaRma[]): boolean {
  return puntos.some((actual, indice) => {
    if (indice === 0) return false;
    const anterior = puntos[indice - 1];
    return anterior.mediana !== null && actual.mediana !== null
      && anterior.abiertas !== null && actual.abiertas !== null
      && anterior.duracionDias !== null && actual.duracionDias === anterior.duracionDias
      && actual.mediana < anterior.mediana
      && actual.abiertas > anterior.abiertas;
  });
}

/** Categorías de la cita: las cinco primeras forman el denominador; las demás quedan fuera de la tasa. */
export const CATEGORIAS_CITA: Record<CategoriaCita, { etiqueta: string; color: string; enTasa: boolean }> = {
  onTime: { etiqueta: "A tiempo", color: "#1f9d86", enTasa: true },
  late: { etiqueta: "Tardíos", color: "#e3a04a", enTasa: true },
  failed: { etiqueta: "Fallidos", color: "#b83250", enTasa: true },
  pendingOverdue: { etiqueta: "Pendientes vencidos", color: "#d9546a", enTasa: true },
  cancelledAfterExpiry: { etiqueta: "Cancelados tras vencer", color: "#7c5cd6", enTasa: true },
  notDue: { etiqueta: "Cita por venir", color: "#8a94a6", enTasa: false },
  cancelledBeforeExpiry: { etiqueta: "Cancelados antes de vencer", color: "#8a94a6", enTasa: false },
  unknownTiming: { etiqueta: "Hora de recojo desconocida", color: "#8a94a6", enTasa: false },
};

export const CATEGORIAS_RMA: Record<CategoriaRma, string> = {
  received: "Recibida",
  receivedWithoutApproval: "Recibida sin aprobación",
  inconsistentDates: "Fechas inconsistentes",
  open: "Abierta",
  failed: "Recojo fallido",
  cancelled: "Cancelada",
};

export const CAUSAS_ND_RECOJOS: Record<string, string> = {
  empty_cohort: "No hay casos en el período: no hay nada que medir.",
  missing_timestamp: "Los recojos vencidos dicen que se recogieron pero no tienen la hora de custodia.",
  no_received_cases: "Todavía no se recibió ninguna devolución del período.",
  missing_approval: "Las devoluciones recibidas no tienen la aprobación de Inventarios: no hay reloj.",
};
export const causaNdRecojos = (causa: string | null | undefined) => (causa ? CAUSAS_ND_RECOJOS[causa] ?? causa : null);

const dias = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** 3.4 → «3,4 días»; null → «N/D». */
export const formatearDias = (valor: number | null) => (valor === null ? "N/D" : `${dias.format(valor)} ${valor === 1 ? "día" : "días"}`);

/** Fecha que asigna cada cita a la cohorte del KPI 6. */
export function etiquetaFechaBaseCitas(dateBasis: string): string {
  if (dateBasis === "window_end") return "Cohorte: fin de la ventana aceptada (fechas locales de Bolivia, incluidos ambos extremos).";
  return "Cohorte: fecha de cita informada por el servicio (fechas locales de Bolivia, incluidos ambos extremos).";
}

/** La cohorte RMA usa recepción para recibidas y aprobación para casos aún sin recibir. */
export function etiquetaFechaBaseRma(dateBasis: string): string {
  if (dateBasis === "received_at_or_approved_at") {
    return "Cohorte: recepción física para las recibidas; aprobación de Inventarios para las no recibidas (fechas locales de Bolivia, incluidos ambos extremos).";
  }
  return "Cohorte: fecha de cohorte informada por el servicio para RMA recibidas y no recibidas (fechas locales de Bolivia, incluidos ambos extremos).";
}

/** «46 de 50 citas vencidas cumplidas». */
export const fraseCitas = (numerador: number, denominador: number) => `${numerador} de ${denominador} citas vencidas cumplidas`;

/** «Mediana de 26 devoluciones recibidas». */
export const fraseRma = (n: number) => `Mediana de ${n} ${n === 1 ? "devolución recibida" : "devoluciones recibidas"}`;

/** Las abiertas no se esconden detrás de la mediana. */
export function detalleAbiertas(abiertas: { count: number; oldestAgeDays: number | null }): string {
  if (abiertas.count === 0) return "Sin devoluciones abiertas aprobadas en el período";
  const vieja = abiertas.oldestAgeDays === null ? "" : `; la más antigua lleva ${formatearDias(abiertas.oldestAgeDays)}`;
  return `${abiertas.count} ${abiertas.count === 1 ? "abierta" : "abiertas"} aprobadas en el período${vieja}`;
}

/* ── Filtros en la URL: período común y filtros propios de cada sección ── */

export interface FiltrosRecojos {
  desde: string;
  hasta: string;
  proveedor: string;
  almacenCita: number | null;
  categoriaCita: CategoriaCita | null;
  paginaCita: number;
  almacenRma: number | null;
  categoriaRma: CategoriaRma | null;
  paginaRma: number;
}

export function leerFiltrosRecojos(url: URLSearchParams, ahora = Date.now()): FiltrosRecojos {
  const base = rangoDeDias(PERIODO_POR_DEFECTO, ahora);
  const desde = url.get("desde");
  const hasta = url.get("hasta");
  const categoriaCita = url.get("categoriaCita");
  const categoriaRma = url.get("categoriaRma");
  return {
    desde: esFecha(desde) ? desde : base.desde,
    hasta: esFecha(hasta) ? hasta : base.hasta,
    proveedor: (url.get("proveedor") ?? "").slice(0, 64),
    almacenCita: enteroPositivo(url.get("almacenCita")),
    categoriaCita: categoriaCita && Object.prototype.hasOwnProperty.call(CATEGORIAS_CITA, categoriaCita) ? (categoriaCita as CategoriaCita) : null,
    paginaCita: enteroPositivo(url.get("paginaCita")) ?? 1,
    almacenRma: enteroPositivo(url.get("almacenRma")),
    categoriaRma: categoriaRma && Object.prototype.hasOwnProperty.call(CATEGORIAS_RMA, categoriaRma) ? (categoriaRma as CategoriaRma) : null,
    paginaRma: enteroPositivo(url.get("paginaRma")) ?? 1,
  };
}

export function escribirFiltrosRecojos(f: FiltrosRecojos, base: URLSearchParams): URLSearchParams {
  const url = new URLSearchParams(base);
  const poner = (clave: string, valor: string | number | null) => {
    if (valor === null || valor === "") url.delete(clave);
    else url.set(clave, String(valor));
  };
  poner("desde", f.desde);
  poner("hasta", f.hasta);
  poner("proveedor", f.proveedor.trim());
  poner("almacenCita", f.almacenCita);
  poner("categoriaCita", f.categoriaCita);
  poner("paginaCita", f.paginaCita > 1 ? f.paginaCita : null);
  poner("almacenRma", f.almacenRma);
  poner("categoriaRma", f.categoriaRma);
  poner("paginaRma", f.paginaRma > 1 ? f.paginaRma : null);
  return url;
}

export const hayFiltrosCitas = (f: FiltrosRecojos) => Boolean(f.proveedor.trim() || f.almacenCita);
export const hayFiltrosRma = (f: FiltrosRecojos) => Boolean(f.almacenRma);

export function paramsCitas(f: FiltrosRecojos, rango: { desde: string; hasta: string } = f): ParamsCitas {
  const params: ParamsCitas = { from: rango.desde, to: rango.hasta, page: f.paginaCita, limit: DETALLE_POR_PAGINA };
  if (f.proveedor.trim()) params.supplierId = f.proveedor.trim();
  if (f.almacenCita) params.warehouseId = f.almacenCita;
  if (f.categoriaCita) params.category = f.categoriaCita;
  return params;
}

export function paramsRma(f: FiltrosRecojos, rango: { desde: string; hasta: string } = f): ParamsRma {
  const params: ParamsRma = { from: rango.desde, to: rango.hasta, page: f.paginaRma, limit: DETALLE_POR_PAGINA };
  if (f.almacenRma) params.warehouseId = f.almacenRma;
  if (f.categoriaRma) params.category = f.categoriaRma;
  return params;
}
