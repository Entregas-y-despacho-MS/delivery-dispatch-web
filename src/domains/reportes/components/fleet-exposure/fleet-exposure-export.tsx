import { FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/components/ui/button";
import { descargarArchivo } from "../../reportes.exportar";
import { generarXlsx, TIPO_XLSX } from "../../reportes.xlsx";
import {
  fleetExposureCsv,
  fleetExposureFileName,
  fleetExposureWorksheets,
  type FleetExposureExportData,
} from "../../fleet-exposure.export";

export function FleetExposureExport({ data, disabled = false }: { data: FleetExposureExportData; disabled?: boolean }) {
  const exportReport = (format: "csv" | "xlsx") => {
    const fileName = fleetExposureFileName(data.from, data.to, format);
    if (format === "csv") descargarArchivo(fleetExposureCsv(data), "text/csv;charset=utf-8", fileName);
    else descargarArchivo(generarXlsx(fleetExposureWorksheets(data)), TIPO_XLSX, fileName);
    toast.success(`Descargamos ${fileName}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Exportación de datos visibles">
      <Button type="button" variant="outline" onClick={() => exportReport("csv")} disabled={disabled}>
        <FileText className="size-4" aria-hidden /> Exportar CSV
      </Button>
      <Button type="button" variant="outline" onClick={() => exportReport("xlsx")} disabled={disabled}>
        <FileSpreadsheet className="size-4" aria-hidden /> Exportar Excel
      </Button>
    </div>
  );
}
