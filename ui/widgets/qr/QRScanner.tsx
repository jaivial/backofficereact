import React from "react";
import { CameraOff, Flashlight, SwitchCamera, X } from "lucide-react";
import { cn } from "../../shadcn/utils";
import { useQrDecoder } from "./useQrDecoder";

export type QRScannerProps = {
  onDecode: (value: string) => void;
  onClose?: () => void;
  hint?: string;
  enabled?: boolean;
  className?: string;
};

const ctrl =
  "grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-black/70 text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white";

/** BO/QRScanner: visor de cámara con marco, línea de escaneo y controles (linterna, cambiar cámara, cerrar). */
export function QRScanner({ onDecode, onClose, hint = "Apunta al QR de la tarjeta", enabled = true, className }: QRScannerProps) {
  const { videoRef, state, flip, torchSupported, toggleTorch, torch } = useQrDecoder(onDecode, { enabled });
  const blocked = state === "denied" || state === "unsupported" || state === "error";

  return (
    <div
      className={cn("relative w-full overflow-hidden rounded-[22px] bg-gradient-to-br from-[#3a332e] to-[#15161b]", className)}
      style={{ aspectRatio: "1 / 1", maxHeight: "72vh" }}
      data-ui="qr-scanner"
      data-state={state}
      data-testid="qr-scanner"
    >
      <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted aria-label="Vista de cámara" data-slot="qr-video" />
      <div className="absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3 py-1 text-xs text-white" data-slot="qr-hint">
        {blocked ? "Cámara no disponible" : hint}
      </div>
      {blocked ? (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/80" data-slot="qr-blocked">
          <div className="flex flex-col items-center gap-2" data-slot="qr-blocked-inner">
            <CameraOff size={28} aria-hidden="true" />
            {state === "denied"
              ? "Permiso de cámara denegado. Actívalo en el navegador o usa la entrada manual."
              : "Este dispositivo no permite usar la cámara aquí. Usa la entrada manual."}
          </div>
        </div>
      ) : (
        <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[44%] min-w-[150px] -translate-x-1/2 -translate-y-1/2 rounded-[22px] border-[3px] border-solid border-white" data-slot="qr-frame">
          <span className="absolute left-[7%] right-[7%] top-1/2 h-0.5 bg-bo-accent-2 motion-safe:animate-pulse" aria-hidden="true" data-slot="qr-line" />
        </div>
      )}
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-3" data-slot="qr-controls">
        <button type="button" className={cn(ctrl, torch && "bg-white text-black")} onClick={toggleTorch} disabled={!torchSupported} aria-label="Linterna" aria-pressed={torch} data-slot="qr-torch">
          <Flashlight size={16} aria-hidden="true" />
        </button>
        <button type="button" className={ctrl} onClick={flip} disabled={blocked} aria-label="Cambiar cámara" data-slot="qr-flip">
          <SwitchCamera size={16} aria-hidden="true" />
        </button>
        {onClose ? (
          <button type="button" className={ctrl} onClick={onClose} aria-label="Cerrar cámara" data-slot="qr-close">
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
