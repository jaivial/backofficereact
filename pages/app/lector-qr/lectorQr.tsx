import React, { useCallback, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { useGiftCardsContext } from "../../../lib/gift-cards/useGiftCardsContext";
import { cn } from "../../../ui/shadcn/utils";
import { BTN } from "../../../ui/lib/toneClasses";
import { QRScanner } from "../../../ui/widgets/qr/QRScanner";
import { ManualCodeEntry } from "../../../ui/inputs/ManualCodeEntry";
import { useScannerRouting } from "./hooks/useScannerRouting";
import { RecentScans } from "./functionalComponents/RecentScans/RecentScans";

/** Q1 · /app/lector-qr */
export default function LectorQrPage() {
  const { api, basePath } = useGiftCardsContext();
  const { route, error, navigating } = useScannerRouting(api, basePath);
  const [cameraOn, setCameraOn] = useState(true);
  const close = useCallback(() => setCameraOn(false), []);
  const open = useCallback(() => setCameraOn(true), []);

  return (
    <div className="mx-auto grid w-full max-w-[1320px] gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-6" data-ui="lector-qr" data-testid="lector-qr">
      <div className="relative" data-slot="lector-camera">
        {cameraOn ? (
          <QRScanner onDecode={route} onClose={close} enabled={!navigating} />
        ) : (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-[22px] border border-solid border-bo-border bg-bo-surface" data-slot="lector-camera-off">
            <Camera size={28} className="text-bo-muted" aria-hidden="true" />
            <button type="button" className={cn(BTN.base, BTN.primary)} onClick={open} data-slot="lector-camera-open">
              Activar cámara
            </button>
          </div>
        )}
        {navigating ? (
          <div className="absolute inset-0 grid place-items-center rounded-[22px] bg-black/50 text-white" data-slot="lector-navigating">
            <Loader2 className="animate-spin" size={28} aria-label="Abriendo tarjeta" />
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-3" data-slot="lector-side">
        <ManualCodeEntry onSubmit={route} error={error} />
        <RecentScans basePath={basePath} />
      </div>
    </div>
  );
}
