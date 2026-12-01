import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Settings2 } from "lucide-react";

import { semanticStatus, type KpiSemanticStatus } from "@/domains/kpi-rules";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { formatearPorcentaje, motivoEstado } from "../indicadores.reglas";
import type { EvaluacionKpi } from "../types/kpi.types";

/** Línea chica de tendencia dentro de la tarjeta. Los puntos N/D cortan la línea en vez de caer a cero. */
export function MiniTendencia({ valores, className, descripcionAccesible }: {
  valores: readonly (number | null)[];
  className?: string;
  descripcionAccesible?: string;
}) {
  const conValor = valores.filter((v): v is number => v !== null);
  if (conValor.length < 2) {
    return descripcionAccesible ? <span className="sr-only">{descripcionAccesible} No hay suficientes puntos para dibujar la tendencia.</span> : null;
  }
  const min = Math.min(...conValor);
  const max = Math.max(...conValor);
  const rango = max - min || 1;
  const ancho = 120;
  const alto = 32;
  const paso = ancho / Math.max(1, valores.length - 1);
  const tramos: string[] = [];
  let actual: string[] = [];
  valores.forEach((v, i) => {
    if (v === null) {
      if (actual.length > 1) tramos.push(actual.join(" "));
      actual = [];
      return;
    }
    actual.push(`${(i * paso).toFixed(1)},${(alto - ((v - min) / rango) * (alto - 4) - 2).toFixed(1)}`);
  });
  if (actual.length > 1) tramos.push(actual.join(" "));
  return (
    <div role={descripcionAccesible ? "img" : undefined} aria-label={descripcionAccesible}>
      <svg viewBox={`0 0 ${ancho} ${alto}`} className={cn("h-8 w-28", className)} aria-hidden="true">
        {tramos.map((puntos) => <polyline key={puntos} points={puntos} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />)}
      </svg>
    </div>
  );
}

/** Píldora blanca con el estado en texto: el color nunca va solo. */
export function EstadoKpiPildora({ etiqueta }: { etiqueta: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-900">
      <span className="size-1.5 rounded-full bg-current" aria-hidden /> {etiqueta}
    </span>
  );
}

interface TarjetaKpiProps {
  /** «KPI 01». */
  codigo: string;
  titulo: string;
  /** Valor ya formateado tal como lo mandó el back («82,2 %», «N/D»). */
  valor: string;
  /** Lectura en palabras («82 de cada 100 promesas se cumplieron»). */
  frase?: ReactNode;
  /** Numerador, denominador y n. */
  detalle?: ReactNode;
  /** Evaluación del back contra la regla vigente; null si no corresponde (p. ej. un corte por nivel). */
  evaluacion: EvaluacionKpi | null;
  /** Por qué no hay evaluación cuando `evaluacion` es null. */
  sinEvaluacion?: string;
  tendencia?: readonly (number | null)[];
  tendenciaLabel?: string;
  accion?: string | null;
  cargando?: boolean;
  /** Cómo se escriben la meta y el límite de la regla («82,0 %», «3,0 días»). Por defecto, porcentaje. */
  formatoMeta?: (valor: number) => string;
}

/** Dónde se consultan y editan las reglas (ES-388): coordinador y supervisor la pueden leer. */
const RUTA_REGLAS = "/app/configuracion/kpis";

/**
 * Tarjeta principal de un indicador (ES-383/385/387): color sólido semántico que decide el back (ES-388), etiqueta
 * en texto, valor, lectura, numerador/denominador y tendencia. Sin meta aprobada queda en Informativo.
 */
export function TarjetaKpi({ codigo, titulo, valor, frase, detalle, evaluacion, sinEvaluacion, tendencia, tendenciaLabel, accion, cargando, formatoMeta = formatearPorcentaje }: TarjetaKpiProps) {
  if (cargando) return <Skeleton className="h-56 w-full rounded-2xl" role="status" aria-live="polite" aria-label={`Cargando ${titulo}`} />;
  const estado: KpiSemanticStatus = evaluacion?.status ?? "informative";
  const leyenda = semanticStatus(estado);
  const etiqueta = evaluacion?.label ?? (sinEvaluacion ? "Sin evaluar" : leyenda.label);
  const motivo = evaluacion ? motivoEstado(evaluacion) : sinEvaluacion ?? null;
  const regla = evaluacion?.rule ?? null;
  return (
    <section
      className={cn("relative flex flex-col gap-3 overflow-hidden rounded-2xl border p-5 shadow-sm", leyenda.className)}
      aria-label={`${codigo} ${titulo}: ${valor}, ${etiqueta}`}
      data-estado={estado}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold">{codigo} / {titulo}</h2>
        <EstadoKpiPildora etiqueta={etiqueta} />
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">{valor}</p>
        {tendencia && <MiniTendencia valores={tendencia} className="text-white/90" descripcionAccesible={tendenciaLabel} />}
      </div>
      {frase && <p className="text-sm font-semibold">{frase}</p>}
      {detalle && <p className="text-xs">{detalle}</p>}
      {motivo && <p className="text-xs">{motivo}</p>}
      <p className="flex flex-wrap items-center gap-x-2 text-xs">
        {regla
          ? <span>{`Meta ${formatoMeta(regla.targetValue)} · crítico ${formatoMeta(regla.criticalValue)} · regla v${regla.ruleVersionId}`}</span>
          : <span>Sin meta aprobada</span>}
        <Link to={RUTA_REGLAS} className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
          <Settings2 className="size-3" aria-hidden /> Ver reglas KPI
        </Link>
      </p>
      {accion && (
        <p className="mt-auto flex items-center gap-1 border-t border-white/40 pt-3 text-xs font-semibold">
          ACCIÓN <ArrowRight className="size-3.5" aria-hidden /> {accion}
        </p>
      )}
    </section>
  );
}
