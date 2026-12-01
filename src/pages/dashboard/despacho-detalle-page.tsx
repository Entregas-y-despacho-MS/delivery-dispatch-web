import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Ban, CalendarClock, FileSearch, PackageSearch } from "lucide-react";

import { useMotivosReprogramacion } from "@/domains/catalogos";
import { useParametrosOperativos } from "@/domains/configuracion";
import {
  CancelarDespachoDialog,
  DespachoFicha,
  generarFranjas,
  mensajeErrorAccionCotejo,
  mensajeErrorReprogramacion,
  motivoNoCancelable,
  puedeReprogramar,
  ReprogramarDespachoDialog,
  useCancelarDespacho,
  useDespachoDetalle,
  useReprogramacionDespacho,
} from "@/domains/despachos";
import { PageHeader } from "@/shared/components/common/page-header";
import { ErrorAlert } from "@/shared/components/feedback/error-alert";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { parseApiError } from "@/shared/lib/api-error";
import { ROLES, hasRole } from "@/config/roles";
import { RequireRole } from "@/shared/guards/require-role";
import { useAuthStore } from "@/shared/store/use-auth-store";
import { recuperarRetornoDashboard } from "./retorno-planificacion";

const MOTIVOS_PARAMS = { page: 1, limit: 100, active: true };
/** Valor por defecto de max_delivery_attempts si el parámetro todavía no está definido. */
const LIMITE_POR_DEFECTO = 3;

/**
 * Ficha 360° del despacho (ST-56.1, RF-A09) con la reprogramación del coordinador (ST-52.1, RF-A05) y la
 * cancelación antes de que salga la ruta (ST-241.4).
 */
export default function DespachoDetallePage() {
  const location = useLocation();
  const roleId = useAuthStore((state) => state.user?.rol.id);
  const { id } = useParams<{ id: string }>();
  const despachoId = Number(id);
  const valido = Number.isInteger(despachoId) && despachoId > 0;
  const detalle = useDespachoDetalle(valido ? despachoId : null);
  const retorno = recuperarRetornoDashboard(new URLSearchParams(location.search).get("returnTo"));
  const [reprogramando, setReprogramando] = useState(false);
  const noExiste = !valido || (detalle.isError && parseApiError(detalle.error).status === 404);

  const { reprogramar, devolver } = useReprogramacionDespacho(despachoId);
  const { valores } = useParametrosOperativos(hasRole(roleId, [ROLES.COORDINADOR]));
  const franjas = useMemo(() => generarFranjas(valores), [valores]);
  const limiteIntentos = Number(valores.max_delivery_attempts) || LIMITE_POR_DEFECTO;
  const motivosCatalogo = useMotivosReprogramacion(MOTIVOS_PARAMS);
  const motivos = useMemo(
    () => motivosCatalogo.data.filter((motivo) => motivo.active).map(({ code, name }) => ({ code, name })),
    [motivosCatalogo.data],
  );
  const errorAccion = reprogramar.error ?? devolver.error;
  const [cancelando, setCancelando] = useState(false);
  const cancelar = useCancelarDespacho();
  const abrirCancelar = (abierto: boolean) => {
    cancelar.reset();
    setCancelando(abierto);
  };

  const abrir = (abierto: boolean) => {
    reprogramar.reset();
    devolver.reset();
    setReprogramando(abierto);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operación"
        title="Ficha del despacho"
        icon={PackageSearch}
        description="Trazabilidad completa del pedido: datos, línea de tiempo, evidencias e incidencias."
      />
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to={retorno?.ruta ?? "/app/tablero"}><ArrowLeft aria-hidden /> {retorno ? `Volver a ${retorno.etiqueta}` : "Volver al tablero"}</Link>
      </Button>

      <div className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
        {noExiste ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <FileSearch className="size-8" aria-hidden />
            <p>Este despacho no existe o el enlace está mal escrito.</p>
          </div>
        ) : detalle.isPending ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : detalle.isError ? (
          <ErrorAlert error={detalle.error} onRetry={() => detalle.refetch()} isRetrying={detalle.isFetching} />
        ) : (
          <>
            <DespachoFicha
              despacho={detalle.data}
              onRenovar={() => void detalle.refetch()}
              renovando={detalle.isFetching}
              acciones={(
                <RequireRole roles={[ROLES.COORDINADOR]}>
                  {puedeReprogramar(detalle.data.status.name) && (
                    <Button type="button" onClick={() => abrir(true)}>
                      <CalendarClock aria-hidden /> Reprogramar
                    </Button>
                  )}
                  <BotonCancelar motivo={motivoNoCancelable(detalle.data.status.name)} onClick={() => abrirCancelar(true)} />
                </RequireRole>
              )}
            />
            <RequireRole roles={[ROLES.COORDINADOR]}>
              <CancelarDespachoDialog
                abierto={cancelando}
                onOpenChange={abrirCancelar}
                codigo={detalle.data.trackingCode ?? detalle.data.sourceOrderRef}
                enviando={cancelar.isPending}
                error={cancelar.error ? mensajeErrorAccionCotejo(parseApiError(cancelar.error)) : null}
                onConfirmar={(causal) => cancelar.mutate({ id: despachoId, causal }, { onSuccess: () => setCancelando(false) })}
              />
              <ReprogramarDespachoDialog
                abierto={reprogramando}
                onOpenChange={abrir}
                despacho={detalle.data}
                motivos={motivos}
                franjas={franjas}
                limiteIntentos={limiteIntentos}
                enviando={reprogramar.isPending}
                devolviendo={devolver.isPending}
                error={errorAccion ? mensajeErrorReprogramacion(parseApiError(errorAccion)) : null}
                onReprogramar={(payload) => reprogramar.mutate(payload, { onSuccess: () => setReprogramando(false) })}
                onDevolver={(notas) => devolver.mutate(notas, { onSuccess: () => setReprogramando(false) })}
                onRenovarFotos={() => void detalle.refetch()}
                renovandoFotos={detalle.isFetching}
              />
            </RequireRole>
          </>
        )}
      </div>
    </div>
  );
}

/** «Cancelar despacho»: deshabilitado (con el motivo a la vista) cuando la ruta ya salió. */
function BotonCancelar({ motivo, onClick }: { motivo: string | null; onClick: () => void }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <Button type="button" variant="destructive" onClick={onClick} disabled={motivo !== null} aria-describedby={motivo ? "cancelar-motivo" : undefined}>
        <Ban aria-hidden /> Cancelar despacho
      </Button>
      {motivo && <span id="cancelar-motivo" className="max-w-xs text-xs text-muted-foreground">{motivo}</span>}
    </span>
  );
}
