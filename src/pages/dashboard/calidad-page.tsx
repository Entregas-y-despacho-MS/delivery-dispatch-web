import { useMemo } from "react";

import { useZonas } from "@/domains/catalogos";
import { CalidadTablero } from "@/domains/indicadores";

const CATALOGO_PARAMS = { page: 1, limit: 100 };

/** Calidad e incidencias (ST-385.3, ES-385): despachos ejecutados con incidencia, para coordinador y supervisor. */
export default function CalidadPage() {
  const zonas = useZonas(CATALOGO_PARAMS);
  const opcionesZona = useMemo(() => zonas.data.map((z) => ({ id: z.id, nombre: z.name })), [zonas.data]);
  return (
    <CalidadTablero
      zonas={opcionesZona}
      errorZonas={zonas.isError ? zonas.error : null}
      cargandoZonas={zonas.isFetching}
      onReintentarZonas={() => void zonas.refetch()}
    />
  );
}
