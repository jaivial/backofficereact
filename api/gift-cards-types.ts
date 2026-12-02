/**
 * Tarjetas Regalo — tipos del contrato admin (docs/gift-cards/CONTRACT.md).
 */

export type GiftCardSeo = {
  title: string;
  description: string;
  h1: string;
  canonicalUrl: string;
  ogImageUrl: string;
  noindex: boolean;
  jsonldEnabled: boolean;
};

export type GiftCardMenuRef = { id: number; name: string };

export type GiftCardProduct = {
  id: number;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  peoplePerCard: number;
  validityMonths: number;
  maxPerOrder: number;
  stock?: number | null;
  soldOut?: boolean;
  allowDateSelection: boolean;
  requireDateSelection: boolean;
  allowHolidays: boolean;
  holidayExceptions: string[];
  menus: GiftCardMenuRef[];
  conditionsMd: string;
  imageUrl: string;
  seo: GiftCardSeo;
  isActive?: boolean;
  archivedAt?: string | null;
  archived?: boolean;
  sortOrder?: number;
  soldCount?: number;
};

export type GiftCardProductInput = Omit<GiftCardProduct, "id" | "menus" | "soldOut" | "soldCount"> & {
  menuIds: number[];
};

export type GiftCardStatus = "available" | "used" | "expired" | "voided" | "pending_payment";

export type GiftCard = {
  id: number;
  code: string;
  productName: string;
  peoplePerCard: number;
  menus: string[];
  qrImageUrl: string;
  qrUrl: string;
  status: GiftCardStatus;
  redeemedAt?: string | null;
  redeemedByName?: string | null;
  expiresAt: string;
  bookingDate?: string | null;
  bookingTime?: string | null;
  recipientName?: string | null;
  senderName?: string | null;
  dedication?: string | null;
  orderId?: number;
  index?: number;
  total?: number;
};

export type OrderStatus = "pending" | "paid" | "failed" | "refunded" | "partially_refunded";
export type DeliveryChannel = "email" | "whatsapp";
export type DeliveryState = "pending" | "sent" | "failed" | "retrying" | "read";

export type GiftCardDelivery = {
  id: number;
  channel: DeliveryChannel;
  status: DeliveryState;
  attempts: number;
  lastError?: string | null;
  sentAt?: string | null;
};

export type GiftCardEvent = {
  id: number;
  type: string;
  actor?: string | null;
  payload?: unknown;
  createdAt: string;
};

export type GiftCardOrder = {
  id: number;
  number?: string;
  purchaseToken?: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  recipientName?: string | null;
  sendToRecipient?: boolean;
  recipientEmail?: string | null;
  bookingDate?: string | null;
  bookingTime?: string | null;
  peopleTotal: number;
  totalCents: number;
  currency: string;
  status: OrderStatus;
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  receiptPdfUrl?: string | null;
  paidAt?: string | null;
  createdAt: string;
  cardsCount?: number;
  redeemedCount?: number;
  deliveries?: GiftCardDelivery[];
  cards?: GiftCard[];
  events?: GiftCardEvent[];
  customerUrl?: string | null;
  items?: { productId: number; productName: string; quantity: number; unitPriceCents: number; peoplePerCard: number }[];
};

export type GiftCardRedemption = {
  cardId: number;
  code: string;
  productName: string;
  people: number;
  redeemedAt: string;
  redeemedByName: string;
  override: boolean;
  reason: string;
};

export type ScanResultKind =
  | "valid"
  | "already_used"
  | "expired"
  | "holiday_not_allowed"
  | "menu_not_included"
  | "not_found"
  | "pending_payment"
  | "voided";

export type ScanRules = {
  allowHolidays?: boolean;
  holidayExceptions?: string[];
  menus?: (string | { id: number; name: string })[];
  holidayName?: string | null;
  message?: string | null;
  canOverride?: boolean;
};

export type ScanResponse = {
  result: ScanResultKind;
  card: GiftCard | null;
  order: GiftCardOrder | null;
  rules: ScanRules | null;
};

export type GiftCardStats = {
  soldLast30: number;
  revenueLast30Cents: number;
  pendingCards: number;
  pendingPeople: number;
  redeemedToday: number;
};

/** Normalizado desde GET /api/admin/stripe/connect/status → {connect:{charges_enabled,...}}. */
export type StripeConnectStatusData = {
  demo?: boolean;
  status?: string;
  connected?: boolean;
  accountId?: string | null;
  chargesEnabled: boolean;
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
  dashboardUrl?: string | null;
};

export type HolidayScope = "ES" | "CV" | "LOCAL" | "IMPORTANT";

export type Holiday = {
  id: number;
  date: string;
  name: string;
  scope: HolidayScope;
  restaurantId?: number | null;
  global?: boolean;
};

export type SelectableMenu = { id: number; name: string };
