/**
 * Gift cards admin API (contrato docs/gift-cards/CONTRACT.md).
 * Cliente autónomo para no engordar api/client.ts; misma semántica (cookies + /api/admin).
 */
import type {
  GiftCard,
  GiftCardOrder,
  GiftCardProduct,
  GiftCardProductInput,
  GiftCardStats,
  Holiday,
  ScanResponse,
  SelectableMenu,
  StripeConnectStatusData,
} from "../gift-cards-types";
import { emitSessionExpired } from "../../lib/session-expiration";

type Ok<T> = { success: true } & T;
type Fail = { success: false; message: string };
export type GCResult<T> = Ok<T> | Fail;

type Opts = { baseUrl?: string; cookieHeader?: string; fetchImpl?: typeof fetch };

const BASE = "/api/admin/gift-cards";

export function createGiftCardsApi(opts: Opts = {}) {
  const baseUrl = (opts.baseUrl ?? "").replace(/\/+$/, "");
  const fetchImpl = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const isBrowser = typeof window !== "undefined";

  async function call<T>(path: string, init: RequestInit = {}): Promise<GCResult<T>> {
    const headers = new Headers(init.headers ?? {});
    if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (!isBrowser && opts.cookieHeader) headers.set("cookie", opts.cookieHeader);
    try {
      const res = await fetchImpl(baseUrl + path, { ...init, headers, ...(isBrowser ? { credentials: "include" as const } : {}) });
      if (res.status === 401 && isBrowser) emitSessionExpired();
      const txt = await res.text();
      let data: any = null;
      try {
        data = txt ? JSON.parse(txt) : null;
      } catch {
        data = null;
      }
      if (!res.ok || !data || data.success === false) {
        return { success: false, message: data?.message || `HTTP ${res.status}` };
      }
      return data as Ok<T>;
    } catch (e) {
      return { success: false, message: e instanceof Error ? e.message : "Error de red" };
    }
  }

  const body = (v: unknown) => JSON.stringify(v);

  return {
    products: {
      list: () => call<{ products: GiftCardProduct[] }>(`${BASE}/products`),
      get: (id: number) => call<{ product: GiftCardProduct }>(`${BASE}/products/${id}`),
      create: (input: GiftCardProductInput) => call<{ product: GiftCardProduct }>(`${BASE}/products`, { method: "POST", body: body(input) }),
      update: (id: number, input: GiftCardProductInput) =>
        call<{ product: GiftCardProduct }>(`${BASE}/products/${id}`, { method: "PUT", body: body(input) }),
      remove: (id: number) => call<{}>(`${BASE}/products/${id}`, { method: "DELETE" }),
      setActive: (id: number, isActive: boolean) =>
        call<{ product?: GiftCardProduct }>(`${BASE}/products/${id}/active`, { method: "PATCH", body: body({ isActive }) }),
    },
    orders: {
      list: (p: { q?: string; status?: string; page?: number } = {}) => {
        const sp = new URLSearchParams();
        if (p.q) sp.set("q", p.q);
        if (p.status) sp.set("status", p.status);
        if (p.page) sp.set("page", String(p.page));
        const qs = sp.toString();
        return call<{ orders: GiftCardOrder[]; total?: number; page?: number }>(`${BASE}/orders${qs ? `?${qs}` : ""}`);
      },
      get: (id: number) => call<{ order: GiftCardOrder }>(`${BASE}/orders/${id}`),
      resend: (id: number, channel: "email" | "whatsapp") => call<{}>(`${BASE}/orders/${id}/resend`, { method: "POST", body: body({ channel }) }),
      refund: (id: number) => call<{ order?: GiftCardOrder }>(`${BASE}/orders/${id}/refund`, { method: "POST", body: body({}) }),
    },
    cards: {
      get: (code: string) =>
        call<{ card: GiftCard; order: GiftCardOrder | null; events?: GiftCardOrder["events"]; rules?: ScanResponse["rules"] }>(
          `${BASE}/cards/${encodeURIComponent(code)}`,
        ),
      scan: (qrToken: string) => call<ScanResponse>(`${BASE}/scan/${encodeURIComponent(qrToken)}`),
      redeem: (id: number, p: { override?: boolean; reason?: string } = {}) =>
        call<{ card: GiftCard }>(`${BASE}/cards/${id}/redeem`, { method: "POST", body: body(p) }),
      unredeem: (id: number, reason: string) => call<{ card: GiftCard }>(`${BASE}/cards/${id}/unredeem`, { method: "POST", body: body({ reason }) }),
      void: (id: number) => call<{ card: GiftCard }>(`${BASE}/cards/${id}/void`, { method: "POST", body: body({}) }),
    },
    stats: () => call<GiftCardStats>(`${BASE}/stats`),
    stripe: {
      status: () => call<StripeConnectStatusData>("/api/admin/stripe/connect/status"),
      onboarding: () => call<{ url: string }>("/api/admin/stripe/connect/onboarding", { method: "POST", body: body({}) }),
    },
    holidays: {
      list: (year?: number) => call<{ holidays: Holiday[] }>(`/api/admin/holidays${year ? `?year=${year}` : ""}`),
    },
    menus: {
      async list(): Promise<GCResult<{ menus: SelectableMenu[] }>> {
        const res = await call<{ menus: { id: number; menu_title: string }[] }>("/api/admin/menus/selector");
        if (!res.success) return res;
        return { success: true, menus: (res.menus ?? []).map((m) => ({ id: m.id, name: m.menu_title })) };
      },
    },
  };
}

export type GiftCardsApi = ReturnType<typeof createGiftCardsApi>;
