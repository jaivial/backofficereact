import React from "react";
import { CreditCard, ExternalLink, Loader2 } from "lucide-react";
import { cn } from "../../../../../ui/shadcn/utils";
import { BTN } from "../../../../../ui/lib/toneClasses";
import { StripeConnectStatus } from "../../../../../ui/widgets/StripeConnectStatus";
import { STEPS } from "./constants/steps";

export function StripeGate({ onConnect, connecting }: { onConnect: () => void; connecting: boolean }) {
  return (
    <div className="flex flex-col gap-4" data-ui="stripe-gate" data-testid="stripe-gate">
      <StripeConnectStatus chargesEnabled={false} onConnect={onConnect} connecting={connecting} />
      <div className="flex flex-col items-center rounded-[18px] border border-solid border-bo-border bg-bo-surface px-6 py-12 text-center" data-slot="stripe-gate-empty">
        <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-bo-surface-2 text-bo-accent" aria-hidden="true" data-slot="stripe-gate-icon">
          <CreditCard size={24} strokeWidth={1.8} />
        </span>
        <h2 className="m-0 mt-4 text-lg font-bold text-bo-fg" data-slot="stripe-gate-title">
          Conecta Stripe para empezar
        </h2>
        <p className="m-0 mt-1 text-sm text-bo-muted" data-slot="stripe-gate-text">
          Las tarjetas regalo se cobran con Stripe Connect en la cuenta de tu restaurante.
        </p>
        <button type="button" className={cn(BTN.base, BTN.primary, "mt-4")} onClick={onConnect} disabled={connecting} data-slot="stripe-gate-cta">
          {connecting ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <ExternalLink size={14} aria-hidden="true" />}
          Conectar con Stripe
        </button>
      </div>
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3" data-slot="stripe-gate-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-[16px] border border-solid border-bo-border bg-bo-surface p-4" data-slot="stripe-gate-step">
            <div className="text-xl font-bold text-bo-accent" data-slot="stripe-gate-step-n">
              {i + 1}
            </div>
            <div className="mt-1 text-sm font-semibold text-bo-fg" data-slot="stripe-gate-step-title">
              {s.title}
            </div>
            <div className="mt-0.5 text-xs text-bo-muted" data-slot="stripe-gate-step-text">
              {s.text}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
