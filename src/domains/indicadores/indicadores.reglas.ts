import type { ApiError } from "@/shared/lib/api-error";
import type { EvaluacionKpi } from "./types/kpi.types";

/*
 * Reglas compartidas de los dashboards de indicadores: período, fechas de Bolivia, formato y textos de estado.
 * Los valores y los estados vienen del back; aquí solo se presentan.
 */

export const ND = "N/D";
export const SIN_DATOS = "Sin datos";

const MS_DIA = 86_400_000;
/** Día de Bolivia (UTC−4, sin horario de verano) en AAAA-MM-DD. */
export const hoyBolivia = (ahora = Date.now()) => new Date(ahora - 4 * 3_600_000).toISOString().slice(0, 10);
export const sumarDias = (dia: string, dias: number) => new Date(Date.parse(`${dia}T00:00:00Z`) + dias * MS_DIA).toISOString().slice(0, 10);
export const diasDelRango = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_DIA) + 1;

/** Períodos rápidos del selector de arriba a la derecha (mockup «30 días»). */
export const PERIODOS = [
  { dias: 7, etiqueta: "7 días" },
  { dias: 30, etiqueta: "30 días" },
  { dias: 90, etiqueta: "90 días" },
] as const;
export const PERIODO_POR_DEFECTO = 30;
export const MAX_DIAS_PERIODO = 366;

export const rangoDeDias = (dias: number, ahora = Date.now()) => {
  const hasta = hoyBolivia(ahora);
  return { desde: sumarDias(hasta, -(dias - 1)), hasta };
};

/** El preset que coincide con el rango, si alguno termina hoy. */
export function periodoDelRango(desde: string, hasta: string, ahora = Date.now()): number | null {
  if (hasta !== hoyBolivia(ahora)) return null;
  const dias = diasDelRango(desde, hasta);
  return PERIODOS.some((p) => p.dias === dias) ? dias : null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const esFecha = (valor: string | null): valor is string => valor !== null && FECHA.test(valor);
export const enteroPositivo = (valor: string | null) => (valor && /^\d+$/.test(valor) && Number(valor) > 0 ? Number(valor) : null);

export type ProblemaPeriodo = "invertido" | "muy-largo";

export function problemaPeriodo(desde: string, hasta: string): ProblemaPeriodo | null {
  if (desde > hasta) return "invertido";
  if (diasDelRango(desde, hasta) > MAX_DIAS_PERIODO) return "muy-largo";
  return null;
}

export const MENSAJE_PERIODO: Record<ProblemaPeriodo, string> = {
  invertido: "La fecha «Desde» no puede ser posterior a «Hasta».",
  "muy-largo": `El período no puede pasar de ${MAX_DIAS_PERIODO} días.`,
};

const porcentaje = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const entero = new Intl.NumberFormat("es-BO");

/** 82.2 → «82,2 %»; null → «N/D». */
export const formatearPorcentaje = (valor: number | null) => (valor === null ? ND : `${porcentaje.format(valor)} %`);
export const formatearEntero = (valor: number) => entero.format(valor);

const fechaCorta = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", timeZone: "UTC" });
/** «2026-11-09» → «9 nov.». En UTC para no correr el día. */
export const formatearDia = (dia: string) => fechaCorta.format(new Date(`${dia}T00:00:00Z`));

const fechaHora = new Intl.DateTimeFormat("es-BO", {
  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/La_Paz",
});
export const formatearMomento = (valor: string | null) => (valor ? fechaHora.format(new Date(valor)) : "—");

/** 95 → «1 h 35 min»; 3000 → «2 d 2 h». */
export function formatearMinutos(minutos: number | null): string {
  if (minutos === null) return "—";
  const total = Math.max(0, Math.round(minutos));
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const resto = total % 60;
    return resto ? `${Math.floor(total / 60)} h ${resto} min` : `${Math.floor(total / 60)} h`;
  }
  const horas = Math.floor((total % 1440) / 60);
  return horas ? `${Math.floor(total / 1440)} d ${horas} h` : `${Math.floor(total / 1440)} d`;
}

const MOTIVOS_ESTADO: Record<string, string> = {
  no_rule: "Todavía no hay una meta aprobada para este indicador: el valor es solo informativo.",
  no_cases: "No hubo casos que medir en el período.",
  value_unavailable: "El valor no se pudo calcular (N/D).",
  sample_below_minimum: "La muestra es menor al mínimo de la regla: no se compara contra la meta.",
};

/** Por qué la tarjeta está en Sin datos o Informativo; null si se evaluó contra la meta. */
export const motivoEstado = (evaluacion: Pick<EvaluacionKpi, "reason"> | null) =>
  evaluacion?.reason ? MOTIVOS_ESTADO[evaluacion.reason] ?? evaluacion.reason : null;

/** La meta solo se muestra si hay una regla aprobada vigente; nunca se inventa. */
export const metaAprobada = (evaluacion: EvaluacionKpi | null) =>
  evaluacion?.rule ? { meta: evaluacion.rule.targetValue, critico: evaluacion.rule.criticalValue } : null;

/** Errores comunes de los reportes de indicadores. */
export function mensajeErrorIndicador(error: ApiError, nombre: string): string {
  if (error.status === 403) return `Tu rol no tiene acceso a ${nombre}.`;
  if (error.code === "INVALID_DATE_RANGE") return MENSAJE_PERIODO.invertido;
  if (error.code === "DATE_RANGE_TOO_LARGE") return MENSAJE_PERIODO["muy-largo"];
  if (error.kind === "validation") return "Algún filtro no es válido. Revisa el período y vuelve a intentar.";
  if (error.kind === "network") return "No pudimos conectarnos con el servidor. Revisa tu conexión.";
  return `No pudimos cargar ${nombre}. Intenta de nuevo.`;
}
