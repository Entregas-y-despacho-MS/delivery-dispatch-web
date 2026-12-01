import api from "@/shared/lib/axios";
import type {
  CreateKpiRuleVersionPayload,
  KpiRuleHistoryResponse,
  KpiRulePermissions,
  KpiRuleRetired,
  KpiRuleVersion,
  KpiRulesResponse,
  RetireKpiRulePayload,
} from "../types/kpi-rules.types";

const ENDPOINT = "/kpi-rules";
const REQUEST_OPTIONS = { skipErrorToast: true } as const;

export interface KpiRuleScopeQuery {
  zoneId: number | null;
  date: string;
}

function scopeParams({ zoneId, date }: KpiRuleScopeQuery) {
  return {
    date,
    ...(zoneId === null ? {} : { zoneId }),
  };
}

export async function listKpiRules(
  scope: KpiRuleScopeQuery,
  signal?: AbortSignal,
): Promise<KpiRulesResponse> {
  const { data } = await api.get<KpiRulesResponse>(ENDPOINT, {
    ...REQUEST_OPTIONS,
    params: scopeParams(scope),
    signal,
  });
  return data;
}

export async function getKpiRulePermissions(signal?: AbortSignal): Promise<KpiRulePermissions> {
  const { data } = await api.get<KpiRulePermissions>(`${ENDPOINT}/my-permissions`, {
    ...REQUEST_OPTIONS,
    signal,
  });
  return data;
}

export async function getKpiRuleHistory(
  code: string,
  zoneId: number | null,
  signal?: AbortSignal,
): Promise<KpiRuleHistoryResponse> {
  const { data } = await api.get<KpiRuleHistoryResponse>(
    `${ENDPOINT}/${encodeURIComponent(code)}/history`,
    {
      ...REQUEST_OPTIONS,
      params: zoneId === null ? undefined : { zoneId },
      signal,
    },
  );
  return data;
}

export async function createKpiRuleVersion(
  code: string,
  payload: CreateKpiRuleVersionPayload,
): Promise<KpiRuleVersion> {
  const { data } = await api.post<KpiRuleVersion>(
    `${ENDPOINT}/${encodeURIComponent(code)}/versions`,
    payload,
    REQUEST_OPTIONS,
  );
  return data;
}

export async function retireKpiRule(code: string, payload: RetireKpiRulePayload): Promise<KpiRuleRetired> {
  const { data } = await api.post<KpiRuleRetired>(
    `${ENDPOINT}/${encodeURIComponent(code)}/retire`,
    payload,
    REQUEST_OPTIONS,
  );
  return data;
}
