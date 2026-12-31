import React from "react";
import { AlertTriangle, CircleCheck, ExternalLink, Loader2 } from "lucide-react";
import { cn } from "../shadcn/utils";
import { BTN, TONE_PANEL } from "../lib/toneClasses";

export type StripeConnectStatusProps = {
  chargesEnabled: boolean;
  accountId?: string | null;
  dashboardUrl?: string | null;
  onConnect?: () => void;
  connecting?: boolean;
  className?: string;
};

function maskAccount(id?: string | null): string {
  if (!id) return "";
  return id.length > 12 ? `${id.slice(0, 7)}…${id.slice(-3)}` : id;
}

/** BO/StripeConnectStatus: banner conectado / no conectado. */
export function StripeConnectStatus({ chargesEnabled, accountId, dashboardUrl, onConnect, connecting, className }: StripeConnectStatusProps) {
  const ok = chargesEnabled;
  return (
    <div
      className={cn("flex flex-col gap-3 rounded-[16px] border border-solid p-4 sm:flex-row sm:items-center", TONE_PANEL[ok ? "success" : "warning"], className)}
      data-ui="stripe-connect-status"
      data-state={ok ? "connected" : "disconnected"}
      data-testid="stripe-connect-status"
    >
      <span
        className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-[10px]", ok ? "bg-bo-success-bg text-bo-success" : "bg-bo-warning-bg text-bo-warning")}
        aria-hidden="true"
        data-slot="stripe-status-icon"
      >
        {ok ? <CircleCheck size={18} strokeWidth={1.8} /> : <AlertTriangle size={18} strokeWidth={1.8} />}
      </span>
      <div className="min-w-0 flex-1" data-slot="stripe-status-text">
        <div className="text-sm font-semibold text-bo-fg" data-slot="stripe-status-title">
          {ok ? `Stripe conectado${accountId ? ` · ${maskAccount(accountId)}` : ""}` : "Stripe no conectado"}
        </div>
        <div className="mt-0.5 text-xs text-bo-muted" data-slot="stripe-status-subtitle">
          {ok
            ? "Pagos y transferencias activos. Comisión de plataforma: 0%."
            : "Conecta tu cuenta con Stripe Connect para vender tarjetas regalo. Hasta entonces el módulo y la página pública están desactivados."}
        </div>
      </div>
      {ok ? (
        dashboardUrl ? (
          <a href={dashboardUrl} target="_blank" rel="noreferrer" className={cn(BTN.base, BTN.secondary, "no-underline")} data-slot="stripe-status-dashboard">
            Abrir panel Stripe <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
          </a>
        ) : null
      ) : (
        <button type="button" className={cn(BTN.base, BTN.primary)} onClick={onConnect} disabled={connecting} data-slot="stripe-status-connect" data-testid="stripe-connect-btn">
          {connecting ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}
          Conectar con Stripe <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
