import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { QUERY_POLICIES } from "@/shared/lib/query-policies";
import type { CreateKpiRuleVersionPayload, RetireKpiRulePayload } from "../types/kpi-rules.types";
import {
  createKpiRuleVersion,
  getKpiRuleHistory,
  getKpiRulePermissions,
  listKpiRules,
  retireKpiRule,
  type KpiRuleScopeQuery,
} from "../services/kpi-rules.service";

const KPI_RULES_KEY = ["kpi-rules"] as const;
const KPI_RULE_PERMISSIONS_KEY = ["kpi-rule-permissions", "current-user"] as const;
const KPI_RULE_HISTORY_KEY = [...KPI_RULES_KEY, "history"] as const;

export const kpiRuleQueryKeys = {
  all: KPI_RULES_KEY,
  list: (scope: KpiRuleScopeQuery) => [...KPI_RULES_KEY, "list", scope] as const,
  permissions: KPI_RULE_PERMISSIONS_KEY,
  history: (code: string, zoneId: number | null) => [...KPI_RULE_HISTORY_KEY, code, zoneId] as const,
};

export function useKpiRules(scope: KpiRuleScopeQuery) {
  return useQuery({
    queryKey: kpiRuleQueryKeys.list(scope),
    queryFn: ({ signal }) => listKpiRules(scope, signal),
    ...QUERY_POLICIES.catalog,
  });
}

export function useKpiRulePermissions() {
  return useQuery({
    queryKey: kpiRuleQueryKeys.permissions,
    queryFn: ({ signal }) => getKpiRulePermissions(signal),
    ...QUERY_POLICIES.catalog,
  });
}

export function useKpiRuleHistory(code: string, zoneId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: kpiRuleQueryKeys.history(code, zoneId),
    queryFn: ({ signal }) => getKpiRuleHistory(code, zoneId, signal),
    enabled: enabled && code.length > 0,
    ...QUERY_POLICIES.catalog,
  });
}

export function useCreateKpiRuleVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, payload }: { code: string; payload: CreateKpiRuleVersionPayload }) =>
      createKpiRuleVersion(code, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: kpiRuleQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: kpiRuleQueryKeys.permissions }),
      ]);
      toast.success("Nueva versión de la regla guardada.");
    },
  });
}

/** Retira la regla abierta de un ámbito; el KPI queda Informativo desde la fecha indicada. */
export function useRetireKpiRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, payload }: { code: string; payload: RetireKpiRulePayload }) => retireKpiRule(code, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: kpiRuleQueryKeys.all });
      toast.success("Regla retirada. El indicador queda como informativo desde la fecha indicada.");
    },
  });
}

export function canEditKpiRule(
  code: string,
  permissions: { canEditAll: boolean; kpiCodes: string[] } | undefined,
): boolean {
  return Boolean(permissions?.canEditAll || permissions?.kpiCodes.includes(code));
}
