import { useEffect, useState, type FormEvent } from "react";
import { CalendarDays, Filter, RotateCw } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { formatKpiDate } from "@/domains/kpi-rules";
import type { ExposureShift } from "../../types/fleet-exposure.types";

export interface FleetExposureFilterValues {
  week: string;
  vehicleType: string;
  shift: ExposureShift | "";
}

interface FleetExposureFiltersProps extends FleetExposureFilterValues {
  from: string;
  to: string;
  onApply: (filters: FleetExposureFilterValues) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

export function FleetExposureFilters({
  week,
  vehicleType,
  shift,
  from,
  to,
  onApply,
  onRefresh,
  refreshing,
}: FleetExposureFiltersProps) {
  const [draft, setDraft] = useState<FleetExposureFilterValues>({ week, vehicleType, shift });

  useEffect(() => {
    setDraft({ week, vehicleType, shift });
  }, [week, vehicleType, shift]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onApply({ ...draft, vehicleType: draft.vehicleType.trim() });
  };

  return (
    <Card className="overflow-hidden border-border/80 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b bg-muted/25 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Filter className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-base">Filtros del tablero</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatKpiDate(from)} – {formatKpiDate(to)} · semana de Bolivia
            </p>
          </div>
        </div>
        <CalendarDays className="hidden size-5 text-muted-foreground sm:block" aria-hidden />
      </CardHeader>

      <CardContent className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.1fr_1fr_1fr_auto] xl:items-end">
          <div className="space-y-2">
            <label htmlFor="fleet-exposure-week" className="text-sm font-medium">Semana</label>
            <Input
              id="fleet-exposure-week"
              type="week"
              value={draft.week}
              onChange={(event) => setDraft((current) => ({ ...current, week: event.target.value }))}
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="fleet-exposure-vehicle-type" className="text-sm font-medium">Tipo de vehículo</label>
            <Input
              id="fleet-exposure-vehicle-type"
              value={draft.vehicleType}
              maxLength={50}
              placeholder="Todos los tipos"
              onChange={(event) => setDraft((current) => ({ ...current, vehicleType: event.target.value }))}
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="fleet-exposure-shift" className="text-sm font-medium">Turno</label>
            <Select
              value={draft.shift || "all"}
              onValueChange={(value) => setDraft((current) => ({ ...current, shift: value === "all" ? "" : value as ExposureShift }))}
            >
              <SelectTrigger id="fleet-exposure-shift" className="w-full">
                <SelectValue placeholder="Todos los turnos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los turnos</SelectItem>
                <SelectItem value="morning">Mañana</SelectItem>
                <SelectItem value="afternoon">Tarde</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-1 xl:justify-end">
            <Button type="submit" className="min-w-36" disabled={!draft.week}>
              Aplicar filtros
            </Button>
            <Button type="button" variant="outline" onClick={onRefresh} disabled={refreshing} aria-label="Actualizar indicadores">
              <RotateCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
              <span className="sm:sr-only">Actualizar</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
