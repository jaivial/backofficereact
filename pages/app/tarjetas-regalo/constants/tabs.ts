export type GiftTab = "tarjetas" | "compras" | "canjes";

export const GIFT_TABS: GiftTab[] = ["tarjetas", "compras", "canjes"];

export function parseGiftTab(v: unknown): GiftTab {
  return v === "compras" || v === "canjes" ? v : "tarjetas";
}
