/**
 * Gift cards admin API (contrato docs/gift-cards/CONTRACT.md).
 * Cliente autónomo para no engordar api/client.ts; misma semántica (cookies + /api/admin).
 */
import type {
  GiftCard,
  GiftCardDelivery,
  GiftCardEvent,
  GiftCardOrder,
  GiftCardProduct,
  GiftCardProductInput,
  GiftCardRedemption,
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

/** GETs idénticos en vuelo se comparten (evita la doble petición de StrictMode/efectos duplicados). */
const inflightGets = new Map<string, Promise<unknown>>();

export function createGiftCardsApi(opts: Opts = {}) {
  const baseUrl = (opts.baseUrl ?? "").replace(/\/+$/, "");
  const fetchImpl = opts.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const isBrowser = typeof window !== "undefined";

  function call<T>(path: string, init: RequestInit = {}): Promise<GCResult<T>> {
    const isGet = !init.method || init.method.toUpperCase() === "GET";
    if (!isGet || !isBrowser) return send<T>(path, init);
    const key = baseUrl + path;
    const existing = inflightGets.get(key) as Promise<GCResult<T>> | undefined;
    if (existing) return existing;
    const p = send<T>(path, init).finally(() => inflightGets.delete(key));
    inflightGets.set(key, p);
    return p;
  }

  async function send<T>(path: string, init: RequestInit = {}): Promise<GCResult<T>> {
    const headers = new Headers(init.headers ?? {});
    if (typeof init.body === "string" && !headers.has("content-type")) headers.set("content-type", "application/json");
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

  type OrderDetailRaw = {
    order: GiftCardOrder;
    cards?: GiftCard[];
    deliveries?: GiftCardDelivery[];
    events?: GiftCardEvent[];
    customerUrl?: string | null;
    cardsCount?: number;
    redeemedCount?: number;
  };
  /** El backend devuelve cards/deliveries/events/customerUrl al nivel raíz: se integran en el pedido. */
  const mergeOrder = (r: OrderDetailRaw): GiftCardOrder => {
    const cards = (r.cards ?? r.order?.cards ?? []).map((c, i, all) => ({ ...c, index: c.index ?? i + 1, total: c.total ?? all.length }));
    return {
      ...r.order,
      cards,
      deliveries: r.deliveries ?? r.order?.deliveries ?? [],
      events: r.events ?? r.order?.events ?? [],
      customerUrl: r.customerUrl ?? r.order?.customerUrl ?? null,
      cardsCount: r.cardsCount ?? r.order?.cardsCount ?? cards.length,
      redeemedCount: r.redeemedCount ?? r.order?.redeemedCount,
    };
  };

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
      async get(id: number): Promise<GCResult<{ order: GiftCardOrder }>> {
        const res = await call<OrderDetailRaw>(`${BASE}/orders/${id}`);
        if (!res.success) return res;
        return { success: true, order: mergeOrder(res) };
      },
      resend: (id: number, channel: "email" | "whatsapp") => call<{}>(`${BASE}/orders/${id}/resend`, { method: "POST", body: body({ channel }) }),
      refund: (id: number) => call<{ order?: GiftCardOrder }>(`${BASE}/orders/${id}/refund`, { method: "POST", body: body({}) }),
    },
    cards: {
      async get(code: string): Promise<GCResult<{ card: GiftCard; order: GiftCardOrder | null; events: GiftCardEvent[]; rules: ScanResponse["rules"] }>> {
        const res = await call<OrderDetailRaw & { card: GiftCard; rules?: ScanResponse["rules"] }>(`${BASE}/cards/${encodeURIComponent(code)}`);
        if (!res.success) return res;
        const order = res.order ? mergeOrder(res) : null;
        const fromList = order?.cards?.find((c) => c.id === res.card.id);
        const card = { ...res.card, index: fromList?.index, total: fromList?.total };
        const events = (order?.events ?? []).filter((e) => !(e as { giftCardId?: number | null }).giftCardId || (e as { giftCardId?: number }).giftCardId === card.id);
        return { success: true, card, order, events, rules: res.rules ?? null };
      },
      scan: (qrToken: string) => call<ScanResponse>(`${BASE}/scan/${encodeURIComponent(qrToken)}`),
      redeem: (id: number, p: { override?: boolean; reason?: string } = {}) =>
        call<{ card: GiftCard }>(`${BASE}/cards/${id}/redeem`, { method: "POST", body: body(p) }),
      unredeem: (id: number, reason: string) => call<{ card: GiftCard }>(`${BASE}/cards/${id}/unredeem`, { method: "POST", body: body({ reason }) }),
      void: (id: number) => call<{ card: GiftCard }>(`${BASE}/cards/${id}/void`, { method: "POST", body: body({}) }),
    },
    stats: () => call<GiftCardStats>(`${BASE}/stats`),
    redemptions: (p: { date?: string; page?: number } = {}) => {
      const sp = new URLSearchParams();
      if (p.date) sp.set("date", p.date);
      if (p.page) sp.set("page", String(p.page));
      const qs = sp.toString();
      return call<{ items: GiftCardRedemption[]; total: number; page: number; pageSize: number }>(`${BASE}/redemptions${qs ? `?${qs}` : ""}`);
    },
    async upload(file: File, kind: "product" | "og"): Promise<GCResult<{ url: string }>> {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      return call<{ url: string }>(`${BASE}/uploads`, { method: "POST", body: fd });
    },
    stripe: {
      async status(): Promise<GCResult<StripeConnectStatusData>> {
        const res = await call<{ connect?: Record<string, unknown> } & Record<string, unknown>>("/api/admin/stripe/connect/status");
        if (!res.success) return res;
        const c = (res.connect ?? res) as Record<string, any>;
        return {
          success: true,
          connected: Boolean(c.connected),
          demo: Boolean(c.demo),
          status: c.status,
          accountId: c.account_id ?? c.accountId ?? null,
          chargesEnabled: Boolean(c.charges_enabled ?? c.chargesEnabled),
          payoutsEnabled: Boolean(c.payouts_enabled ?? c.payoutsEnabled),
          detailsSubmitted: Boolean(c.details_submitted ?? c.detailsSubmitted),
          dashboardUrl: c.dashboard_url ?? c.dashboardUrl ?? null,
        };
      },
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
