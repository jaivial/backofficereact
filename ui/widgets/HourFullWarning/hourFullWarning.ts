import { useEffect, useState } from "react";

import type { createClient } from "../../../api/client";
import type { HourSplitConfig } from "../../../api/types";

// Coordination id: hour_full_warning_v1
// "Reparto por hora" full-slot warning for the booking editor. The data comes
// from GET /api/admin/config/hour-split?date=, which already resolves the dual
// system: the day override wins over the global setting for the enabled flag,
// and the day's own percentages win over the global template.

type API = ReturnType<typeof createClient>;

/** Minutes before/after a reparto hour that count as "near". */
export const HOUR_FULL_WINDOW_MIN = 15;

export type HourFullCheck = {
  /** Reparto hour closest to the picked time that is full. */
  nearestHour: string;
  /** Occupancy of that hour (bookings / hourly capacity), rounded. */
  percentage: number;
  /** Reparto hours that still have room, in service order. */
  suggestions: string[];
};

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || "").trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function occupancy(cfg: HourSplitConfig, hour: string): { full: boolean; percentage: number } {
  const cap = Number(cfg.hourlyCapacities?.[hour] ?? 0);
  const booked = Number(cfg.bookingsByHour?.[hour] ?? 0);
  // An hour with no seats assigned (0 %) cannot take bookings: it is full.
  if (!(cap > 0)) return { full: true, percentage: 100 };
  const percentage = Math.round((booked / cap) * 100);
  return { full: booked >= cap, percentage };
}

/** Returns the warning for a picked time, or null when there is nothing to warn about. */
export function checkHourFull(time: string, cfg: HourSplitConfig | null | undefined): HourFullCheck | null {
  if (!cfg || !cfg.enabled) return null;
  const hours = Array.isArray(cfg.activeHours) ? cfg.activeHours : [];
  const picked = toMinutes(time);
  if (picked == null || hours.length === 0) return null;

  let nearest: { hour: string; diff: number; percentage: number } | null = null;
  for (const hour of hours) {
    const mins = toMinutes(hour);
    if (mins == null) continue;
    const diff = Math.abs(mins - picked);
    if (diff > HOUR_FULL_WINDOW_MIN) continue;
    const occ = occupancy(cfg, hour);
    if (!occ.full) continue;
    if (!nearest || diff < nearest.diff) nearest = { hour, diff, percentage: occ.percentage };
  }
  if (!nearest) return null;

  const suggestions = hours.filter((hour) => !occupancy(cfg, hour).full);
  return { nearestHour: nearest.hour, percentage: nearest.percentage, suggestions };
}

/** Effective reparto-por-hora data for one date (null while loading / on error). */
export function useHourSplitDay(api: API, date: string, enabled: boolean): HourSplitConfig | null {
  const [cfg, setCfg] = useState<HourSplitConfig | null>(null);
  useEffect(() => {
    setCfg(null);
    if (!enabled || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return;
    if (!api.config?.getHourSplit) return;
    let cancelled = false;
    api.config
      .getHourSplit(date)
      .then((res) => {
        if (cancelled || !res.success) return;
        setCfg(res as unknown as HourSplitConfig);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [api, date, enabled]);
  return cfg;
}

