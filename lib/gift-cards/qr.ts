/**
 * Enrutado genérico de QR escaneados (lector backoffice).
 * Hoy: tarjeta regalo https://{host}/gc/v/{qrToken} o código VC-XXXX-XXXX.
 */
export type QrTarget =
  | { kind: "gift-card-token"; token: string; href: string }
  | { kind: "gift-card-code"; code: string; href: string }
  | { kind: "unknown"; raw: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_RE = /^VC-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function normalizeGiftCode(input: string): string {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = compact.startsWith("VC") ? compact.slice(2) : compact;
  if (body.length !== 8) return input.trim().toUpperCase();
  return `VC-${body.slice(0, 4)}-${body.slice(4)}`;
}

export function isGiftCode(input: string): boolean {
  return CODE_RE.test(normalizeGiftCode(input));
}

export function parseQrPayload(raw: string, basePath = "/app"): QrTarget {
  const value = String(raw ?? "").trim();
  if (!value) return { kind: "unknown", raw: value };

  const m = value.match(/\/gc\/v\/([0-9a-fA-F-]{36})(?:[/?#]|$)/);
  const token = m?.[1] ?? (UUID_RE.test(value) ? value : null);
  if (token && UUID_RE.test(token)) {
    const t = token.toLowerCase();
    return { kind: "gift-card-token", token: t, href: `${basePath}/lector-qr/${t}` };
  }

  if (isGiftCode(value)) {
    const code = normalizeGiftCode(value);
    return { kind: "gift-card-code", code, href: `${basePath}/tarjetas-regalo/tarjeta/${code}` };
  }
  return { kind: "unknown", raw: value };
}
