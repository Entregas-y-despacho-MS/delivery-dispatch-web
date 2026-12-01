import type { ReactNode } from "react";
import { RotateCw } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { MENSAJE_PERIODO, PERIODOS, periodoDelRango, rangoDeDias, type ProblemaPeriodo } from "../indicadores.reglas";

export const CLASE_SELECT_INDICADOR = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function CampoIndicador({ id, etiqueta, children }: { id: string; etiqueta: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{etiqueta}</label>
      {children}
    </div>
  );
}

/** Selector rápido de período (arriba a la derecha del mockup): 7, 30 o 90 días hasta hoy, o personalizado. */
export function SelectorPeriodo({ id, desde, hasta, onCambiar }: { id: string; desde: string; hasta: string; onCambiar: (rango: { desde: string; hasta: string }) => void }) {
  const actual = periodoDelRango(desde, hasta);
  return (
    <select id={id} aria-label="Período" className="h-10 rounded-lg border border-input bg-background px-4 text-sm font-semibold shadow-xs"
      value={actual ?? "personalizado"}
      onChange={(e) => e.target.value !== "personalizado" && onCambiar(rangoDeDias(Number(e.target.value)))}>
      {PERIODOS.map((p) => <option key={p.dias} value={p.dias}>{p.etiqueta}</option>)}
      <option value="personalizado" disabled={actual !== null}>Personalizado</option>
    </select>
  );
}

interface FiltrosIndicadorProps {
  prefijo: string;
  desde: string;
  hasta: string;
  problema: ProblemaPeriodo | null;
  onPeriodo: (cambios: { desde?: string; hasta?: string }) => void;
  /** Filtros propios del indicador (zona, nivel, causa...). */
  children?: ReactNode;
  hayFiltros: boolean;
  onLimpiar: () => void;
  onRefrescar: () => void;
  refrescando: boolean;
  /** Botón «Ver detalle» u otras acciones. */
  acciones?: ReactNode;
}

/** «Explorar datos»: período exacto y filtros del indicador, todos en la URL. */
export function FiltrosIndicador({ prefijo, desde, hasta, problema, onPeriodo, children, hayFiltros, onLimpiar, onRefrescar, refrescando, acciones }: FiltrosIndicadorProps) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm" aria-label="Explorar datos">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Explorar datos</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <CampoIndicador id={`${prefijo}-desde`} etiqueta="Desde">
          <Input id={`${prefijo}-desde`} type="date" value={desde} max={hasta} aria-invalid={problema !== null || undefined}
            onChange={(e) => e.target.value && onPeriodo({ desde: e.target.value })} />
        </CampoIndicador>
        <CampoIndicador id={`${prefijo}-hasta`} etiqueta="Hasta (incluido)">
          <Input id={`${prefijo}-hasta`} type="date" value={hasta} min={desde} aria-invalid={problema !== null || undefined}
            onChange={(e) => e.target.value && onPeriodo({ hasta: e.target.value })} />
        </CampoIndicador>
        {children}
      </div>
      {problema && <p role="alert" className="text-sm text-destructive">{MENSAJE_PERIODO[problema]}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {hayFiltros && <Button type="button" variant="ghost" size="sm" onClick={onLimpiar}>Quitar filtros</Button>}
          <Button type="button" variant="outline" size="sm" onClick={onRefrescar} disabled={refrescando}>
            <RotateCw className={refrescando ? "animate-spin" : undefined} aria-hidden /> Actualizar
          </Button>
        </div>
        {acciones}
      </div>
    </section>
  );
}
