import { useQuery } from "@tanstack/react-query";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import { zonasService } from "@/domains/catalogos/services/zonas.service";
import type { Zona } from "@/domains/catalogos/types/catalogos.types";

const PAGE_SIZE = 100;
const ZONES_KEY = ["kpi-rules", "delivery-zones"] as const;

async function listAllZones(signal?: AbortSignal): Promise<Zona[]> {
  const firstPage = await zonasService.list({ page: 1, limit: PAGE_SIZE }, signal);
  if (!firstPage.pages || firstPage.pages <= 1) return firstPage.items;

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.pages - 1 }, (_, index) =>
      zonasService.list({ page: index + 2, limit: PAGE_SIZE }, signal),
    ),
  );
  return [firstPage, ...remainingPages].flatMap(({ items }) => items);
}

export function useKpiRuleZones() {
  return useQuery({
    queryKey: ZONES_KEY,
    queryFn: ({ signal }) => listAllZones(signal),
    ...QUERY_POLICIES.catalog,
  });
}
