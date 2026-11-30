import React, { useCallback } from "react";
import { ScanQrCode } from "lucide-react";
import { cn } from "../../../../../ui/shadcn/utils";
import { BTN } from "../../../../../ui/lib/toneClasses";
import { ManualCodeEntry } from "../../../../../ui/inputs/ManualCodeEntry";
import { normalizeGiftCode } from "../../../../../lib/gift-cards/qr";

/** Canjes: acceso al lector y búsqueda de ficha por código. */
export function RedemptionsTab({ basePath }: { basePath: string }) {
  const onCode = useCallback(
    (code: string) => window.location.assign(`${basePath}/tarjetas-regalo/tarjeta/${encodeURIComponent(normalizeGiftCode(code))}`),
    [basePath],
  );
  return (
    <div className="grid gap-3 md:grid-cols-2" data-ui="redemptions-tab">
      <div className="flex flex-col items-start gap-3 rounded-[16px] border border-solid border-bo-border bg-bo-surface p-4" data-slot="redemptions-scan">
        <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-bo-accent-alpha text-bo-accent" aria-hidden="true" data-slot="redemptions-scan-icon">
          <ScanQrCode size={18} />
        </span>
        <div data-slot="redemptions-scan-text">
          <div className="text-sm font-semibold text-bo-fg" data-slot="redemptions-scan-title">
            Canjear con el lector QR
          </div>
          <div className="text-xs text-bo-muted" data-slot="redemptions-scan-sub">
            Escanea la tarjeta del cliente para validarla y marcarla como usada.
          </div>
        </div>
        <a href={`${basePath}/lector-qr`} className={cn(BTN.base, BTN.primary, "no-underline")} data-slot="redemptions-scan-cta">
          Abrir lector
        </a>
      </div>
      <ManualCodeEntry title="Buscar tarjeta por código" onSubmit={onCode} />
    </div>
  );
}
