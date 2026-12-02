import { useCallback, useState } from "react";
import type { GiftCardsApi } from "../../../../api/modules/giftCards";
import { parseQrPayload } from "../../../../lib/gift-cards/qr";

/**
 * Decodificado o código manual → subpágina del lector /lector-qr/{qrToken} (Q2).
 * Con un código VC-XXXX-XXXX se resuelve el token vía GET /cards/{code} (qrUrl).
 */
export function useScannerRouting(api: GiftCardsApi, basePath: string) {
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  const route = useCallback(
    async (raw: string) => {
      const target = parseQrPayload(raw, basePath);
      if (target.kind === "unknown") {
        setError("Este QR no corresponde a una tarjeta regalo.");
        return;
      }
      setError(null);
      setNavigating(true);
      let href = target.href;
      if (target.kind === "gift-card-code") {
        const res = await api.cards.get(target.code);
        const token = res.success ? parseQrPayload(res.card.qrUrl ?? "", basePath) : null;
        if (!token || token.kind !== "gift-card-token") {
          setNavigating(false);
          setError(res.success ? "La tarjeta no tiene QR asociado." : "No existe ninguna tarjeta con ese código en este restaurante.");
          return;
        }
        href = token.href;
      }
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(60);
      window.location.assign(href);
    },
    [api, basePath],
  );

  return { route, error, navigating };
}
