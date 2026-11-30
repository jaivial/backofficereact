import { useCallback, useState } from "react";
import { parseQrPayload } from "../../../../lib/gift-cards/qr";

/** Decodificado → navegación a la subpágina (no se queda en el lector). */
export function useScannerRouting(basePath: string) {
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const route = useCallback(
    (raw: string) => {
      const target = parseQrPayload(raw, basePath);
      if (target.kind === "unknown") {
        setError("Este QR no corresponde a una tarjeta regalo.");
        return;
      }
      setError(null);
      setNavigating(true);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(60);
      window.location.assign(target.href);
    },
    [basePath],
  );

  return { route, error, navigating };
}
