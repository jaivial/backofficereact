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

/** Effective reparto-por-hora data for one date, live (null while loading / on error).
 *  Coordination id: hour_split_realtime_v1 - REST streaming (SSE) from
 *  GET /api/admin/config/hour-split/stream; the plain GET is the first paint and
 *  the fallback when EventSource is unavailable. */
export function useHourSplitDay(api: API, date: string, enabled: boolean): HourSplitConfig | null {
  const [cfg, setCfg] = useState<HourSplitConfig | null>(null);
  useEffect(() => {
    setCfg(null);
    if (!enabled || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return;
    let cancelled = false;
    if (api.config?.getHourSplit) {
      api.config
        .getHourSplit(date)
        .then((res) => {
          if (cancelled || !res.success) return;
          setCfg((cur) => cur ?? (res as unknown as HourSplitConfig));
        })
        .catch(() => undefined);
    }
    let source: EventSource | null = null;
    if (typeof window !== "undefined" && typeof window.EventSource === "function") {
      source = new EventSource(`/api/admin/config/hour-split/stream?date=${encodeURIComponent(date)}`, { withCredentials: true });
      source.addEventListener("hour_split", (ev) => {
        if (cancelled) return;
        try {
          const next = JSON.parse((ev as MessageEvent).data) as HourSplitConfig & { success?: boolean };
          if (next && next.success !== false) setCfg(next);
        } catch {
          /* malformed frame: keep the last good snapshot */
        }
      });
    }
    return () => {
      cancelled = true;
      source?.close();
    };
  }, [api, date, enabled]);
  return cfg;
}

/** Hours whose bookings reach or exceed their reparto capacity (100 % or more). */
export function hoursOverCapacity(cfg: HourSplitConfig | null | undefined): Array<{ hour: string; percentage: number; booked: number; capacity: number }> {
  if (!cfg || !cfg.enabled) return [];
  const out: Array<{ hour: string; percentage: number; booked: number; capacity: number }> = [];
  for (const hour of cfg.activeHours || []) {
    const capacity = Number(cfg.hourlyCapacities?.[hour] ?? 0);
    const booked = Number(cfg.bookingsByHour?.[hour] ?? 0);
    if (booked <= 0) continue;
    if (capacity > 0 ? booked >= capacity : true) {
      out.push({ hour, booked, capacity, percentage: capacity > 0 ? Math.round((booked / capacity) * 100) : 100 });
    }
  }
  return out;
}

/** Edit mode: the booking being edited must not count against its own slot. */
export function withoutOwnBooking(cfg: HourSplitConfig | null, own: { date: string; time: string; pax: number } | null): HourSplitConfig | null {
  if (!cfg || !own || cfg.date !== own.date) return cfg;
  const hour = String(own.time || "").slice(0, 5);
  const booked = Number(cfg.bookingsByHour?.[hour] ?? 0);
  if (!hour || booked <= 0) return cfg;
  return { ...cfg, bookingsByHour: { ...cfg.bookingsByHour, [hour]: Math.max(0, booked - Math.max(0, Number(own.pax) || 0)) } };
}

