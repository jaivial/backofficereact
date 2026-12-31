import type { BORole, BOSection } from "../lib/rbac";
// Coordination id: menu_type_codes_v1 - the numeric menu_type contract shared
// with the Go backend is defined once in the front source of truth module.
import type { MenuTypeCode } from "../ui/widgets/menus/menuTypeCodes";

export type BOUser = {
  id: number;
  email: string;
  username?: string | null;
  name: string;
  role: BORole;
  roleImportance: number;
  sectionAccess: BOSection[];
  /** A/B app version ("0.1" | "0.2") assigned per user + restaurant. */
  appVersion?: string;
  mustChangePassword?: boolean;
};

export type BORestaurant = {
  id: number;
  slug: string;
  name: string;
};

export type BOSession = {
  user: BOUser;
  restaurants: BORestaurant[];
  activeRestaurantId: number;
  preferences?: Record<string, string>;
};

export type APIError = {
  success: false;
  message: string;
  code?: string;
  moving_expiration_date?: string;
};

export type APISuccess<T extends Record<string, unknown> = Record<string, never>> = {
  success: true;
  moving_expiration_date?: string;
} & T;

export type Booking = {
  id: number;
  customer_name: string;
  contact_email: string;
  reservation_date: string;
  reservation_time: string;
  party_size: number;
  children: number;
  /** Coordination id: mobility_issues_v1 */
  has_mobility_issues?: boolean;
  /** Event / big-negotiation booking (booking_is_event_v1). */
  is_event?: boolean;
  /** How many of `party_size` have mobility issues. */
  mobility_people?: number;
  contact_phone: string | null;
  contact_phone_country_code: string | null;
  status: string | null;
  arroz_type: string | null;
  arroz_servings: string | null;
  commentary: string | null;
  babyStrollers: number | null;
  highChairs: number | null;
  table_number: string | null;
  preferred_floor_number: number | null;
  preferred_salon_id: number | null;
  preferred_salon_name?: string | null;
  added_date: string | null;
  special_menu: boolean;
  menu_de_grupo_id: number | null;
  principales_json: string | null;
  // Coordination id: booking_extras_v1
  extras?: BookingExtra[];
  extras_json?: string | null;
  /**
   * Snapshot of the special booking context, present when the booking was
   * created/edited against an active special date. Coordinates with the
   * backend snapshot column `special_json` (SPEC §3).
   * Coordination id: special_booking_v1 (crosses FE/BE).
   */
  special?: BookingSpecial | null;
  /** BunnyCDN QR PNG + Stripe receipt PDF. Coordination id: special_booking_qr_v1 */
  qr_url?: string | null;
  receipt_url?: string | null;
};

/**
 * Snapshot of a booking against an active special date (SPEC §3 + §4).
 * The same shape is used by the server when returning bookings from the admin
 * list/by-id endpoints and when the editor submits the create/update payload.
 */
export type BookingSpecialMenuItem = {
  dish_id: number;
  name: string;
};

export type BookingSpecialMenu = {
  special_date_menu_id: number;
  menu_id: number | null;
  label: string;
  unit_price: number;
  count: number;
  adelanto_per_unit: number;
  /** Selected payment method for this menu's adelanto (only meaningful when
   *  the special date requires adelanto). */
  adelanto_payment_method: import("./types").SpecialDatePaymentMethod | null;
  items: BookingSpecialMenuItem[];
  // Coordination id: special_date_section_menus_v1 - section of a special menu.
  section_id?: number | null;
};

export type BookingSpecialAdelantoByMethod = {
  method: import("./types").SpecialDatePaymentMethod;
  required: number;
  paid: number;
  pending: number;
};

/** Coordination id: special_date_stats_v1 */
export type SpecialDateStats = {
  date: string;
  bookings: number;
  people: number;
  menus: { label: string; count: number; principales: { name: string; count: number }[] }[];
  adelanto_paid_total: number;
  adelanto_by_method: { method: string; amount: number }[];
};

export type BookingSpecial = {
  title: string;
  is_prereserva: boolean;
  menus: BookingSpecialMenu[];
  adelanto_required_total: number;
  adelanto_paid_total: number;
  adelanto_pending_total: number;
  adelanto_status: "paid" | "pending";
  adelanto_by_method: BookingSpecialAdelantoByMethod[];
  amount_left: number;
};

export type BookingExtra = {
  id: number;
  slug: string;
  name: string;
  is_custom?: boolean;
  active?: boolean;
};

export type CancelledBookingItem = {
  id: number;
  booking_id: number;
  reservation_date: string;
  party_size: number;
  reservation_time: string;
  customer_name: string;
  contact_phone: string;
  contact_email: string;
  commentary: string;
  arroz_type: string | null;
  arroz_servings: string | null;
  babyStrollers: number;
  highChairs: number;
  cancellation_date: string;
  cancelled_by: string;
  cancelled_by_user_id: number | null;
  cancelled_by_name: string;
};

export type ModifiedBookingItem = {
  id: number;
  booking_id: number;
  original_reservation_date: string;
  field_modified: string;
  old_value: string;
  new_value: string;
  modified_by: string;
  modified_by_user_id: number | null;
  modified_by_name: string;
  customer_name: string;
  contact_phone: string;
  modification_date: string;
};

export type CalendarDay = {
  date: string;
  booking_count: number;
  total_people: number;
  limit: number;
  is_open: boolean;
};

export type DashboardMetrics = {
  date: string;
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  totalPeople: number;
};

export type InvoiceDashboardMetrics = {
  pendingCount: number;
  pendingAmount: number;
  monthIncome: number;
  weekSentCount: number;
};

export type AnalyticsGranularity = "day" | "week" | "month" | "quarter" | "year";

export type AnalyticsOverviewParams = {
  from: string;
  to: string;
  granularity: AnalyticsGranularity;
  compare?: "previous";
};

export type AnalyticsRefreshRequest = Pick<AnalyticsOverviewParams, "from" | "to">;

export type AnalyticsCostCoverage = {
  knownQuantity: number;
  totalQuantity: number;
  percent: number;
};

export type AnalyticsSummary = {
  invoicedRevenueEUR: number;
  posRevenueEUR: number;
  posRefundsEUR: number;
  totalRevenueEUR: number;
  costOfGoodsEUR: number | null;
  costOfGoodsLabel: string;
  stockPurchasesEUR: number | null;
  stockPurchasesLabel: string;
  wasteCostEUR: number | null;
  wasteCostLabel: string;
  identifiedPeople: number;
  wasteQuantity: number;
  costCoverage: AnalyticsCostCoverage;
  stockPurchaseCoverage: AnalyticsCostCoverage;
};

export type AnalyticsSeriesPoint = {
  from: string;
  to: string;
  summary: AnalyticsSummary;
};

export type AnalyticsComparison = {
  from: string;
  to: string;
  summary: AnalyticsSummary;
  deltaPercent: Record<string, number>;
};

export type AnalyticsWasteBreakdownEntry = {
  reason: string;
  quantity: number;
  knownCostEUR: number;
  unknownQuantity: number;
  costLabel: string;
};

export type AnalyticsTopItem = {
  name: string;
  quantity: number;
  revenueEUR: number;
};

export type AnalyticsPaymentMethod = {
  method: string;
  amountEUR: number;
  count: number;
};

export type AnalyticsDayOfWeek = {
  day: string;
  revenueEUR: number;
  covers: number;
};

export type AnalyticsHourly = {
  hour: string;
  covers: number;
  revenueEUR: number;
};

export type AnalyticsCategoryRevenue = {
  category: string;
  amountEUR: number;
  percentage: number;
};

export type AnalyticsDataQuality = {
  currency: "EUR";
  nonEurDocuments: number;
  unidentifiedDocuments: number;
  costCoverage: AnalyticsCostCoverage;
  unknownCostQuantity: number;
  stockPurchaseCoverage: AnalyticsCostCoverage;
  unknownPurchaseQuantity: number;
  wasteCostCoverage: AnalyticsCostCoverage;
  unknownWasteQuantity: number;
  refreshRequired: boolean;
};

export type AnalyticsOverviewPayload = {
  currency: "EUR";
  from: string;
  to: string;
  granularity: AnalyticsGranularity;
  summary: AnalyticsSummary;
  comparison: AnalyticsComparison | null;
  series: AnalyticsSeriesPoint[];
  wasteBreakdown: AnalyticsWasteBreakdownEntry[];
  dataQuality: AnalyticsDataQuality;
  topItems: AnalyticsTopItem[];
  paymentMethods: AnalyticsPaymentMethod[];
  dayOfWeek: AnalyticsDayOfWeek[];
  hourlyDistribution: AnalyticsHourly[];
  revenueByCategory: AnalyticsCategoryRevenue[];
};

export type AnalyticsOverview = APISuccess<AnalyticsOverviewPayload>;

export type AnalyticsRefreshPayload = {
  runId: number;
  rowsWritten: number;
  from: string;
  to: string;
  mode: "idempotent_selected_range_rebuild";
  outbox: false;
};

export type AnalyticsRefreshResponse = APISuccess<AnalyticsRefreshPayload> | APIError;

/** AI usage + WhatsApp ledger — tags `ai_usage_stats_api_v1`, `whatsapp_message_logs_api_v1`. */
export type MessagingGranularity = "week" | "month" | "year";

export type AIUsageSummary = {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  costUsd: number;
  unpricedCalls: number;
};

export type AIUsagePeriod = {
  period: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  costUsd: number;
};

export type AIUsageModelRow = AIUsagePeriod & {
  provider: string;
  model: string;
  priced: boolean;
};

export type AIUsageFeatureRow = AIUsagePeriod & {
  feature: string;
};

export type AIUsagePricing = {
  provider: string;
  model: string;
  flat: boolean;
  peak: {
    inputUsdPerMillion: number;
    outputUsdPerMillion: number;
    cacheReadUsdPerMillion: number;
    cacheWriteUsdPerMillion: number;
  };
  offPeak: {
    inputUsdPerMillion: number;
    outputUsdPerMillion: number;
    cacheReadUsdPerMillion: number;
    cacheWriteUsdPerMillion: number;
  };
};

export type AIUsagePayload = {
  from: string;
  to: string;
  granularity: MessagingGranularity;
  summary: AIUsageSummary;
  series: AIUsagePeriod[];
  byModel: AIUsageModelRow[];
  byFeature: AIUsageFeatureRow[];
  pricing: AIUsagePricing[];
};

export type AIUsageResponse = APISuccess<AIUsagePayload> | APIError;

export type WhatsAppLogRow = {
  id: number;
  direction: "inbound" | "outbound";
  messageType: string;
  userPhone: string;
  content: string;
  source: string;
  status: "received" | "sent" | "failed";
  toolName: string;
  createdAt: string;
};

export type WhatsAppLogPeriod = {
  period: string;
  inbound: number;
  outbound: number;
  total: number;
};

export type WhatsAppLogSummary = {
  total: number;
  inbound: number;
  outbound: number;
  failed: number;
};

export type WhatsAppLogPayload = {
  from: string;
  to: string;
  granularity: MessagingGranularity;
  summary: WhatsAppLogSummary;
  series: WhatsAppLogPeriod[];
  logs: WhatsAppLogRow[];
  page: number;
  limit: number;
  hasMore: boolean;
};

export type WhatsAppLogResponse = APISuccess<WhatsAppLogPayload> | APIError;

/** Affluence (client flow) analytics — tag `affluence_stats_v1`. */
export type AffluenceBucket = "day" | "week" | "month" | "year";

export type AffluenceTotals = {
  bookings: number;
  covers: number;
  avgPartySize: number;
  activeDays: number;
  avgCoversPerActiveDay: number;
};

export type AffluenceSeriesPoint = {
  key: string;
  bookings: number;
  covers: number;
};

export type AffluenceWeekdayPoint = {
  weekday: number;
  bookings: number;
  covers: number;
};

export type AffluenceHistory = {
  firstDate: string | null;
  lastDate: string | null;
};

export type AffluencePayload = {
  tag: string;
  from: string;
  to: string;
  bucket: AffluenceBucket;
  history: AffluenceHistory;
  totals: AffluenceTotals;
  previous: AffluenceTotals & { from: string; to: string };
  deltaPercent: { bookings: number | null; covers: number | null };
  series: AffluenceSeriesPoint[];
  weekday: AffluenceWeekdayPoint[];
};

/** Success payload plus the standard APIError branch (discriminated by `success`). */
export type AffluenceResponse = APISuccess<AffluencePayload> | APIError;

export type AffluenceSeasonalWeek = {
  bookings: number;
  covers: number;
};

export type AffluenceSeasonalMonth = {
  month: number;
  bookings: number;
  covers: number;
  weeks: AffluenceSeasonalWeek[];
};

export type AffluenceSeasonalYear = {
  year: number;
  bookings: number;
  covers: number;
  partial: boolean;
  deltaPercentCovers: number | null;
  /** True when the delta compares an unfinished season against the previous year up to the same day. */
  deltaToDate: boolean;
  months: AffluenceSeasonalMonth[];
};

export type AffluenceSeasonalPayload = {
  tag: string;
  months: number[];
  today: string;
  years: AffluenceSeasonalYear[];
};

export type AffluenceSeasonalResponse = APISuccess<AffluenceSeasonalPayload> | APIError;

/** Manual billing ledger for Estadísticas > Ventas — tag `manual_billing_stats_v1`. */
export type ManualBillingEntry = {
  id: number;
  date: string;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
  vatRate: number;
  includesVat: boolean;
};

export type ManualBillingTotals = {
  entries: number;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
  vatIncludedEntries: number;
  activeDays: number;
  avgGrossEUR: number;
};

export type ManualBillingSeriesPoint = {
  key: string;
  entries: number;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
};

export type ManualBillingWeekdayPoint = {
  weekday: number;
  entries: number;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
};

export type ManualBillingVatRateRow = {
  rate: number;
  entries: number;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
};

export type ManualBillingPayload = {
  tag: string;
  from: string;
  to: string;
  bucket: AffluenceBucket;
  history: AffluenceHistory;
  totals: ManualBillingTotals;
  previous: ManualBillingTotals & { from: string; to: string };
  deltaPercent: { entries: number | null; grossEUR: number | null; netEUR: number | null; vatEUR: number | null };
  series: ManualBillingSeriesPoint[];
  weekday: ManualBillingWeekdayPoint[];
  vatBreakdown: ManualBillingVatRateRow[];
  /** True when the range has more entries than the latest-200 list shows. */
  entriesTruncated?: boolean;
  entries: ManualBillingEntry[];
};

/** Success payload plus the standard APIError branch (discriminated by `success`). */
export type ManualBillingResponse = APISuccess<ManualBillingPayload> | APIError;

export type ManualBillingCreateInput = {
  date: string;
  /** Signed amount: negative entries subtract from every total. */
  amount: number;
  includesVat: boolean;
  /** Only meaningful when `includesVat`; the backend defaults it to 10%. */
  vatRate?: number;
};

export type ManualBillingCreateResponse = APISuccess<{ tag: string; entry: ManualBillingEntry }> | APIError;

export type ManualBillingSeasonalWeek = {
  entries: number;
  grossEUR: number;
  netEUR: number;
  vatEUR: number;
};

export type ManualBillingSeasonalMonth = ManualBillingSeasonalWeek & {
  month: number;
  weeks: ManualBillingSeasonalWeek[];
};

export type ManualBillingSeasonalYear = ManualBillingSeasonalWeek & {
  year: number;
  partial: boolean;
  /** Gross delta against the previous listed year (null when there is none). */
  deltaPercentGross: number | null;
  /** True when an unfinished season compared the previous year only up to the same date. */
  deltaToDate: boolean;
  months: ManualBillingSeasonalMonth[];
};

export type ManualBillingSeasonalPayload = {
  tag: string;
  months: number[];
  today: string;
  history: AffluenceHistory;
  years: ManualBillingSeasonalYear[];
};

export type ManualBillingSeasonalResponse = APISuccess<ManualBillingSeasonalPayload> | APIError;

export type MenuVisibilityItem = {
  menuKey: string;
  menuName: string;
  isActive: boolean;
  updatedAt?: string;
};

export type MenuDish = {
  num: number;
  descripcion: string;
  tipo: string;
  alergenos: string[];
  active: boolean;
  descripcion_english?: string;
};

export type MenuTable = {
  table: string;
  price: string | null;
  dishes: MenuDish[];
};

export type Postre = {
  num: number;
  descripcion: string;
  alergenos: string[];
  active: boolean;
  precio?: number;
  descripcion_english?: string;
};

export type Vino = {
  num: number;
  tipo: string;
  nombre: string;
  precio: number;
  descripcion: string;
  bodega: string;
  denominacion_origen: string;
  graduacion: number;
  anyo: string;
  active: boolean;
  has_foto: boolean;
  foto_url?: string;
  /** Wine can be produced too (sangria, house preparations), so it carries the
   *  same stock link as comida items. */
  production_type?: "RAW" | "MANUFACTURED";
  stock_recipe_id?: number | null;
  stock_item_id?: number | null;
  ai_requested_img?: boolean;
  ai_generating_img?: boolean;
  ai_generated_img?: string | null;
  nombre_english?: string;
  descripcion_english?: string;
  bodega_english?: string;
  denominacion_origen_english?: string;
  tipo_english?: string;
};

export type FoodItem = {
  num: number;
  tipo: string;
  nombre: string;
  precio: number;
  descripcion: string;
  /** comida_description_toggle_v1: false hides the description on the web (text kept). */
  description_enabled?: boolean;
  titulo: string;
  suplemento: number;
  alergenos: string[];
  active: boolean;
  has_foto: boolean;
  foto_url?: string;
  categoria?: string;
  category_id?: number | null;
  category_slug?: string;
  ai_generating?: boolean;
  /** RAW = bought and sold as-is; MANUFACTURED = produced from a technical sheet. */
  production_type?: "RAW" | "MANUFACTURED";
  stock_recipe_id?: number | null;
  stock_item_id?: number | null;
  nombre_english?: string;
  descripcion_english?: string;
  titulo_english?: string;
  tipo_english?: string;
  categoria_english?: string;
};

export type ComidaTipo = "vinos" | "cafes" | "postres" | "platos" | "bebidas";

export type FoodCategory = {
  id: number;
  name: string;
  slug: string;
  source: "base" | "custom";
  active: boolean;
};

export type ComidaItem = {
  num: number;
  tipo: string;
  nombre: string;
  precio: number;
  descripcion: string;
  active: boolean;
  has_foto: boolean;
  foto_url?: string;
  titulo?: string;
  suplemento?: number;
  alergenos?: string[];
  bodega?: string;
  denominacion_origen?: string;
  graduacion?: number;
  anyo?: string;
  categoria?: string;
  category_id?: number | null;
  category_slug?: string;
  source_type: ComidaTipo;
};

export type GroupMenuSummary = {
  id: number;
  menu_title: string;
  price: string;
  included_coffee: boolean;
  active: boolean;
  min_party_size: number;
  created_at?: string;
  modified_at?: string;
};

export type GroupMenu = {
  id: number;
  menu_title: string;
  price: string;
  included_coffee: boolean;
  active: boolean;
  menu_subtitle: any;
  entrantes: any;
  principales: any;
  postre: any;
  beverage: any;
  comments: any;
  min_party_size: number;
  main_dishes_limit: boolean;
  main_dishes_limit_number: number;
  created_at?: string;
  modified_at?: string;
};

export type GroupMenuV2Summary = {
  id: number;
  menu_title: string;
  price: string;
  active: boolean;
  is_draft: boolean;
  /** Coordination id: menu_type_codes_v1 - numeric menu_type code. */
  menu_type: MenuTypeCode;
  created_at?: string;
  modified_at?: string;
};

export type GroupMenuV2AIDish = {
  dish_id: number;
  ai_requested: boolean;
  ai_generating: boolean;
  ai_requested_img?: boolean;
  ai_generating_img?: boolean;
  ai_generated_img?: string | null;
};

export type GroupMenuV2AIImages = {
  enabled?: boolean;
  dishes?: GroupMenuV2AIDish[];
  by_dish?: Record<string, GroupMenuV2AIDish>;
  [key: string]: unknown;
};

export type GroupMenuV2Dish = {
  id: number;
  section_id: number;
  catalog_dish_id?: number | null;
  title: string;
  description: string;
  description_enabled?: boolean;
  allergens: string[];
  supplement_enabled: boolean;
  supplement_price: number | null;
  price: number | null;
  active: boolean;
  position: number;
  foto_url?: string;
  image_url?: string;
  ai_requested?: boolean;
  ai_generating?: boolean;
  ai_requested_img?: boolean;
  ai_generating_img?: boolean;
  ai_generated_img?: string | null;
  // Coordination id: dessert_section_source_v1 - dish owned by the general
  // desserts carta, so the editor renders it read-only.
  read_only?: boolean;
};

// Coordination id: menu_section_cta_v1 - target is a whitelisted public route.
export type MenuSectionCtaTarget = "cafes";
export type MenuSectionCta = {
  enabled: boolean;
  label: string;
  target: MenuSectionCtaTarget;
  href?: string;
};

export type GroupMenuV2Section = {
  id: number;
  title: string;
  display_title?: string;
  subtitle?: string;
  tab_label?: string;
  kind: string;
  // Coordination id: dessert_section_source_v1 ("general" mirrors the general
  // desserts carta and is read-only; "custom" owns its own dish list).
  dessert_source?: string;
  position: number;
  // Coordination id: menu_section_public_placement_v1 (DB -> BO -> public nav)
  public_page_active?: boolean;
  web_placement?: string;
  annotations: string[];
  // Coordination id: menu_section_cta_v1 - optional button under the section.
  cta?: MenuSectionCta | null;
  dishes: GroupMenuV2Dish[];
};

export type GroupMenuV2Settings = {
  included_coffee: boolean;
  beverage: {
    type: string;
    price_per_person?: number | null;
    has_supplement?: boolean;
    supplement_price?: number | null;
  };
  comments: string[];
  important_info: string[];
  min_party_size: number;
  main_dishes_limit: boolean;
  main_dishes_limit_number: number;
};

export type GroupMenuV2MenuPreview = {
  show_menu_preview_image?: boolean;
  menu_preview_image_url?: string;
  menu_preview_ai_requested?: boolean;
  menu_preview_ai_generating?: boolean;
  ai_requested_img?: boolean;
  ai_generating_img?: boolean;
  ai_generated_img?: string | null;
};

export type SliderMode = "default" | "custom" | "both" | "hidden";

export type MenuSliderImage = {
  id: number;
  image_url: string;
  position: number;
  is_default: boolean;
  created_at: string;
};

export type MenuSlider = {
  show_slider: boolean;
  mode: SliderMode;
  ai_enabled: boolean;
  ai_generating?: number;
  images: MenuSliderImage[];
};

export type MenuPublicSEO = {
  seo_slug: string;
  seo_title: string;
  seo_title_english: string;
  seo_description: string;
  seo_description_english: string;
  seo_h1: string;
  seo_h1_english: string;
  /** Coordination id: menu_seo_content_v1 - intro + FAQ (blocks "question\nanswer" separated by a blank line). */
  seo_intro?: string;
  seo_intro_english?: string;
  seo_faq?: string;
  seo_faq_english?: string;
  /** Coordination id: menu_local_intent_content_v1 - dynamic local-intent block above the menu card. */
  local_intent_title?: string;
  local_intent_title_english?: string;
  local_intent_text?: string;
  local_intent_text_english?: string;
  local_intent_conditions?: string;
  local_intent_conditions_english?: string;
};

export type GroupMenuV2 = MenuPublicSEO & {
  id: number;
  menu_title: string;
  price: string;
  active: boolean;
  is_draft: boolean;
  /** Coordination id: menu_type_codes_v1 - numeric menu_type code. */
  menu_type: MenuTypeCode;
  menu_subtitle: string[];
  show_dish_images: boolean;
  show_section_tabs: boolean;
  show_menu_preview_image?: boolean;
  ai_images?: GroupMenuV2AIImages | GroupMenuV2AIDish[] | null;
  menu_preview_image_url?: string;
  menu_preview_ai_requested?: boolean;
  menu_preview_ai_generating?: boolean;
  ai_requested_img?: boolean;
  ai_generating_img?: boolean;
  ai_generated_img?: string | null;
  menu_preview?: GroupMenuV2MenuPreview | null;
  special_menu_image_url?: string;
  // Coordination id: special_menu_sections_v1 - ordered list of image sections
  // (title + image) editable from /app/comida/menus/crear?menuId= step 4.
  special_menu_sections?: SpecialMenuSection[];
  special_date?: MenuSpecialDate | null;
  // Coordination id: special_menu_cta_v1
  special_cta?: SpecialMenuCta | null;
  // Coordination id: special_menu_schedule_v1
  special_schedule?: SpecialMenuSchedule | null;
  // Coordination id: special_menu_principales_v1 - "Anadir platos principales".
  special_principales_enabled?: boolean;
  // Coordination id: special_menu_group_booking_v1 - the special menu can be
  // offered as a group menu and its principals become mandatory when booking.
  special_group_menu_enabled?: boolean;
  special_principales_required?: boolean;
  // Coordination id: special_menu_visibility_v1 - same dropdown the food-type
  // settings already use (inside_menus | independent_section) plus an on/off
  // toggle scoped per menu.
  web_placement?: string;
  menu_public_active?: boolean;
  // Coordination id: menu_editor_preview_open_v1 - per (user, restaurant, menu)
  // editor/preview split of this menu id, hydrated from the menu REST and
  // written only over the group-menus-v2 socket.
  editor_preview_open?: boolean;
  /** Coordination id: menu_reorder_settings_v1 - absent means both enabled. */
  reorder_settings?: MenuReorderSettings;
  settings: GroupMenuV2Settings;
  sections: GroupMenuV2Section[];
};

// Coordination id: special_menu_sections_v1
// One section = one optional title + one image, persisted to the
// special_menu_sections table and surfaced to the public site in display
// order. The editor mirrors this shape in its in-memory state.
export type SpecialMenuSection = {
  id: number;
  title: string;
  image_url: string;
  // Coordination id: special_menu_sections_image_state_v1 - upload state the
  // editor hydrates from: skeleton (uploading), image (ready) or default (empty).
  image_state?: "empty" | "uploading" | "ready";
  position: number;
  created_at?: string;
  // Coordination id: special_menu_price_date_v1 - null means "no price".
  price?: number | null;
  // Coordination id: special_menu_principales_v1 - dishes guests pick from.
  principales?: SpecialMenuPrincipal[];
};

// Coordination id: special_menu_price_date_v1 - special day a special menu
// belongs to (drives the reservas date query and the prereserva notice).
// Coordination id: special_menu_principales_v1 - one dish of a section.
export type SpecialMenuPrincipal = {
  id: number;
  dish_id: number;
  title: string;
  description: string;
  allergens: string[];
  position: number;
};

// Coordination id: special_menu_cta_v1 - "Mostrar boton reservar" config.
export type SpecialMenuCtaAction = "menu" | "whatsapp" | "reservas";

export type SpecialMenuCtaConfig = {
  enabled: boolean;
  label: string;
  action: SpecialMenuCtaAction;
  menu_id: number;
  whatsapp_phone: string;
  whatsapp_message: string;
  special_date_id: number;
};

// Config + the absolute link the backend resolves on the tenant website.
export type SpecialMenuCta = SpecialMenuCtaConfig & {
  href: string;
  opens_new_tab: boolean;
  website_base_url: string;
  target_date?: string;
  default_whatsapp_phone: string;
};

// Coordination id: special_menu_schedule_v1 - active dates of a special menu
// and of its page. Dates are Europe/Madrid days, both ends included; "" is an
// open end. `timeline` is the result of every stretch of days.
export type SpecialMenuState = "open" | "full" | "alternative" | "redirect" | "gone";

export type SpecialMenuScheduleConfig = {
  menu_from: string;
  menu_until: string;
  page_from: string;
  page_until: string;
  menu_off: Exclude<SpecialMenuState, "open">;
  page_off: Exclude<SpecialMenuState, "open" | "full">;
  alt_title: string;
  alt_title_english: string;
  alt_text: string;
  alt_text_english: string;
  alt_image_url: string;
};

export type SpecialMenuSchedule = {
  config: SpecialMenuScheduleConfig;
  today: string;
  timeline: Array<{ from: string; state: SpecialMenuState }>;
};

export type MenuSpecialDate = {
  id: number;
  date: string;
  title: string;
  is_active: boolean;
  prereserva_enabled: boolean;
};

// Coordination id: menu_reorder_settings_v1
export type MenuReorderSettings = {
  sections_reorder_enabled: boolean;
  dishes_reorder_enabled: boolean;
};

export type DishCatalogItem = {
  id: number;
  /** "menu" = dish reused from another menu section (library search). */
  source?: "menu";
  title: string;
  description: string;
  allergens: string[];
  default_supplement_enabled: boolean;
  default_supplement_price: number | null;
  foto_url?: string;
  image_url?: string;
  updated_at?: string;
};

export type ConfigDayStatus = {
  date: string;
  isOpen: boolean;
};

export type ConfigDayRangeResult = {
  dates: string[];
  isOpen: boolean;
};

export type OpeningMode = "morning" | "night" | "both";

export type WeekdayOpen = {
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
  sunday: boolean;
};

export type ConfigOpeningHours = {
  date: string;
  openingMode: OpeningMode;
  morningHours: string[];
  nightHours: string[];
  hours: string[];
  source?: "default" | "override";
};

export type ConfigMesasDeDos = {
  date: string;
  limit: string;
  source?: "default" | "override";
};

export type ConfigMesasDeTres = {
  date: string;
  limit: string;
  source?: "default" | "override";
};

export type ConfigSalonCondesa = {
  date: string;
  state: boolean;
};

export type ConfigDailyLimit = {
  date: string;
  limit: number;
  totalPeople: number;
  freeBookingSeats: number;
  source?: "default" | "override";
};

export type ConfigDefaults = {
  openingMode: OpeningMode;
  morningHours: string[];
  nightHours: string[];
  hours: string[];
  weekdayOpen: WeekdayOpen;
  dailyLimit: number;
  mesasDeDosLimit: string;
  mesasDeTresLimit: string;
  hourSplitEnabled: boolean;
  defaultHourPercentages: Record<string, number>;
  allowFloorReservation: boolean;
  allowSalonReservation: boolean;
  /** Global "problemas de movilidad" question (coordination id mobility_day_override_v1). */
  mobility_enabled: boolean;
};

/** Per-day mobility question override: `null` inherits the global default. */
export type MobilityDayConfig = {
  date: string;
  mobility_enabled: boolean | null;
  effective: boolean;
};

/** By-hour client split configuration for a date (effective flag + per-hour split). */
export type HourSplitConfig = {
  date: string;
  enabled: boolean;
  source: "override" | "default";
  dailyLimit: number;
  totalPeople: number;
  activeHours: string[];
  percentages: Record<string, number>;
  /** Present only when `enabled` is true. */
  hourlyCapacities?: Record<string, number>;
  bookingsByHour: Record<string, number>;
};

export type HourSplitPercentagesPayload =
  | { date: string; percentages: Record<string, number> }
  | { date: string; hour: string; percentage: number }
  | { date: string; hour: string; people: number };

/** Location booking toggles for a date (global default, per-date override, effective). */
export type LocationBookingConfig = {
  date: string;
  global: { allowFloorReservation: boolean; allowSalonReservation: boolean };
  override: { allowFloorReservation: boolean | null; allowSalonReservation: boolean | null };
  effective: { allowFloorReservation: boolean; allowSalonReservation: boolean };
};

export type ConfigFloor = {
  id: number;
  floorNumber: number;
  name: string;
  isGround: boolean;
  active: boolean;
  /** Max occupancy (aforo) for this floor; 0 = unbounded. */
  maxAforo?: number;
  /** Sum of the capacity of this floor's salons with a capacity limit. */
  totalSalonAforo?: number;
  /** Set on date-scoped floors: the date this floor exists for. */
  dateScoped?: string;
};

export type ConfigSalon = {
  id: number;
  floorId: number;
  floorNumber: number;
  floorName: string;
  name: string;
  hasCapacityLimit: boolean;
  capacityLimit: number;
  isActive: boolean;
  displayOrder: number;
  dateScoped?: string;
};

export type ConfigSalonInput = {
  floorId: number;
  name: string;
  hasCapacityLimit: boolean;
  capacityLimit: number;
  isActive?: boolean;
  date?: string;
};

export type RestaurantInfo = {
  direccion: string;
  telefono: string;
  /** Number a human answers: the WhatsApp bot hands it over for same-day handoff. */
  managementPhone: string;
  email: string;
  website: string;
  cif: string;
  direccionFacturacion: string;
  clasificacion: "persona_fisica" | "sociedad";
  tipoEmpresa: "autonomo" | "sl" | "sl_new" | "sl_micro" | "sa";
};

export type TableMapItem = {
  id: number;
  restaurant_id: number;
  area_id: number;
  name: string;
  /** Per-restaurant unique alphanumeric table number shown on the map node (e.g. "4", "4B"). */
  numero_mesa: string;
  capacity: number;
  status: "available" | "occupied" | "reserved";
  x_pos: number;
  y_pos: number;
  shape: "round" | "square";
  fill_color: string;
  outline_color: string;
  style_preset: string;
  texture_image_url: string;
  metadata?: Record<string, unknown>;
  pos_visit?: { visit_id: number; covers: number; opened_at: string };
  updated_at?: string;
};

export type TableMapArea = {
  id: number;
  restaurant_id: number;
  name: string;
  bg_color?: string;
  metadata?: Record<string, unknown>;
  tables: TableMapItem[];
};

/**
 * Template scope for the table map.
 * - "template" (default after a template is saved): edits propagate to all days.
 * - "day": edits are stored per-day and do not affect the template or other days.
 */
export type TableMapTemplateScope = "template" | "day";

/**
 * Cross-day layout template. The template owns the limit area polygon
 * (`limit_area_template_points`) and the draw elements
 * (`draw_elements_template`). Per-day customer data (booking_states,
 * table_positions) is intentionally NOT part of the template.
 */
export type TableMapLayoutTemplate = {
  limit_area_template_points?: Array<{ x: number; y: number }>;
  draw_elements_template?: Array<Record<string, unknown>>;
  template_updated_at?: string;
  [key: string]: unknown;
};

export type TableMapTemplateResponse = APISuccess<{
  entity: "template";
  floor_number: number;
  has_template: boolean;
  template: TableMapLayoutTemplate;
  scope: TableMapTemplateScope;
}>;

export type TableMapListLayout = {
  areas: TableMapArea[];
  map: Record<string, unknown>;
  template?: TableMapLayoutTemplate;
  scope?: TableMapTemplateScope;
  date: string;
  floor_number: number;
  generated_at: string;
};

export type RestaurantIntegrations = {
  n8nWebhookUrl: string;
  enabledEvents: string[];
  uazapiUrl: string;
  uazapiToken: string;
  restaurantWhatsappNumbers: string[];
};

/** WhatsApp booking notification settings (coordination id: bkg-wa-notif). */
export type BookingNotificationSettings = {
  sendConfirmation: boolean;
  sendReconfirmation: boolean;
  reconfirmationDaysBefore: number;
};

export type RestaurantBranding = {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  emailFromName: string;
  emailFromAddress: string;
};

export type Member = {
  id: number;
  boUserId: number | null;
  firstName: string;
  lastName: string;
  email: string | null;
  dni: string | null;
  bankAccount: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  photoUrl: string | null;
  weeklyContractHours: number;
  isCurrentUser?: boolean;
};

export type MemberCompensation = {
  id: number;
  payType: "MONTHLY" | "HOURLY";
  grossAmount: number;
  monthlyHours: number | null;
  employerCostPct: number;
  effectiveHourlyCost: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  notes: string | null;
};

export type MemberCompensationInput = Omit<MemberCompensation, "id" | "effectiveHourlyCost">;

export type LabourCostReport = {
  from: string;
  to: string;
  totalMinutes: number;
  totalCost: number;
  missingCompensationMembers: string[];
  members: { memberId: number; name: string; minutesWorked: number; cost: number; missingCompensation: boolean }[];
};

export type DeliveryAttempt = {
  channel: "email" | "whatsapp";
  target: string;
  sent: boolean;
  error?: string;
};

export type MemberInvitationPreview = {
  memberId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  dni: string | null;
  phone: string | null;
  photoUrl: string | null;
  roleSlug: string;
  roleLabel: string;
  expiresAt: string;
  hasOnboardingGuid?: boolean;
};

export type InvitationOnboardingMember = {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  dni: string | null;
  phone: string | null;
  photoUrl: string | null;
  username?: string | null;
  roleSlug: string;
  roleLabel: string;
};

export type PasswordResetPreview = {
  memberId: number;
  firstName: string;
  lastName: string;
  email: string | null;
  username?: string | null;
  expiresAt: string;
};

export type MemberStatsPoint = {
  date: string;
  label: string;
  hours: number;
};

export type MemberStatsSummary = {
  workedHours: number;
  expectedHours: number;
  progressPercent: number;
  weeklyWorkedHours: number;
  weeklyContractHours: number;
  weeklyProgressPercent: number;
};

export type MemberStats = {
  view: "weekly" | "monthly" | "quarterly" | "yearly";
  date: string;
  startDate: string;
  endDate: string;
  points: MemberStatsPoint[];
  summary: MemberStatsSummary;
};

export type MemberTimeBalance = {
  quarter: {
    startDate: string;
    endDate: string;
    cutoffDate: string;
    label: string;
  };
  weeklyContractHours: number;
  workedHours: number;
  expectedHours: number;
  balanceHours: number;
};

export type MemberStatsTableRow = {
  date: string;
  label: string;
  workedHours: number;
  expectedHours: number;
  difference: number;
};

export type MemberYearStats = {
  year: number;
  totalWorkedHours: number;
  totalExpectedHours: number;
  balance: number;
  months: MemberStatsTableRow[];
  quarters: MemberStatsTableRow[];
  weeks: MemberStatsTableRow[];
};

export type RoleCatalogItem = {
  slug: BORole;
  label: string;
  sortOrder: number;
  importance: number;
  level: number;
  iconKey: string;
  isSystem: boolean;
  permissions: string[];
};

export type RoleUserItem = {
  id: number;
  email: string;
  name: string;
  role: BORole;
  roleImportance: number;
  appVersion?: string;
};

export type RoleCurrentUser = {
  id: number;
  role: BORole;
  roleImportance: number;
};

export type FichajeMemberRef = {
  id: number;
  fullName: string;
  dni: string | null;
};

export type FichajeHourlyCost = {
  memberId: number;
  name: string;
  effectiveHourlyCost: number;
};

export type FichajePosRevenueHour = {
  hour: number;
  grossCents: number;
};

export type FichajePosRevenue = {
  date: string;
  totalGrossCents: number;
  byHour: FichajePosRevenueHour[];
};

export type FichajePosSeriesPoint = {
  time: string;
  grossCents: number;
  costCents: number;
};

export type FichajeActiveEntry = {
  id: number;
  memberId: number;
  memberName: string;
  workDate: string;
  startTime: string;
  startAtIso: string;
};

export type FichajeSchedule = {
  id: number;
  memberId: number;
  memberName: string;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes?: number;
  updatedAt: string;
};

export type TimeEntry = {
  id: number;
  memberId: number;
  memberName: string;
  workDate: string;
  startTime: string;
  endTime: string | null;
  minutesWorked: number;
  source: string;
};

export type FichajeState = {
  now: string;
  member: FichajeMemberRef | null;
  activeEntry: FichajeActiveEntry | null;
  activeEntries: FichajeActiveEntry[];
  scheduleToday: FichajeSchedule | null;
};

export type HorarioMonthPoint = {
  date: string;
  assignedCount: number;
};
export type HorariosCalendarSchedule = {
  startTime: string;
  endTime: string;
};

export type HorariosCalendarDayWorker = {
  memberId: number;
  memberName: string;
  photoUrl: string;
  schedules: HorariosCalendarSchedule[];
};

export type HorariosCalendarDay = {
  date: string;
  workers: HorariosCalendarDayWorker[];
};

export type HorariosCalendarResponse = {
  success: boolean;
  year: number;
  month: number;
  totalMembers: number;
  days: HorariosCalendarDay[];
};

// Currency types
export type CurrencyCode = "EUR" | "USD" | "GBP";

export type CurrencyConfig = {
  code: CurrencyCode;
  symbol: string;
  name: string;
  exchangeRateToEUR: number; // Rate to convert to EUR (base currency)
};

export type CurrencySettings = {
  defaultCurrency: CurrencyCode;
  currencies: CurrencyConfig[];
};

export const CURRENCY_OPTIONS: { value: CurrencyCode; label: string; symbol: string }[] = [
  { value: "EUR", label: "Euro", symbol: "€" },
  { value: "USD", label: "Dólar estadounidense", symbol: "$" },
  { value: "GBP", label: "Libra esterlina", symbol: "£" },
];

// Exchange rates configuration (rates to convert TO EUR)
// Example: 1 USD = 0.92 EUR, 1 GBP = 1.18 EUR
export const DEFAULT_CURRENCY_RATES: Record<CurrencyCode, number> = {
  EUR: 1,
  USD: 0.92,
  GBP: 1.18,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
};

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const symbol = CURRENCY_SYMBOLS[currency] || "€";
  return `${symbol}${amount.toFixed(2)}`;
}

export function convertCurrency(amount: number, fromCurrency: CurrencyCode, toCurrency: CurrencyCode): number {
  if (fromCurrency === toCurrency) return amount;

  // Convert to EUR first, then to target currency
  const rates = DEFAULT_CURRENCY_RATES;
  const amountInEUR = amount / rates[fromCurrency];
  return amountInEUR * rates[toCurrency];
}

export type InvoiceStatus = "borrador" | "solicitada" | "pendiente" | "enviada" | "pagada";
export type PaymentMethod = "efectivo" | "tarjeta" | "transferencia" | "bizum" | "cheque";
export type InvoiceCategory = "reserva" | "productos" | "servicios" | "otros" | "nota_credito";

export const INVOICE_CATEGORY_OPTIONS: { value: InvoiceCategory; label: string }[] = [
  { value: "reserva", label: "Reserva" },
  { value: "productos", label: "Productos" },
  { value: "servicios", label: "Servicios" },
  { value: "otros", label: "Otros" },
  { value: "nota_credito", label: "Nota de credito" },
];

export type InvoicePayment = {
  id: number;
  invoice_id: number;
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  notes?: string;
  created_at: string;
};

export type InvoicePaymentInput = {
  amount: number;
  payment_method: PaymentMethod;
  payment_date: string;
  notes?: string;
};

export type InvoiceAddress = {
  street?: string;
  number?: string;
  postal_code?: string;
  city?: string;
  province?: string;
  country?: string;
};

export type InvoiceAttachment = {
  id: number;
  invoice_id: number;
  filename: string;
  original_name: string;
  mime_type: string;
  size: number;
  url: string;
  created_at: string;
};

export type Invoice = {
  id: number;
  restaurant_id: number;
  invoice_number?: string;
  customer_name: string;
  customer_surname?: string;
  customer_email: string;
  customer_dni_cif?: string;
  /** "dni" (persona) o "cif" (empresa), segun la opcion del formulario. */
  customer_dni_cif_type?: string;
  customer_phone?: string;
  /** Prefijo internacional del teléfono (solo dígitos, "34"); null en facturas antiguas. invoice_phone_country_code_v1 */
  customer_phone_country_code?: string | null;
  customer_address_street?: string;
  customer_address_number?: string;
  customer_address_postal_code?: string;
  customer_address_city?: string;
  customer_address_province?: string;
  customer_address_country?: string;
  amount: number;
  currency: CurrencyCode;
  original_amount?: number;
  original_currency?: CurrencyCode;
  exchange_rate?: number;
  iva_rate?: number;
  iva_amount?: number;
  total?: number;
  payment_method?: PaymentMethod;
  account_image_url?: string;
  attachments?: InvoiceAttachment[];
  invoice_date: string;
  due_date?: string | null;
  payment_date?: string;
  status: InvoiceStatus;
  is_reservation?: boolean;
  reservation_id?: number;
  reservation_date?: string;
  reservation_customer_name?: string;
  reservation_party_size?: number;
  internal_notes?: string;
  pdf_url?: string;
  pdf_template?: PdfTemplateType;
  // Payment tracking fields
  paid_amount?: number;
  payments?: InvoicePayment[];
  category?: InvoiceCategory;
  tags?: string[];
  // Line items for detailed invoices
  line_items?: InvoiceLineItem[];
  // Discount fields
  discount_type?: "percentage" | "fixed";
  discount_value?: number;
  discount_amount?: number;
  discount_reason?: string;
  // Reminder tracking fields
  has_reminder_sent?: boolean;
  last_reminder_sent_at?: string | null;
  reminders_count?: number;
  // Invoice split tracking fields
  is_split_parent?: boolean;
  is_split_child?: boolean;
  split_parent_id?: number | null;
  split_percentage?: number | null;
  // Credit note tracking fields
  is_credit_note?: boolean;
  original_invoice_id?: number | null;
  original_invoice_number?: string | null;
  // Recurring billing fields
  recurring_invoice_id?: number | null;
  // Deposit tracking fields
  deposit_type?: InvoiceDepositType | null;
  deposit_amount?: number | null;
  remaining_balance?: number | null;
  final_invoice_id?: number | null;
  final_invoice_number?: string | null;
  created_at: string;
  updated_at: string;
};

export type InvoiceListParams = {
  search?: string;
  search_by?: "name" | "email" | "invoice_number";
  status?: InvoiceStatus;
  category?: InvoiceCategory;
  tag?: string;
  date_type?: "invoice_date" | "reservation_date";
  date_from?: string;
  date_to?: string;
  due_date_from?: string;
  due_date_to?: string;
  is_overdue?: boolean;
  is_reservation?: boolean;
  is_credit_note?: boolean;
  sort?: "amount_asc" | "amount_desc" | "date_asc" | "date_desc";
  page?: number;
  limit?: number;
};

export type InvoiceInput = {
  invoice_number?: string;
  customer_name: string;
  customer_surname?: string;
  customer_email: string;
  customer_dni_cif?: string;
  /** "dni" (persona) o "cif" (empresa), segun la opcion del formulario. */
  customer_dni_cif_type?: string;
  customer_phone?: string;
  /** Prefijo internacional del teléfono (solo dígitos). invoice_phone_country_code_v1 */
  customer_phone_country_code?: string;
  customer_address_street?: string;
  customer_address_number?: string;
  customer_address_postal_code?: string;
  customer_address_city?: string;
  customer_address_province?: string;
  customer_address_country?: string;
  amount: number;
  currency: CurrencyCode;
  original_amount?: number;
  original_currency?: CurrencyCode;
  exchange_rate?: number;
  iva_rate?: number;
  iva_amount?: number;
  total?: number;
  payment_method?: PaymentMethod;
  account_image_url?: string;
  invoice_date: string;
  due_date?: string;
  payment_date?: string;
  status: InvoiceStatus;
  is_reservation?: boolean;
  reservation_id?: number;
  reservation_date?: string;
  reservation_customer_name?: string;
  reservation_party_size?: number;
  internal_notes?: string;
  pdf_template?: PdfTemplateType;
  category?: InvoiceCategory;
  tags?: string[];
  // Line items for detailed invoices
  line_items?: InvoiceLineItemInput[];
  // Discount fields
  discount_type?: "percentage" | "fixed";
  discount_value?: number;
  discount_amount?: number;
  discount_reason?: string;
  // Credit note fields
  is_credit_note?: boolean;
  original_invoice_id?: number;
  // Recurring billing fields
  recurring_invoice_id?: number;
  // Deposit tracking fields
  deposit_type?: InvoiceDepositType | null;
  deposit_amount?: number | null;
  remaining_balance?: number | null;
  final_invoice_id?: number | null;
};

export type ReservationSearchResult = {
  id: number;
  customer_name: string;
  contact_email: string;
  contact_phone: string;
  contact_phone_country_code?: string;
  reservation_date: string;
  reservation_time: string;
  party_size: number;
};

export type InvoiceListResponse = {
  success: boolean;
  invoices: Invoice[];
  total: number;
  page: number;
  limit: number;
};

export type InvoiceResponse = {
  success: boolean;
  invoice?: Invoice;
  message?: string;
  id?: number;
  pdf_url?: string;
};

// Invoice Merge Types
export type InvoiceMergeInput = {
  invoice_ids: number[];
  delete_originals: boolean;
};

export type InvoiceMergeResponse = {
  success: boolean;
  invoice?: Invoice;
  message?: string;
  id?: number;
  deleted_count?: number;
};

// Invoice Split Types
export type InvoiceSplitMethod = "percentage" | "equal";

export type InvoiceSplitItem = {
  // For percentage method: percentage of original amount (0-100)
  // For equal method: not used, amount is calculated automatically
  percentage?: number;
  // Customer info for the split invoice
  customer_name: string;
  customer_email: string;
  customer_dni_cif?: string;
  customer_surname?: string;
  customer_phone?: string;
  customer_address_street?: string;
  customer_address_number?: string;
  customer_address_postal_code?: string;
  customer_address_city?: string;
  customer_address_province?: string;
  customer_address_country?: string;
};

export type InvoiceSplitInput = {
  // The original invoice to split
  source_invoice_id: number;
  // Method of splitting
  method: InvoiceSplitMethod;
  // Number of splits (for equal method) or list of items (for percentage method)
  split_count?: number; // For equal method: number of equal parts
  items?: InvoiceSplitItem[]; // For percentage method: custom split with customer details
};

export type InvoiceSplitResponse = {
  success: boolean;
  message?: string;
  // The original invoice (will be marked as split parent)
  source_invoice?: Invoice;
  // The newly created split invoices
  split_invoices?: Invoice[];
  // IDs of created invoices
  created_ids?: number[];
};

// Invoice Split Relationship (for tracking)
export type InvoiceSplitInfo = {
  id: number;
  source_invoice_id: number;
  split_invoice_id: number;
  split_percentage: number;
  created_at: string;
};

export type InvoiceSplitInfoResponse = {
  success: boolean;
  split_info?: InvoiceSplitInfo;
  child_invoices?: Invoice[];
  parent_invoice?: Invoice;
};

export type InvoiceNumberFormat = {
  prefix: string;
  suffix: string;
  startingNumber: number;
  format: string; // e.g., "F-{YYYY}-{0001}"
  paddingZeros: number;
};

// PDF Template types
export type PdfTemplateType = "basic" | "modern" | "classic";

export const PDF_TEMPLATE_OPTIONS: { value: PdfTemplateType; label: string; description: string }[] = [
  { value: "basic", label: "Basico", description: "Diseno simple y funcional" },
  { value: "modern", label: "Moderno", description: "Diseno limpio con colores" },
  { value: "classic", label: "Clasico", description: "Diseno tradicional profesional" },
];

export type RestaurantInvoiceSettings = {
  format: InvoiceNumberFormat;
  nextNumber: number;
  defaultPdfTemplate?: PdfTemplateType;
  default_payment_terms?: number;
};

/**
 * Coordination id: menu_type_codes_v1 - website theme overrides are keyed by
 * the numeric menu_type code, exactly like the menus themselves.
 */
export type MenuTemplateType = MenuTypeCode;

export type WebsiteThemeOption = {
  id: string;
  name: string;
  thumbnail_url?: string;
  active?: boolean;
};

export type RestaurantWebsiteMenuTemplatesConfig = {
  default_theme_id: string;
  overrides: Partial<Record<MenuTemplateType, string>>;
  themes: WebsiteThemeOption[];
  assigned?: boolean;
};

export type InvoiceTemplate = {
  id: number;
  restaurant_id: number;
  name: string;
  customer_name: string;
  customer_surname?: string;
  customer_email: string;
  customer_dni_cif?: string;
  customer_phone?: string;
  customer_address_street?: string;
  customer_address_number?: string;
  customer_address_postal_code?: string;
  customer_address_city?: string;
  customer_address_province?: string;
  customer_address_country?: string;
  default_amount: number;
  default_iva_rate: number;
  default_payment_method?: PaymentMethod;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type InvoiceTemplateInput = {
  name: string;
  customer_name: string;
  customer_surname?: string;
  customer_email: string;
  customer_dni_cif?: string;
  customer_phone?: string;
  customer_address_street?: string;
  customer_address_number?: string;
  customer_address_postal_code?: string;
  customer_address_city?: string;
  customer_address_province?: string;
  customer_address_country?: string;
  default_amount: number;
  default_iva_rate: number;
  default_payment_method?: PaymentMethod;
  notes?: string;
  is_active?: boolean;
};

export type InvoiceTemplateListResponse = {
  success: boolean;
  templates: InvoiceTemplate[];
  total: number;
};

export type InvoiceTemplateResponse = {
  success: boolean;
  template?: InvoiceTemplate;
  message?: string;
  id?: number;
};

// Invoice History / Audit Log Types
export type InvoiceHistoryAction =
  | "created"
  | "updated"
  | "status_changed"
  | "deleted"
  | "sent"
  | "duplicated"
  | "renumbered";

export type InvoiceHistory = {
  id: number;
  invoice_id: number;
  action: InvoiceHistoryAction;
  field_name?: string;
  old_value?: string;
  new_value?: string;
  user_id?: number;
  user_name?: string;
  user_email?: string;
  created_at: string;
};

export type InvoiceHistoryListResponse = {
  success: boolean;
  history: InvoiceHistory[];
  total: number;
};

// Invoice Renumbering Types
// Reminder Types
export type ReminderStatus = "pending" | "sent" | "failed";

export type InvoiceReminder = {
  id: number;
  invoice_id: number;
  template_id: number | null;
  template_name?: string;
  status: ReminderStatus;
  sent_at: string | null;
  sent_via: "email" | "whatsapp" | null;
  error_message?: string;
  created_at: string;
};

export type ReminderTemplate = {
  id: number;
  restaurant_id: number;
  name: string;
  subject?: string;
  body: string;
  send_via: "email" | "whatsapp";
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type ReminderTemplateInput = {
  name: string;
  subject?: string;
  body: string;
  send_via: "email" | "whatsapp";
  is_default?: boolean;
};

export type ReminderTemplateListResponse = {
  success: boolean;
  templates: ReminderTemplate[];
  total: number;
};

export type ReminderTemplateResponse = {
  success: boolean;
  template?: ReminderTemplate;
  message?: string;
  id?: number;
};

export type SendReminderInput = {
  template_id?: number;
  custom_message?: string;
  send_via?: "email" | "whatsapp";
};

export type SendReminderResponse = {
  success: boolean;
  reminder?: InvoiceReminder;
  message?: string;
};

export type InvoiceReminderListResponse = {
  success: boolean;
  reminders: InvoiceReminder[];
  total: number;
};

// Invoice Reminder Settings
export type ReminderSettings = {
  auto_reminder_enabled: boolean;
  auto_reminder_days_after_due: number;
  auto_reminder_template_id: number | null;
  auto_reminder_send_via: "email" | "whatsapp";
};

export type ReminderSettingsResponse = {
  success: boolean;
  settings?: ReminderSettings;
  message?: string;
};

// Scheduled Reminder Types
export type ScheduledReminderFrequency = "once" | "daily" | "weekly" | "monthly";

export type ScheduledReminderStatus = "pending" | "sent" | "cancelled" | "failed";

export type ScheduledReminder = {
  id: number;
  invoice_id: number;
  invoice_number?: string;
  customer_name: string;
  template_id: number | null;
  template_name?: string;
  scheduled_date: string;
  scheduled_time: string;
  frequency: ScheduledReminderFrequency;
  status: ScheduledReminderStatus;
  send_via: "email" | "whatsapp";
  custom_message?: string;
  sent_at: string | null;
  error_message?: string;
  created_at: string;
  created_by: number;
  created_by_name: string;
  // For recurring reminders
  next_scheduled_date?: string | null;
  recurrence_count?: number;
  max_recurrences?: number | null;
};

export type ScheduledReminderInput = {
  invoice_id: number;
  template_id?: number | null;
  scheduled_date: string;
  scheduled_time: string;
  frequency: ScheduledReminderFrequency;
  send_via: "email" | "whatsapp";
  custom_message?: string;
  max_recurrences?: number | null;
};

export type ScheduledReminderUpdateInput = {
  scheduled_date?: string;
  scheduled_time?: string;
  frequency?: ScheduledReminderFrequency;
  template_id?: number | null;
  send_via?: "email" | "whatsapp";
  custom_message?: string;
  status?: ScheduledReminderStatus;
  max_recurrences?: number | null;
};

export type ScheduledReminderListParams = {
  status?: ScheduledReminderStatus;
  frequency?: ScheduledReminderFrequency;
  date_from?: string;
  date_to?: string;
  invoice_id?: number;
  page?: number;
  limit?: number;
};

export type ScheduledReminderResponse = {
  success: boolean;
  reminder?: ScheduledReminder;
  message?: string;
  id?: number;
};

export type ScheduledReminderListResponse = {
  success: boolean;
  reminders: ScheduledReminder[];
  total: number;
  page: number;
  limit: number;
};

// Auto-Reminder Rules Types
export type AutoReminderRule = {
  id: number;
  name: string;
  description?: string;
  is_active: boolean;
  // Trigger conditions
  trigger_type: "due_date" | "overdue" | "days_after_invoice" | "custom_date";
  trigger_days?: number | null;
  trigger_date?: string | null;
  // Reminder settings
  template_id: number | null;
  template_name?: string;
  send_via: "email" | "whatsapp";
  send_time: string; // HH:MM format
  // Frequency
  frequency: ScheduledReminderFrequency;
  max_recurrences?: number | null;
  // Filters
  invoice_status_filter?: string[] | null;
  invoice_category_filter?: string[] | null;
  exclude_invoice_ids?: number[] | null;
  created_at: string;
  updated_at: string;
};

export type AutoReminderRuleInput = {
  name: string;
  description?: string;
  is_active?: boolean;
  trigger_type: "due_date" | "overdue" | "days_after_invoice" | "custom_date";
  trigger_days?: number | null;
  trigger_date?: string | null;
  template_id?: number | null;
  send_via: "email" | "whatsapp";
  send_time: string;
  frequency: ScheduledReminderFrequency;
  max_recurrences?: number | null;
  invoice_status_filter?: string[] | null;
  invoice_category_filter?: string[] | null;
  exclude_invoice_ids?: number[] | null;
};

export type AutoReminderRuleUpdateInput = Partial<AutoReminderRuleInput>;

export type AutoReminderRuleResponse = {
  success: boolean;
  rule?: AutoReminderRule;
  message?: string;
  id?: number;
};

export type AutoReminderRuleListResponse = {
  success: boolean;
  rules: AutoReminderRule[];
  total: number;
};

// Invoice email sending types
export type InvoiceEmailParams = {
  subject?: string;
  message?: string;
};

export type InvoiceEmailResponse = {
  success: boolean;
  message?: string;
  sent_at?: string;
};

// Invoice Analytics Types

export type InvoiceAnalyticsMonthRevenue = {
  month: string; // YYYY-MM format
  monthLabel: string; // Human readable e.g. "Enero 2024"
  revenue: number;
  invoiceCount: number;
};

export type InvoiceAnalyticsStatusCount = {
  status: InvoiceStatus;
  count: number;
  amount: number;
  label: string;
};

export type InvoiceAnalyticsTopCustomer = {
  customerName: string;
  customerEmail: string;
  totalRevenue: number;
  invoiceCount: number;
};

export type InvoiceAnalyticsPaymentMethod = {
  method: PaymentMethod;
  count: number;
  amount: number;
  label: string;
};

export type InvoiceAnalyticsAverageValue = {
  month: string;
  monthLabel: string;
  averageValue: number;
  invoiceCount: number;
};

export type InvoiceAnalyticsSummary = {
  totalRevenue: number;
  totalInvoices: number;
  averageInvoiceValue: number;
  paidInvoices: number;
  pendingInvoices: number;
};

export type InvoiceAnalytics = {
  summary: InvoiceAnalyticsSummary;
  monthlyRevenue: InvoiceAnalyticsMonthRevenue[];
  statusDistribution: InvoiceAnalyticsStatusCount[];
  topCustomers: InvoiceAnalyticsTopCustomer[];
  averageValueTrend: InvoiceAnalyticsAverageValue[];
  paymentMethodDistribution: InvoiceAnalyticsPaymentMethod[];
};

// Public Invoice View Types (for customer-facing invoice lookup)
export type PublicInvoiceResponse = {
  success: boolean;
  invoice?: Invoice;
  message?: string;
};

export type PublicInvoicePDFResponse = {
  success: boolean;
  pdf_url?: string;
  message?: string;
};

// Public Booking Types (for customer-facing booking pages)

export type PublicBooking = {
  id: number;
  reservationDate: string;
  reservationTime: string;
  partySize: number;
  customerName: string;
  contactPhone?: string;
  contactEmail?: string;
  arrozType?: string;
  arrozServings?: string;
  arrozDisplay?: string;
  status?: string;
  isSameDay: boolean;
  isConfirmed: boolean;
};

export type PublicBookingResponse = {
  success: boolean;
  booking?: PublicBooking;
  riceOptions?: string[];
  message?: string;
  isSameDay?: boolean;
  alreadyConfirmed?: boolean;
};

export type PublicBookingPoliciesResponse = {
  success: boolean;
  brandName: string;
  policies: string;
  updatedDate: string;
};

// Tax Report Types (IVA Summary)

export type TaxReportType = "iva" | "irpf" | "summary";

export type TaxReportParams = {
  date_from: string;
  date_to: string;
  include_credit_notes?: boolean;
  tax_type?: TaxReportType;
  quarter?: string; // YYYY-Q format for quarterly reports
};

export type TaxReportIVABreakdown = {
  iva_rate: number; // e.g., 21, 10, 4
  base_amount: number; // Total base (without IVA)
  iva_amount: number; // Total IVA for this rate
  invoice_count: number;
  credit_note_count: number;
  credit_note_base: number;
  credit_note_iva: number;
};

export type TaxReportSummary = {
  total_base: number;
  total_iva: number;
  total: number;
  invoice_count: number;
  credit_note_count: number;
  credit_note_base: number;
  credit_note_iva: number;
  // Net amounts after credit notes
  net_base: number;
  net_iva: number;
  net_total: number;
};

export type TaxReportQuarterlyBreakdown = {
  quarter: string; // YYYY-Q format, e.g., "2024-Q1"
  quarterLabel: string; // e.g., "Q1 2024"
  start_date: string;
  end_date: string;
  base_amount: number;
  iva_amount: number;
  total: number;
  invoice_count: number;
  credit_note_count: number;
  credit_note_base: number;
  credit_note_iva: number;
};

export type TaxReportInvoiceItem = {
  id: number;
  invoice_number: string | null;
  customer_name: string;
  invoice_date: string;
  base_amount: number;
  iva_rate: number;
  iva_amount: number;
  total: number;
  status: InvoiceStatus;
  is_credit_note: boolean;
  original_invoice_id?: number;
};

export type TaxReport = {
  report_type: TaxReportType;
  date_from: string;
  date_to: string;
  generated_at: string;
  summary: TaxReportSummary;
  breakdown_by_rate: TaxReportIVABreakdown[];
  quarterly_breakdown: TaxReportQuarterlyBreakdown[];
  invoices: TaxReportInvoiceItem[];
};

export type TaxReportResponse = {
  success: boolean;
  report?: TaxReport;
  message?: string;
};

export type TaxReportExportFormat = "pdf" | "excel" | "csv";

export type TaxReportExportParams = {
  date_from: string;
  date_to: string;
  include_credit_notes?: boolean;
  format: TaxReportExportFormat;
  report_type?: TaxReportType;
  quarter?: string;
};

export type TaxReportExportResponse = {
  success: boolean;
  download_url?: string;
  filename?: string;
  message?: string;
};

// Customer Statement Types

export type CustomerStatementParams = {
  customer_name: string;
  date_from: string;
  date_to: string;
};

export type CustomerStatementInvoice = {
  id: number;
  invoice_number: string | null;
  invoice_date: string;
  description: string;
  due_date?: string;
  amount: number;
  iva_amount: number;
  total: number;
  status: InvoiceStatus;
  is_credit_note: boolean;
  original_invoice_id?: number;
};

export type CustomerStatementPayment = {
  id: number;
  invoice_id: number;
  invoice_number: string | null;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  notes?: string;
};

export type CustomerStatementSummary = {
  total_invoiced: number;
  total_paid: number;
  total_pending: number;
  total_overdue: number;
  invoice_count: number;
  payment_count: number;
  credit_note_count: number;
  credit_note_amount: number;
};

export type CustomerStatement = {
  customer_name: string;
  customer_email?: string;
  customer_dni_cif?: string;
  customer_address?: string;
  date_from: string;
  date_to: string;
  generated_at: string;
  summary: CustomerStatementSummary;
  invoices: CustomerStatementInvoice[];
  payments: CustomerStatementPayment[];
  opening_balance: number;
  closing_balance: number;
};

export type CustomerStatementResponse = {
  success: boolean;
  statement?: CustomerStatement;
  message?: string;
};

// Credit Note Types

export type CreditNote = {
  id: number;
  restaurant_id: number;
  invoice_id: number;
  credit_note_number: string;
  customer_name: string;
  customer_email: string;
  customer_dni_cif?: string;
  original_invoice_number: string;
  amount: number;
  iva_rate: number;
  iva_amount: number;
  total: number;
  reason?: string;
  status: "borrador" | "validada" | "aplicada";
  credit_note_date: string;
  created_at: string;
  updated_at: string;
};

export type CreditNoteInput = {
  invoice_id: number;
  customer_name: string;
  customer_email: string;
  customer_dni_cif?: string;
  amount: number;
  iva_rate: number;
  reason?: string;
  credit_note_date: string;
};

export type CreditNoteResponse = {
  success: boolean;
  credit_note?: CreditNote;
  message?: string;
  id?: number;
};

export type CreditNoteListResponse = {
  success: boolean;
  credit_notes: CreditNote[];
  total: number;
  page: number;
  limit: number;
};

export type CreditNoteListParams = {
  search?: string;
  date_from?: string;
  date_to?: string;
  status?: string;
  invoice_id?: number;
  page?: number;
  limit?: number;
};

// Invoice Line Item Types
export type InvoiceLineItem = {
  id?: number;
  description: string;
  quantity: number;
  unit_price: number;
  iva_rate: number;
  iva_amount: number;
  total: number;
};

export type InvoiceLineItemInput = {
  description: string;
  quantity: number;
  unit_price: number;
  iva_rate: number;
};

// Invoice Comment Types
export type InvoiceComment = {
  id: number;
  invoice_id: number;
  content: string;
  user_id: number;
  user_name: string;
  created_at: string;
  updated_at: string | null;
};

export type InvoiceCommentInput = {
  content: string;
};

export type InvoiceCommentUpdateInput = {
  content: string;
};

export type InvoiceCommentResponse = {
  success: boolean;
  comment?: InvoiceComment;
  message?: string;
};

export type InvoiceCommentListResponse = {
  success: boolean;
  comments: InvoiceComment[];
  total: number;
};

// Deposit Types
export type InvoiceDepositType = "advance" | "deposit";

export const INVOICE_DEPOSIT_TYPE_OPTIONS: { value: InvoiceDepositType; label: string }[] = [
  { value: "advance", label: "Anticipo" },
  { value: "deposit", label: "Seña" },
];

// Mandatory Menus Types

export type MandatoryMenuConfig = {
  date: string;
  status: boolean;
  mandatory: boolean;
  menuIds: number[];
  menuChooseMain: number[];
};

// Special Dates (reservas especiales)
// Coordination id: special_dates_v1 (crosses FE/BE).
export type SpecialDatePaymentMethod = "card" | "bizum" | "transferencia" | "efectivo" | "stripe";

export const SPECIAL_DATE_PAYMENT_METHODS: ReadonlyArray<{ value: SpecialDatePaymentMethod; label: string }> = [
  { value: "card", label: "Tarjeta" },
  { value: "bizum", label: "Bizum" },
  { value: "transferencia", label: "Transferencia" },
  { value: "efectivo", label: "Efectivo" },
  // Coordination id: stripe_prereserva_adelanto_v1 - online, exclusive.
  { value: "stripe", label: "Stripe (pago online)" },
];

export const SPECIAL_DATE_PAYMENT_METHOD_LABELS: Record<SpecialDatePaymentMethod, string> = SPECIAL_DATE_PAYMENT_METHODS.reduce(
  (acc, m) => ({ ...acc, [m.value]: m.label }),
  {} as Record<SpecialDatePaymentMethod, string>,
);

export type SpecialDateMenu = {
  id?: number | null;
  menu_id?: number | null;
  custom_title?: string | null;
  custom_image_url?: string | null;
  adelanto_amount?: number | null;
  price?: number | null;
  position?: number;
  // Coordination id: special_menu_completo_v1 - red "COMPLETO" ribbon on the
  // public site; persisted on the catalogue menu (menus.completo).
  completo?: boolean;
  // Coordination id: special_date_section_menus_v1 - set when menu_id is a
  // special-type menu: it is priced and charged per image section.
  is_special_menu?: boolean;
  sections?: SpecialDateMenuSection[];
};

// Coordination id: special_date_section_menus_v1 - one section of a special
// menu on a special date (price comes from the menu, adelanto from the date).
export type SpecialDateMenuSection = {
  id: number;
  title: string;
  price: number | null;
  adelanto_amount: number | null;
  position: number;
  // Coordination id: special_date_section_online_v1 - false hides the section
  // from the public booking wizard (count, principales and adelanto steps).
  online_enabled?: boolean;
  principales?: SpecialMenuPrincipal[];
};

export type SpecialDateSettings = {
  date: string;
  is_active: boolean;
  title: string;
  description: string;
  /**
   * Personalised warn notice shown on step 2 of the public special-date
   * booking wizard. Coordination id: special_date_custom_notice_v1
   */
  custom_notice: string;
  prereserva_enabled: boolean;
  /**
   * Bookings for this date only through the restaurant's WhatsApp: the public
   * wizard shows a WhatsApp notice instead of the time / party selectors.
   * Coordination id: special_date_whatsapp_only_v1
   */
  whatsapp_only?: boolean;
  max_per_table_enabled: boolean;
  max_per_table: number | null;
  /**
   * Ask "problemas de movilidad" on this date, so the floor can avoid
   * seating affected guests on a first floor with no lift.
   * Coordination id: mobility_issues_v1
   */
  mobility_enabled: boolean;
  /**
   * Guest-count questions on this date's public wizard: ask for the number
   * of adults / high chairs (tronas) / baby strollers (carros de bebé).
   * Default true so existing dates keep asking.
   * Coordination id: guest_count_flags_v1
   */
  ask_adults: boolean;
  ask_high_chairs: boolean;
  ask_baby_strollers: boolean;
  /**
   * Allow the guest to self-modify a booking that already exists on this
   * special date (the public duplicate guard offers "modify instead of
   * rebook"). Off by default: pre-reserva menus make edits risky.
   * Coordination id: reservation_self_modification_v1
   */
  allow_customer_modification: boolean;
  requires_adelanto: boolean;
  adelanto_payment_methods: SpecialDatePaymentMethod[];
  adelanto_unified: boolean;
  adelanto_unified_amount: number | null;
  prereserva_starts_on: string | null;
  prereserva_ends_on: string | null;
  menus: SpecialDateMenu[];
};

// Coordination id: special_date_section_menus_v1 - on save a special-type
// menu sends only its per-section adelantos (the endpoint rejects unknown
// fields), so the save payload's menus differ from the read shape.
export type SpecialDateMenuSave = Omit<SpecialDateMenu, "sections" | "is_special_menu"> & {
  sections?: Array<{ section_id: number; adelanto_amount: number | null; online_enabled: boolean }>;
};

export type SpecialDateSavePayload = Partial<Omit<SpecialDateSettings, "date" | "menus">> & {
  date: string;
  menus?: SpecialDateMenuSave[];
};

export type SpecialDateListEntry = {
  id: number;
  date: string;
  title: string;
  is_active: boolean;
  prereserva_enabled: boolean;
  menus: string[];
  people: number;
  limit: number;
};

export type SpecialDateListResponse = { success: true; special_dates: SpecialDateListEntry[] };

export type MandatoryMenuSavePayload = {
  date: string;
  status: boolean;
  mandatory: boolean;
  menuIds: number[];
  menuChooseMain: number[];
};

export type MenuSelectorItem = {
  id: number;
  menu_title: string;
  /** Coordination id: menu_type_codes_v1 - numeric menu_type code. */
  menu_type: MenuTypeCode;
};

export type AIImageProvider = {
  slug: string;
  label: string;
  baseUrl: string;
  docsUrl?: string;
};

export type AIImageModel = {
  providerSlug: string;
  slug: string;
  label: string;
  mode: "t2i" | "i2i";
};

export type AIImageConfig = {
  providerSlug: string;
  hasApiKey: boolean;
  apiKeyMask?: string;
  t2iModelSlug?: string;
  i2iModelSlug?: string;
  isActive: boolean;
};

export type BunnyStorageConfig = {
  storageZone?: string;
  hasStorageKey: boolean;
  storageKeyMask?: string;
  pullBaseUrl?: string;
  isActive: boolean;
  usingEnvFallback: boolean;
};

export type BotTenantConfig = {
  model: string;
  language_default: string;
  tone: string;
  greeting_style: string;
  disable_attachments: boolean;
  custom_instructions: string;
  contact_phone: string;
  rules: string;
};

export type BotRestaurantData = {
  brandName: string;
  phone: string;
  address: string;
  email: string;
  website: string;
  menuUrl: string;
  riceTypes: string[] | null;
  hours: string;
  dailyLimit: number;
};

export type BotSettingsResponse = {
  config: BotTenantConfig;
  promptPreview: string;
  defaultModel: string;
  defaultRules: string;
  restaurant: BotRestaurantData;
};

export type WhatsAppConnection = {
  status: string;
  connected: boolean;
  phone?: string | null;
  qr?: string | null;
  pair_code?: string | null;
  updated_at?: string | null;
  warning?: string;
};

export type WhatsAppConnectionResponse = {
  success: boolean;
  entitled: boolean;
  connected: boolean;
  message?: string;
  code?: string;
  connection?: WhatsAppConnection | null;
};

export type AIImageConfigInput = {
  providerSlug?: string;
  apiKey?: string;
  t2iModelSlug?: string;
  i2iModelSlug?: string;
  isActive?: boolean;
};

export type BunnyStorageConfigInput = {
  storageZone?: string;
  storageKey?: string;
  pullBaseUrl?: string;
  isActive?: boolean;
};

export type MiniMaxConfig = {
  hasApiKey: boolean;
  model: string;
};

export type MiniMaxConfigInput = {
  apiKey?: string;
  model: string;
};

// Coordination id: google_reviews_ai_v1 - Google review assistant.
export type GoogleReviewsStatus = {
  configured: boolean;
  connected: boolean;
  email: string;
  location: string;
  locationTitle: string;
  autoPublishMinStars: number;
  formality: "tu" | "usted";
  signature: string;
  complaintContact: string;
  syncEnabled: boolean;
  syncing: boolean;
  syncHour: number;
  lastSyncAt: string | null;
  lastSyncError: string;
  redirectUri: string;
};

export type GoogleReviewsSettingsInput = Pick<GoogleReviewsStatus, "autoPublishMinStars" | "formality" | "signature" | "complaintContact" | "syncEnabled">;

export type GoogleBusinessLocation = { account: string; name: string; title: string; address: string };

export type GoogleReviewStatus = "pending" | "draft" | "published" | "skipped";

export type GoogleReview = {
  id: number;
  reviewer: string;
  stars: number;
  comment: string;
  createdAt: string | null;
  reply: string;
  status: GoogleReviewStatus;
  error: string;
  publishedAt: string | null;
};

export type GoogleReviewsSyncStart = { started: boolean };

export type EmailProviderConfig = {
  id: number;
  provider: "smtp" | "gmail";
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpFromEmail: string;
  smtpEncryption: "none" | "tls" | "ssl";
  imapHost: string;
  imapPort: number;
  imapUseSmtp: boolean;
  imapUsername: string;
  gmailFromEmail: string;
  isActive: boolean;
  hasSmtpPassword: boolean;
  hasImapPassword: boolean;
  hasGmailAppPassword: boolean;
};

// webmail_provider_v1: only send the active provider's input, never the
// server's has* flags. Empty passwords mean retain the same credential.
export type EmailProviderInput = { restaurantId: number; id: number; isActive: boolean } & (
  | { provider: "gmail"; gmailFromEmail: string; gmailAppPassword: string }
  | (Pick<EmailProviderConfig, "smtpHost" | "smtpPort" | "smtpUsername" | "smtpFromEmail" | "imapHost" | "imapPort" | "imapUseSmtp"> & {
      provider: "smtp";
      smtpEncryption: "tls" | "ssl";
      smtpPassword: string;
      imapUsername?: string;
      imapPassword?: string;
    })
);

export type WidgetSettings = {
  primary_color: string;
  success_color: string;
  border_color: string;
  surface_color: string;
  text_color: string;
  muted_color: string;
  font_stack: string;
};

export type POSSettings = { isEnabled: boolean; stockMode: "OFF" | "SHADOW" | "LIVE"; coversMode: "MANUAL" | "SHADOW" | "LIVE"; timezone: string; businessDayCutoff: string; autoCloseVisit: boolean; requireOpenShift: boolean; receiptPrefix: string };
export type POSProduct = { id: number; name: string; sku?: string; categoryName?: string; priceGrossCents: number; vatRate: number; isActive: boolean };
/** One picked modifier (size, extra, preparation). Snapshotted on the ticket. */
export type POSTicketLineModifier = { modifierOptionId?: number | null; name: string; priceDeltaCents: number; quantity: number };
export type POSTicketLine = { id: number; productId?: number | null; productName: string; quantity: number; unitPriceGrossCents: number; vatRate: number; discountCents: number; lineTotalGrossCents: number; notes?: string; status: "ACTIVE" | "VOIDED"; modifiers?: POSTicketLineModifier[] };
export type POSTicket = { id: number; ticketNumber: string; status: "OPEN" | "PAID" | "VOIDED" | "PARTIALLY_REFUNDED" | "REFUNDED"; subtotalGrossCents: number; discountCents: number; taxCents: number; totalGrossCents: number; paidCents: number; refundedCents: number; version: number; lines: POSTicketLine[] };
export type POSVisit = { id: number; channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY"; tableId?: number | null; tableName?: string; covers: number; serviceDate: string; serviceType: "LUNCH" | "DINNER" | "OTHER"; status: "OPEN" | "CLOSED" | "CANCELLED"; version: number; tickets?: POSTicket[] };
/** A modifier option: the priced choice inside a group. */
export type POSModifierOption = { id: number; name: string; priceDeltaCents: number; sortOrder: number; isActive: boolean };
/**
 * A modifier group ("Talla", "Extras"). `minSelect`/`maxSelect` bound the
 * picks; `maxSelect: 0` means unlimited (a COMBO-style group).
 * `kind`: OPTION (pick N of these), SUPPLEMENT (extras that add on),
 * COMBO (unlimited picks).
 */
export type POSModifierGroup = { id: number; name: string; kind: "OPTION" | "SUPPLEMENT" | "COMBO"; minSelect: number; maxSelect: number; sortOrder: number; isActive: boolean; options: POSModifierOption[] };
/** Modifier groups keyed by product id (the API sends JSON object string keys). */
export type POSProductModifiers = Record<string, POSModifierGroup[]>;
export type POSBootstrap = { success: true; settings: POSSettings; products: POSProduct[]; productModifiers?: POSProductModifiers; tables: Array<{ id: number; name: string; capacity: number; occupied: boolean }>; visits: POSVisit[] };

export type LegalPageSlug = "aviso-legal" | "booking-policies" | "proteccion-datos" | "special-booking-politics";

export type LegalPageSummary = {
  slug: LegalPageSlug;
  title: string;
  updatedAt: string;
  updatedByName?: string;
};

export type LegalPage = {
  slug: LegalPageSlug;
  title: string;
  contentJson: string;
  contentHtml: string;
  updatedAt: string;
};

export type LegalPageListResponse = {
  success: true;
  pages: LegalPageSummary[];
};

export type LegalPageUpsertRequest = {
  title: string;
  contentJson: string;
  contentHtml: string;
};

/**
 * A POS cash day: the accounting unit the till opens in the morning and seals
 * with a Z closure at night. `date` is the business date, which after the
 * cutoff is not the same as the calendar day.
 */
export type POSCashDay = {
  id: number;
  date: string;
  status: "OPEN" | "CLOSED";
  openedBy: number;
  openedByName: string;
  closedBy: number | null;
  closedByName: string;
  openingCashCents: number;
  openedAt: string;
  closedAt: string | null;
  forcedOpen: boolean;
  notes: string | null;
  /**
   * Headline figures. Only `GET /pos/cash-days/current` and the range report
   * enrich the day with them; the open/close responses and their socket frames
   * carry the bare day, so a consumer must be ready for them to be absent.
   */
  totalGrossCents?: number;
  ticketCount?: number;
  covers?: number;
};

/** Headline figures of a day, as pushed by `pos_cash_day_totals`. */
export type POSCashDayTotals = {
  date: string;
  totalGrossCents: number;
  ticketCount: number;
  covers: number;
};

/** Result of paying every open ticket for a date in one sweep (bulk checkout). */
export type POSBulkCheckout = {
  date: string;
  paymentMethod: "CASH" | "CARD" | "BANK" | "OTHER";
  closedTickets: number;
  skippedTickets: number;
  closedVisits: number;
  totalGrossCents: number;
  byMethod: { CASH: number; CARD: number; BIZUM: number; BANK: number; OTHER: number };
};

export type POSCashDayTicket = {
  id: number;
  ticketNumber: string;
  status: string;
  totalGrossCents: number;
  refundedCents: number;
};

export type POSCashDayVisit = {
  visitId: number;
  status: string;
  covers: number;
  channel: string;
  openedAt: string;
  closedAt: string | null;
  totalGrossCents: number;
  tickets: POSCashDayTicket[];
};

export type POSCashDayTable = {
  tableId: number | null;
  tableName: string;
  covers: number;
  totalGrossCents: number;
  visits: POSCashDayVisit[];
};

export type POSCashDayTables = {
  date: string;
  readOnly: boolean;
  tables: POSCashDayTable[];
  adjustedCovers: number;
};

/** One row of the day billing summary: a table (or tableless channel group). */
export type POSCashDayBillingTable = {
  tableId: number | null;
  tableName: string;
  channel: string;
  /** The table still has an open visit. */
  open: boolean;
  openCents: number;
  closedCents: number;
  totalCents: number;
};

/**
 * `GET /pos/cash-days/{date}/billing`: what the day has invoiced so far.
 * `totalCents` = every table, open or closed; `closedCents` is the part already
 * charged, split by tender in `byMethod` (net of refunds). Tips are apart.
 */
export type POSCashDayBilling = {
  date: string;
  totalCents: number;
  closedCents: number;
  openCents: number;
  openTickets: number;
  closedTickets: number;
  openTables: number;
  byMethod: { CASH: number; CARD: number; BIZUM: number; BANK: number; OTHER: number };
  tipsCents: number;
  tables: POSCashDayBillingTable[];
};

export type POSCashDayCurrent = {
  date: string;
  cashDay: POSCashDay | null;
  unclosedPrevious: POSCashDay[];
};

export type RestaurantAdTextAlign = "left" | "center" | "right";
export type RestaurantAdContentType = "title" | "subtitle" | "text" | "image";
// Operator-sized box of an element (coord id ads_element_size_v1): width as a
// percentage of the card content width and, for images, a height in pixels.
// Absent = the public template default, so legacy content is untouched.
export type RestaurantAdElementSize = { width?: number; height?: number };
// Customisable look of an element (coord id ads_element_style_v1): typography
// for texts, radius for images, opacity, colour and the drag offset.
export type RestaurantAdElementStyle = {
  font_size?: number;
  font_weight?: number;
  letter_spacing?: number;
  line_height?: number;
  color?: string;
  opacity?: number;
  radius?: number;
  offset_x?: number;
  offset_y?: number;
};
export type RestaurantAdContentElement = {
  id: string;
  type: RestaurantAdContentType;
  value: string;
  align?: RestaurantAdTextAlign;
  size?: RestaurantAdElementSize;
  style?: RestaurantAdElementStyle;
};
export type RestaurantAdCTA = {
  id: string;
  text: string;
  color: string;
  navigation_mode: "route" | "custom";
  route: string;
  custom_url: string;
  /** Operator-sized pill width as a percentage of the card (ads_button_width_v1). */
  width?: number;
  /** Content index the button renders before (ads_button_slot_v1); absent = actions row. */
  slot?: number;
};
export type RestaurantAdImageGenerationStatus = "idle" | "pending" | "ready" | "failed";
export type RestaurantAdScheduleRange = { id: number; name: string; starts_at: string; ends_at: string };

// Anuncio layout (coord id ads_layout_v1): "unico" is the classic single
// announcement; "multiple" renders a step wizard (cards column -> announcement).
export type RestaurantAdLayoutMode = "unico" | "multiple";
export type RestaurantAdStepBackground = "image" | "color" | "transparent";
export type RestaurantAdStep = {
  canvas?: RestaurantAdCanvas | null;
  /** Free-form canvas for the wizard CARD face, shown before "Ver más" (ads_step_card_canvas_v1). Absent = classic card. */
  card_canvas?: RestaurantAdCanvas | null;
  id: string;
  title: string;
  description: string;
  background_mode: RestaurantAdStepBackground;
  background_color?: string;
  background_image?: string;
  /** Background of the opened announcement, independent from the card (ads_step_detail_background_v1). */
  detail_background_mode?: RestaurantAdStepBackground;
  detail_background_color?: string;
  detail_background_image?: string;
  /** Renders the "Ver más" wizard-advance button (default true). */
  see_more?: boolean;
  buttons: RestaurantAdCTA[];
  /** Announcement body shown when the wizard advances to this step. */
  content: RestaurantAdContentElement[];
};
export type RestaurantAdLayout = { mode: RestaurantAdLayoutMode; steps: RestaurantAdStep[] };

export type RestaurantAdCanvasBackground = { type: "color" | "image"; value: string };

export type RestaurantAdCanvasElement = {
  id: string;
  type: "text" | "image" | "button" | "shape";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  z: number;
  props: Record<string, unknown>;
};

export type RestaurantAdCanvasVariant = {
  container?: RestaurantAdCanvasContainer | null;
  width: number;
  height: number;
  background?: RestaurantAdCanvasBackground;
  elements?: RestaurantAdCanvasElement[];
};

export type RestaurantAdCanvasContainer = {
  maxWidth?: number;
  overlay?: string;
  radius?: number;
};

export type RestaurantAdCanvas = {
  version: 1;
  width: number;
  height: number;
  background: RestaurantAdCanvasBackground;
  elements: RestaurantAdCanvasElement[];
  /** Per-breakpoint docs (ads_canvas_breakpoints_v1); a variant inherits every
   * absent field from the base document. */
  variants?: { tablet?: RestaurantAdCanvasVariant; mobile?: RestaurantAdCanvasVariant };
  /** Popover chrome (ads_canvas_container_v1): maxWidth px, overlay color, radius px. */
  container?: RestaurantAdCanvasContainer | null;
};

/** HTML design of an ad (ads_html_editor_v1): Tailwind HTML pages built with
 * the shared HTML builder. "multiple" = cards page (main) + one detail page per
 * step; a card is any element of the main page with data-ad-step="<step id>". */
export type RestaurantAdDesignPage = {
  id?: string;
  title?: string;
  html: string;
  css?: string;
  /** Dates of a step's card (YYYY-MM-DD, both or none): shown only between them; none = the ad's dates. */
  starts_at?: string | null;
  ends_at?: string | null;
};
export type RestaurantAdDesignContainer = { max_width?: number; overlay?: string; radius?: number; background?: string };
export type RestaurantAdDesignKind = "single" | "multiple";
export type RestaurantAdDesign = {
  version: 1;
  kind: RestaurantAdDesignKind;
  container: RestaurantAdDesignContainer;
  main: RestaurantAdDesignPage;
  steps?: RestaurantAdDesignPage[];
};

export type RestaurantAd = {
  id: number;
  name: string;
  active: boolean;
  content: RestaurantAdContentElement[];
  ctas: RestaurantAdCTA[];
  layout?: RestaurantAdLayout;
  /** Free-form canvas document (ads_canvas_v1); rendered 1-1 via the render endpoint. */
  canvas?: RestaurantAdCanvas | null;
  /** HTML design (ads_html_editor_v1); absent for ads still in the legacy format. */
  design?: RestaurantAdDesign | null;
  starts_at?: string | null;
  ends_at?: string | null;
  blocked_ranges?: RestaurantAdScheduleRange[];
  image_generation_status?: RestaurantAdImageGenerationStatus;
  image_generation_started_at?: string;
  created_at?: string;
  updated_at?: string;
};
export type RestaurantAdInput = Pick<RestaurantAd, "name" | "active" | "content" | "ctas" | "starts_at" | "ends_at" | "layout"> & { canvas?: RestaurantAdCanvas | null; design?: RestaurantAdDesign | null };

// Campanas: one markdown body broadcast to email + WhatsApp (coord id camp-*).
export type CampaignChannel = "email" | "whatsapp";
export type CampaignTheme = {
  background: string;
  surface: string;
  text: string;
  accent: string;
  fontFamily: string;
  maxWidth: number;
  align: "left" | "center" | "right";
};
export type CampaignStats = { total: number; sent: number; failed: number; pending: number };
export type Campaign = {
  id: number;
  coord_id: string;
  name: string;
  subject: string;
  body_markdown: string;
  /** HTML builder design: Tailwind-classed fragment (campaign_html_builder_v1). */
  body_html?: string;
  /** Compiled email sent by SMTP: Tailwind inlined + responsive media queries. */
  email_html?: string;
  theme: CampaignTheme;
  channels: CampaignChannel[];
  audience: "bookings" | "manual";
  audience_days: number;
  manual_recipients: string[];
  email_per_minute: number;
  whatsapp_per_minute: number;
  status: "draft" | "sending" | "sent";
  sent_at?: string;
  created_at?: string;
  updated_at?: string;
  stats: CampaignStats;
};
export type CampaignInput = Pick<
  Campaign,
  "name" | "subject" | "body_markdown" | "body_html" | "email_html" | "theme" | "channels" | "audience" | "audience_days" | "manual_recipients" | "email_per_minute" | "whatsapp_per_minute"
>;
/** One configured LLM the campaign builder assistant can use ("provider/model"). */
export type CampaignAIModel = { id: string; name: string; provider: string; label: string };
export type CampaignAIChatMessage = { role: "user" | "assistant"; content: string };
export type CampaignUnsubscribedKind = "baja" | "email_invalido" | "whatsapp_invalido" | "pendiente_verificar";
export type CampaignUnsubscribedCounts = Partial<Record<CampaignUnsubscribedKind, number>>;
export type CampaignUnsubscribed = {
  booking_id: number;
  customer_name: string;
  contact: string;
  channel: "email" | "whatsapp";
  reason: string;
  since: string;
  reservation_date: string;
  party_size: number;
};

export type CampaignAudiencePreview = { total: number; emails: number; whatsapp: number; sample: { channel: CampaignChannel; target: string; name: string; booking_id?: number }[] };
export type CampaignRecipient = {
  id: number;
  channel: CampaignChannel;
  target: string;
  name: string;
  booking_id: number;
  status: "pending" | "sent" | "failed";
  error: string;
  sent_at: string;
};

/**
 * Public page visibility toggles for one restaurant.
 * `postres_web_placement` decides whether the public site renders the postres
 * section inside the menus accordion or as its own navigation item.
 * Coordination id: postres_page_visibility_v1
 */
// Coordination id: foodtype_page_visibility_v1
export type PageVisibility = {
  cafe_page_active: boolean;
  bebidas_page_active: boolean;
  postres_page_active: boolean;
  vinos_page_active: boolean;
  postres_web_placement: string;
  cafes_web_placement: string;
  vinos_web_placement: string;
  bebidas_web_placement: string;
  // Coordination id: foodtype_show_prices_v1
  cafes_show_prices: boolean;
  bebidas_show_prices: boolean;
  postres_show_prices: boolean;
  vinos_show_prices: boolean;
};

// Coordination id: stripe_connect_multitenant_v1 - connected account state of
// the restaurant. No keys: the platform Stripe account does the charging.
export type StripeConnectStatus = {
  connected: boolean;
  demo: boolean;
  status: "not_connected" | "pending" | "verifying" | "restricted" | "active";
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due: string[];
  pending_verification: string[];
  disabled_reason: string;
  bank_last4: string;
  platform_ready: boolean;
  fee_percent: number;
  // stripe_connect_fees_v1: Stripe base + platform commission for this restaurant.
  fee: {
    platform_fee_percent: number;
    stripe_base_percent: number;
    stripe_base_fixed_cents: number;
    override: boolean;
    total_percent: number;
  };
};

// stripe_connect_multitenant_v1.delete: why a real payment account cannot be deleted yet.
export type StripeConnectDeleteBlocker = {
  code: "CHECKOUTS_OPEN" | "BALANCE_NOT_ZERO" | "BALANCE_UNKNOWN";
  message: string;
  open_checkouts?: number;
  available_cents?: number;
  pending_cents?: number;
};

// WhatsApp bot AI routing + provider keys + RAG knowledge (wa_bot_ai_providers_v1).
export type BotAIProvider = { id: string; label: string; models: string[] };
export type BotAIKeyStatus = { provider: string; hasApiKey: boolean; mask: string };
export type BotKnowledgeChunk = { id: string; title: string; body: string; tags: string[] };
export type BotAIConfig = {
  restaurantId: number;
  primaryModel: string;
  fallbackModel: string;
  providers: BotAIProvider[];
  keys: BotAIKeyStatus[];
  knowledge: BotKnowledgeChunk[];
};
export type BotAIConfigInput = {
  primaryModel: string;
  fallbackModel: string;
  knowledge: BotKnowledgeChunk[];
  apiKeys: Record<string, string>;
};

/**
 * A conversation of the connected WhatsApp that the operator selected as
 * privileged: the bot answers there with the full backoffice catalogue.
 * (wa_bot_privileged_contacts_v1)
 */
export type BotPrivilegedContact = {
  /** Addresses the conversation: a group id (@g.us) or a contact (@s.whatsapp.net). */
  jid: string;
  /** Group subject or contact name, for display only. */
  name: string;
  /** True for a group, false for a one-to-one chat. */
  isGroup: boolean;
};

/** A conversation of the connected WhatsApp, offered for selection. */
export type BotWhatsAppChat = {
  jid: string;
  name: string;
  kind: "group" | "contact";
  isGroup: boolean;
};

export type BotPrivilegedContactsResponse = {
  success: boolean;
  message?: string;
  chats: BotWhatsAppChat[];
  selected: BotPrivilegedContact[];
  /** wa_bot_privileged_contacts_v2: server-side search + pagination (additive). */
  total?: number;
  page?: number;
  count?: number;
  has_more?: boolean;
};

/** wa_bot_privileged_contacts_v2: POST manual phone high. */
export type BotPrivilegedContactAddResponse = {
  success: boolean;
  message?: string;
  selected: BotPrivilegedContact[];
};

// DSPy decision pipeline graph + stored decisions (wa_bot_dspy_pipeline_v1).
export type BotPipelineNode = {
  id: string;
  label: string;
  kind: "start" | "classifier" | "decision" | "handoff" | "agent" | "enrich";
  /** Human explanation of the node (wa_bot_pipeline_visual_v2). */
  help?: string;
  /** Structured detail for the inspector (wa_bot_dspy_compiled_v4). */
  detail?: BotPipelineNodeDetail;
};
export type BotPipelineNodeDetail = {
  engine?: string;
  jev?: { question: string; type: string }[];
  facts?: string[];
  dspy?: string;
  condition?: string;
  outcome?: string;
  latency?: string;
  examples?: string[];
  directive?: string;
  tools?: string[];
};
export type BotPipelineDspyRun = {
  provider: string;
  model: string;
  guess: string;
  reasoning?: string;
  jev_top3?: [string, number][];
  demos?: { message: string; intent: string }[];
};
export type BotPipelineDspyInfo = {
  version: string;
  program: string;
  modules: { name: string; type: string; what: string }[];
  signature: { name: string; instructions: string; inputs: Record<string, string>; outputs: Record<string, string>; adapter: string };
  trigger: { confidence_min: number };
  demos: { count: number; source: string; by_intent: Record<string, number>; sample: { message: string; intent: string }[] };
  lm_settings: Record<string, string | number | boolean>;
};
export type BotPipelineEdge = { from: string; to: string; label?: string };
export type BotPipelineJev = {
  intent_top3?: [string, number][];
  intent?: string;
  confidence?: number;
  anger?: number;
  can_handle?: number;
  event?: number;
  special_needs?: number;
  wants_note?: number;
  language?: string;
  special_date?: string;
  special_date_confidence?: number;
  same_topic?: number;
  same_request?: number;
  // v3 (wa_bot_dspy_pipeline_v3)
  stage?: string;
  booking_op?: string;
  has_date?: number;
  has_time?: number;
  has_people?: number;
  multi_request?: number;
  injection?: number;
  off_topic?: number;
  urgency?: number;
  formal?: number;
};
export type BotPipelineDecision = {
  intent: string;
  confidence: number;
  classifier: string;
  node: string;
  action?: string;
  routes: string[];
  path: string[];
  elapsed_ms: number;
  directive?: string;
  /** v2 meters (wa_bot_dspy_pipeline_v2): anger 0..3, can_handle 0..1. */
  anger?: number;
  can_handle?: number;
  handoff_reason?: string;
  handoff_topic?: string;
  language?: string;
  special_date?: string;
  duplicate_request?: boolean;
  stage?: string;
  booking_op?: string;
  missing_slots?: string[];
  jev?: BotPipelineJev;
  dspy?: BotPipelineDspyRun;
  turn?: { total_ms?: number; iterations?: number; tools?: string[]; burst?: number; transcribed?: boolean };
};
export type BotPipelineDecisionRecord = {
  id: number;
  userPhone: string;
  message: string;
  decision: BotPipelineDecision;
  modelUsed: string;
  createdAtMs: number;
};
export type BotPipelinePercentiles = { p50: number; p90: number; max: number };
export type BotPipelineStats = {
  total: number;
  node_visits: Record<string, number>;
  terminal: Record<string, { count: number; avg_turn_ms: number }>;
  intents: Record<string, number>;
  classifiers: Record<string, number>;
  models: Record<string, number>;
  languages: Record<string, number>;
  pipeline_ms: BotPipelinePercentiles;
  turn_ms: BotPipelinePercentiles;
  angry: number;
  cannot_handle: number;
  duplicates: number;
};
export type BotPipelineManagement = {
  total: number;
  by_reason: Record<string, number>;
  recent: Array<{ userPhone: string; reason: string; summary: string; groupSent: boolean; createdAtMs: number }>;
};
export type BotPipelineResponse = {
  online: boolean;
  graph: { nodes: BotPipelineNode[]; edges: BotPipelineEdge[]; thresholds?: Record<string, number> } | null;
  decisions: BotPipelineDecisionRecord[];
  stats?: BotPipelineStats;
  management?: BotPipelineManagement;
  dspy?: BotPipelineDspyInfo | null;
};

// ChatGPT plugin credentials, surfaced in /app/config?content=ia. The token
// secret is only ever present in the issue response; the listing is metadata
// only, because the server stores nothing but a SHA-256 digest.
export type ChatGPTPluginToken = {
  id: number;
  label: string;
  restaurant_id: number;
  created_at: string;
  last_used_at?: string;
  revoked_at?: string;
  active: boolean;
};

export type ChatGPTPluginTokensPayload = {
  tokens: ChatGPTPluginToken[];
  manifest_url: string;
  user_id: number;
  restaurant_id: number;
  user_email: string;
  role: string;
};
