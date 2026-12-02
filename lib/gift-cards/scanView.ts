import type { ScanResultKind } from "../../api/gift-cards-types";

export type ScanViewKey = ScanResultKind | "redeemed";
export type ScanView = {
  tone: "success" | "danger" | "warning";
  title: string;
  icon: "check" | "party" | "ban" | "x" | "calendar" | "clock" | "utensils";
  canRedeem: boolean;
  canOverride: boolean;
};

export const SCAN_VIEWS: Record<ScanViewKey, ScanView> = {
  valid: { tone: "success", title: "Tarjeta válida", icon: "check", canRedeem: true, canOverride: false },
  redeemed: { tone: "success", title: "¡Canjeada!", icon: "party", canRedeem: false, canOverride: false },
  already_used: { tone: "danger", title: "Ya ha sido usada", icon: "ban", canRedeem: false, canOverride: false },
  expired: { tone: "danger", title: "Tarjeta caducada", icon: "clock", canRedeem: false, canOverride: true },
  holiday_not_allowed: { tone: "warning", title: "Hoy no es canjeable", icon: "calendar", canRedeem: false, canOverride: true },
  menu_not_included: { tone: "warning", title: "Menú no incluido", icon: "utensils", canRedeem: false, canOverride: true },
  not_found: { tone: "danger", title: "QR no válido", icon: "x", canRedeem: false, canOverride: false },
  pending_payment: { tone: "warning", title: "Pago pendiente", icon: "clock", canRedeem: false, canOverride: false },
  voided: { tone: "danger", title: "Tarjeta anulada", icon: "ban", canRedeem: false, canOverride: false },
};

export function scanView(result: ScanViewKey, isAdmin: boolean): ScanView {
  const v = SCAN_VIEWS[result] ?? SCAN_VIEWS.not_found;
  return { ...v, canOverride: v.canOverride && isAdmin };
}
