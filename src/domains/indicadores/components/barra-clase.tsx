/** Barra horizontal con su cantidad: proporción respecto del total, nunca una escala inventada. */
export function BarraClase({ etiqueta, cantidad, total, color, ariaValueText }: {
  etiqueta: string;
  cantidad: number;
  total: number;
  color: string;
  ariaValueText?: string;
}) {
  const ancho = total > 0 ? Math.max(cantidad > 0 ? 2 : 0, (cantidad / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-end justify-between gap-3">
        <span className="text-sm font-medium">{etiqueta}</span>
        <span className="text-xl font-bold tabular-nums">{cantidad}</span>
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={cantidad}
        aria-valuetext={ariaValueText}
      >
        <div className="h-full rounded-full" style={{ width: `${ancho}%`, background: color }} />
      </div>
    </div>
  );
}
