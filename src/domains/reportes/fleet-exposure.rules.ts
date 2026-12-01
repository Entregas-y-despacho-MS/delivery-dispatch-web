import { boliviaToday } from "@/domains/kpi-rules";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

export const EXPOSURE_PAGE_SIZE = 10;

function dateAtUtcMidnight(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function mondayOfIsoWeek(date: Date): Date {
  const monday = new Date(date);
  const dayFromMonday = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - dayFromMonday);
  return monday;
}

export function isoWeekForDate(value: string): string | null {
  const date = dateAtUtcMidnight(value);
  if (!date) return null;

  const monday = mondayOfIsoWeek(date);
  const thursday = new Date(monday.getTime() + 3 * DAY_MS);
  const isoYear = thursday.getUTCFullYear();
  const firstMonday = mondayOfIsoWeek(new Date(Date.UTC(isoYear, 0, 4)));
  const week = Math.floor((monday.getTime() - firstMonday.getTime()) / WEEK_MS) + 1;
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

export function isoWeekRange(value: string): { from: string; to: string } | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return null;

  const firstMonday = mondayOfIsoWeek(new Date(Date.UTC(year, 0, 4)));
  const start = new Date(firstMonday.getTime() + (week - 1) * WEEK_MS);
  if (isoWeekForDate(dateString(start)) !== value) return null;

  const end = new Date(start.getTime() + 6 * DAY_MS);
  return { from: dateString(start), to: dateString(end) };
}

export function currentBoliviaIsoWeek(): string {
  const week = isoWeekForDate(boliviaToday());
  if (!week) throw new Error("La fecha de Bolivia no produjo una semana ISO válida.");
  return week;
}

export function readExposureWeek(searchParams: URLSearchParams): string {
  const storedWeek = searchParams.get("week");
  if (storedWeek && isoWeekRange(storedWeek)) return storedWeek;

  const storedFrom = searchParams.get("from");
  if (storedFrom) {
    const week = isoWeekForDate(storedFrom);
    if (week) return week;
  }

  return currentBoliviaIsoWeek();
}

export function readExposurePage(searchParams: URLSearchParams, key: string): number {
  const value = Number(searchParams.get(key));
  return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

export function readVehicleType(searchParams: URLSearchParams): string {
  return searchParams.get("vehicleType")?.trim().slice(0, 50) ?? "";
}

export function readExposureShift(searchParams: URLSearchParams): "morning" | "afternoon" | "" {
  const shift = searchParams.get("shift");
  return shift === "morning" || shift === "afternoon" ? shift : "";
}
