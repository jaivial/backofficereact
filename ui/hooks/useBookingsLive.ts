import { useEffect, useRef } from "react";

/**
 * Live "bookings changed" signal for a date range (REST streaming / SSE from
 * GET /api/admin/bookings/stream). The callback should refetch the caller's own
 * REST views, so every counter keeps a single source of truth.
 * Coordination id: bookings_realtime_v1
 */
export function useBookingsLive(from: string, to: string, onChange: () => void, enabled = true) {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || typeof window.EventSource !== "function") return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return;
    const q = new URLSearchParams({ from, to });
    const source = new EventSource(`/api/admin/bookings/stream?${q.toString()}`, { withCredentials: true });
    let timer: number | null = null;
    source.addEventListener("bookings_changed", () => {
      // Coalesce bursts into one refetch.
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => cbRef.current(), 150);
    });
    return () => {
      if (timer) window.clearTimeout(timer);
      source.close();
    };
  }, [enabled, from, to]);
}

/** First and last ISO day of a month (month is 1-12). */
export function monthRangeISO(year: number, month: number): { from: string; to: string } {
  const mm = String(month).padStart(2, "0");
  const last = new Date(year, month, 0).getDate();
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, "0")}` };
}

