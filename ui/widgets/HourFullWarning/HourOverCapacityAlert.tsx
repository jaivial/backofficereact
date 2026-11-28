import React from "react";
import { TriangleAlert } from "lucide-react";

import type { createClient } from "../../../api/client";
import { hoursOverCapacity, useHourSplitDay } from "./hourFullWarning";

// Coordination id: hour_split_realtime_v1 - reservas day page: live list of the
// reparto-por-hora slots at 100 % occupancy or more for the shown date.

export function HourOverCapacityAlert({ api, date }: { api: ReturnType<typeof createClient>; date: string }) {
  const cfg = useHourSplitDay(api, date, true);
  const over = hoursOverCapacity(cfg);
  if (over.length === 0) return null;
  return (
    <div className="bo-hourOverAlert" role="alert" aria-live="polite" data-slot="reservas-hour-over-alert" data-testid="reservas-hour-over-alert">
      <TriangleAlert size={18} aria-hidden="true" data-testid="reservas-hour-over-alert-icon" />
      <div className="bo-hourOverAlertText" data-slot="reservas-hour-over-alert-text">
        <strong data-slot="reservas-hour-over-alert-title">
          {over.length === 1 ? "Franja horaria con el aforo completo (100% o más)" : "Franjas horarias con el aforo completo (100% o más)"}
        </strong>
        <span className="bo-hourOverAlertList" data-slot="reservas-hour-over-alert-list">
          {over.map((o) => (
            <span key={o.hour} className="bo-hourOverAlertItem" data-testid={`reservas-hour-over-alert-${o.hour.replace(':', '')}`}>
              {o.hour} · {o.percentage}% ({o.booked}/{o.capacity || 0} pax)
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

