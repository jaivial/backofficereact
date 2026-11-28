import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePageContext } from "vike-react/usePageContext";
import { Download, FileText, Filter, Pencil, XCircle, ExternalLink, Table as TableIcon, LayoutGrid, MoreVertical, Sparkles, ScanLine, ReceiptText } from "lucide-react";
import { createClient } from "../../../api/client";
import type { Booking, CalendarDay, ConfigDailyLimit, ConfigDayStatus, ConfigFloor, DashboardMetrics, SpecialDateSettings } from "../../../api/types";
import { StatusBadge } from "../../../ui/feedback/StatusBadge";
import { sessionAtom } from "../../../state/atoms";
import { Select } from "../../../ui/inputs/Select";
import { DropdownMenu } from "../../../ui/inputs/DropdownMenu";
import { ModalHeader } from "../../../ui/overlays/ModalHeader";
import { ConfirmDialog } from "../../../ui/overlays/ConfirmDialog";
import { InlineAlert } from "../../../ui/feedback/InlineAlert";
import { useToasts } from "../../../ui/feedback/useToasts";
import { useGlobalSocketTopic } from "../../../ui/realtime/GlobalSocketProvider";
import { useErrorToast } from "../../../ui/feedback/useErrorToast";
import { formatArrozShort, formatHHMM } from "../../../ui/lib/format";
import { downloadReservationsPDF } from "../../../ui/lib/reservationsPdf";
import { HourOverCapacityAlert } from "../../../ui/widgets/HourFullWarning/HourOverCapacityAlert";
import { monthRangeISO, useBookingsLive } from "../../../ui/hooks/useBookingsLive";
import logoUrl from "../../../ui/assets/logopdf.webp";
import { MonthCalendar } from "../../../ui/widgets/MonthCalendar";
import { DonutOccupancy } from "../../../ui/widgets/DonutOccupancy";
import { ScrollArea } from "../../../ui/layout/ScrollArea";
import { ReservationDayPanel } from "../../../ui/widgets/ReservationDayPanel";
import { Modal } from "../../../ui/overlays/Modal";
import { BookingEditor, type BookingEditorDraft } from "./functionalComponents/BookingEditor/BookingEditor";
import { arrozRowsFromBooking, extrasFromBooking, principalesRowsFromBooking } from "./functionalComponents/BookingEditor/bookingDraft";
import { BookingSearch, type BookingSearchParams } from "./functionalComponents/BookingSearch/BookingSearch";
import { BookingDetailsPanel } from "./functionalComponents/BookingDetailsPanel";
import { SearchResultsTable } from "./functionalComponents/SearchResultsTable";
import { BookingsViewTabs, type ViewTabId } from "./functionalComponents/BookingsViewTabs/BookingsViewTabs";
import { BookingCardGrid } from "./functionalComponents/BookingCardGrid/BookingCardGrid";
import { ReservasColumnsModal } from "./functionalComponents/ReservasColumns/ReservasColumnsModal";
import { SpecialBookingQrModal } from "./functionalComponents/SpecialBookingQr/SpecialBookingQrModal";
import { QrScannerModal } from "./functionalComponents/SpecialBookingQr/QrScannerModal";
import { BookingDocumentsModal } from "./functionalComponents/BookingDocuments/BookingDocumentsModal";
import { useReservasColumnsRealtime } from "./functionalComponents/ReservasColumns/useReservasColumnsRealtime";
import {
  RESERVAS_COLUMNS_PREF_KEY,
  defaultVisibleColumnsForWidth,
  normalizeVisibleColumns,
  parseVisibleColumnsPreference,
  scopeColumnIds,
  scopeColumns,
  type ReservasColumnsScope,
  type ReservasColumnCtx,
  type ReservasColumnDef,
  type ReservasColumnId,
} from "./functionalComponents/ReservasColumns/columns";

type DisplayMode = "tabla" | "grid";

type PageData = {
  date: string;
  displayMode: DisplayMode;
  visibleColumns: string;
  specialVisibleColumns: string;
  bookings: Booking[];
  floors: ConfigFloor[];
  total_count: number;
  page: number;
  count: number;
  calendarDays: CalendarDay[];
  dailyLimit: ConfigDailyLimit | null;
  metrics: DashboardMetrics | null;
  day: ConfigDayStatus | null;
  error: string | null;
};

const statusOptions = [
  { value: "", label: "Todas" },
  { value: "pending", label: "Pendiente" },
  { value: "confirmed", label: "Confirmada" },
];

const sortOptions = [
  { value: "reservation_time", label: "Hora reserva" },
  { value: "added_date", label: "Añadida" },
];

const dirOptions = [
  { value: "asc", label: "Ascendente" },
  { value: "desc", label: "Descendente" },
];

const pageSizeOptions = [
  { value: "15", label: "15" },
  { value: "20", label: "20" },
  { value: "25", label: "25" },
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function todayISO(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseYearMonth(iso: string): { year: number; month: number } {
  const parts = String(iso).split("-").map((x) => Number(x));
  const year = Number.isFinite(parts[0]) ? parts[0] : new Date().getFullYear();
  const month = Number.isFinite(parts[1]) ? parts[1] : new Date().getMonth() + 1;
  return { year, month };
}

function formatAddedDate(ts: string | null | undefined): string {
  if (!ts) return "";
  const s = String(ts).trim();
  if (!s.includes(" ")) return s;
  const [d, t] = s.split(" ");
  const [y, m, dd] = d.split("-");
  const hhmm = (t || "").slice(0, 5);
  if (dd && m) return `${dd}/${m} ${hhmm}`;
  return s;
}

function normalizeTableNumber(v: string): string {
  const raw = String(v || "").trim();
  if (!raw) return "";
  return raw.replace(/^mesa\b[\s#:\-]*/i, "").trim();
}

function normalizeBookings(v: unknown): Booking[] {
  return Array.isArray(v) ? (v as Booking[]) : [];
}

// ─── BookingRow (inline, needs access to DropdownMenu) ────────────────────────

const BookingRow = React.memo(function BookingRow({
  booking,
  columns,
  onCancel,
  onEdit,
  onOpenDetails,
  onCrearFactura,
  onSaveTable,
  onOpenQr,
  onOpenDocuments,
  busy,
}: {
  booking: Booking;
  columns: ReservasColumnDef[];
  onOpenQr: (b: Booking) => void;
  onOpenDocuments: (b: Booking) => void;
  onCancel: (b: Booking) => void;
  onEdit: (b: Booking) => void;
  onOpenDetails: (b: Booking) => void;
  onCrearFactura: (b: Booking) => void;
  onSaveTable: (b: Booking, value: string) => Promise<boolean>;
  busy: boolean;
}) {
  const arroz = useMemo(() => formatArrozShort(booking.arroz_type, booking.arroz_servings), [booking.arroz_servings, booking.arroz_type]);
  const added = useMemo(() => formatAddedDate(booking.added_date), [booking.added_date]);

  const [draftMesa, setDraftMesa] = useState<string>(() => normalizeTableNumber(booking.table_number || ""));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftMesa(normalizeTableNumber(booking.table_number || ""));
  }, [booking.table_number]);

  const save = useCallback(async () => {
    const next = normalizeTableNumber(draftMesa);
    const cur = normalizeTableNumber(booking.table_number || "");
    if (next === cur) {
      if (draftMesa !== next) setDraftMesa(next);
      return;
    }
    setSaving(true);
    try {
      const ok = await onSaveTable(booking, next);
      if (!ok) setDraftMesa(cur);
    } finally {
      setSaving(false);
    }
  }, [booking, draftMesa, onSaveTable]);

  const ctx: ReservasColumnCtx = {
    added,
    arroz,
    draftMesa,
    onDraftMesaChange: setDraftMesa,
    onMesaBlur: () => void save(),
    mesaDisabled: busy || saving,
    onOpenQr: () => onOpenQr(booking),
    // Coordination id: booking_documents_v1
    onOpenDocuments: () => onOpenDocuments(booking),
  };

  return (
    <tr
      data-slot="reservas-table-row"
      onClick={() => {
        if (typeof window === "undefined") return;
        if (!window.matchMedia("(max-width: 760px)").matches) return;
        onOpenDetails(booking);
      }}
    >
      {columns.map((col) => (
        <td
          key={col.id}
          className={col.cellClass}
          data-slot={`reservas-col-${col.id}`}
          onClick={col.stopPropagation ? (e) => e.stopPropagation() : undefined}
        >
          {col.render(booking, ctx)}
        </td>
      ))}
      <td className="end" onClick={(e) => e.stopPropagation()} data-slot="reservas-end">
        <DropdownMenu
          label="Acciones"
          items={[
            { id: "details", label: "Reserva completa", onSelect: () => onOpenDetails(booking), icon: <FileText size={16} strokeWidth={1.8} /> },
            { id: "edit", label: "Editar", onSelect: () => onEdit(booking), icon: <Pencil size={16} strokeWidth={1.8} /> },
            { id: "invoice", label: "Crear factura", onSelect: () => onCrearFactura(booking), icon: <ReceiptText size={16} strokeWidth={1.8} /> },
            { id: "cancel", label: "Cancelar", tone: "danger", onSelect: () => onCancel(booking), icon: <XCircle size={16} strokeWidth={1.8} /> },
          ]}
        />
      </td>
    </tr>
  );
});

// ─── DownloadButton (single source of truth for the "Descargar" CTA) ──────────
// Coordination id: reservas_download_and_order_v1

const DownloadButton = React.memo(function DownloadButton({
  onDownload,
  disabled,
  testId,
  className,
}: {
  onDownload: () => void;
  disabled: boolean;
  testId: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`bo-btn bo-btn--primary bo-btn--download bo-btn--iconOnMobile${className ? ` ${className}` : ""}`}
      onClick={onDownload}
      disabled={disabled}
      aria-label="Descargar"
      title="Descargar"
      data-testid={testId}
    >
      <Download className="bo-ico" aria-hidden="true" />
      <span className="bo-btnLabel--mobileHidden" data-slot="reservas-download-label">Descargar</span>
    </button>
  );
});

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Page() {
  const pageContext = usePageContext();
  const data = (pageContext.data ?? {
    date: "",
    displayMode: "tabla" as DisplayMode,
    visibleColumns: "",
    specialVisibleColumns: "",
    bookings: [],
    floors: [],
    total_count: 0,
    page: 1,
    count: 15,
    calendarDays: [],
    dailyLimit: null,
    metrics: null,
    day: null,
    error: null,
  }) as PageData;
  const session = useAtomValue(sessionAtom);
  const setSession = useSetAtom(sessionAtom);
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const { pushToast } = useToasts();
  const reduceMotion = useReducedMotion();

  const [date, setDate] = useState(data.date || todayISO());
  const [view, setView] = useState(() => parseYearMonth(data.date || todayISO()));
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>(data.calendarDays || []);

  const [dailyLimit, setDailyLimit] = useState<ConfigDailyLimit | null>(data.dailyLimit);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(data.metrics);
  const [day, setDay] = useState<ConfigDayStatus | null>(data.day);

  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<"reservation_time" | "added_date">("reservation_time");
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [q, setQ] = useState("");

  const [page, setPage] = useState(data.page || 1);
  const [count, setCount] = useState(data.count || 15);

  const [busy, setBusy] = useState(false);
  const [monthBusy, setMonthBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [error, setError] = useState<string | null>(data.error);
  useErrorToast(error);

  const [rows, setRows] = useState<Booking[]>(normalizeBookings(data.bookings));
  const [floors, setFloors] = useState<ConfigFloor[]>(data.floors || []);
  const [totalCount, setTotalCount] = useState<number>(data.total_count || 0);

  // Coordination id: special_dates_v1 - active special-date settings for the
  // currently selected date. Null when the date is not configured.
  const [specialDate, setSpecialDate] = useState<SpecialDateSettings | null>(null);

  // Coordination id: special_booking_qr_v1 - QR/PDF modal + camera scanner.
  const [qrBooking, setQrBooking] = useState<Booking | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Coordination id: booking_documents_v1 - documents modal (booking id only).
  const [documentsBookingId, setDocumentsBookingId] = useState<number | null>(null);

  const [confirm, setConfirm] = useState<{ open: boolean; booking: Booking | null }>({ open: false, booking: null });
  const [details, setDetails] = useState<{ open: boolean; booking: Booking | null }>({ open: false, booking: null });
  const [edit, setEdit] = useState<{ open: boolean; booking: Booking | null }>({ open: false, booking: null });
  const editFooterRef = useRef<HTMLDivElement | null>(null);

  const [viewTab, setViewTab] = useState<ViewTabId>("activas");
  const [displayMode, setDisplayMode] = useState<DisplayMode>(data.displayMode === "grid" ? "grid" : "tabla");

  // Visible table columns (tabla mode). Hydrated from the user's persisted
  // preference and kept in sync in real time over the reservations WS.
  // Coordination id: reservas_columns_realtime_v1
  // Coordination id: reservas_special_columns_v1 - one explicit selection per
  // scope (normal days vs special dates); null = no choice, width defaults.
  const [columnsPrefs, setColumnsPrefs] = useState<Record<ReservasColumnsScope, ReservasColumnId[] | null>>(() => ({
    normal: parseVisibleColumnsPreference(data.visibleColumns, "normal"),
    special: parseVisibleColumnsPreference(data.specialVisibleColumns, "special"),
  }));
  const [columnsModalOpen, setColumnsModalOpen] = useState(false);
  // Viewport width, set after mount so the first paint keeps the SSR/CSS
  // width default and the explicit-selection override only kicks in once the
  // client is live.
  const [viewportWidth, setViewportWidth] = useState<number | null>(null);
  const columnsReady = viewportWidth != null;
  // >920px the reservas grid is two columns (calendar | side), so a direct
  // grid-child day title breaks the auto-placement (it lands on row 2 col 1
  // and pushes the side panel down). On wide viewports the title renders as
  // the FIRST element of .bo-reservasOpenContent instead; at <=920px (single
  // column grid) it stays between the calendar and the side stack. Null until
  // the client mounts, so SSR keeps the grid placement (no hydration change).
  const isWideDayTitle = viewportWidth != null && viewportWidth > 920;

  const [searchMode, setSearchMode] = useState(false);
  const [searchResults, setSearchResults] = useState<Booking[]>([]);
  const [searchTotalCount, setSearchTotalCount] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searchCount, setSearchCount] = useState(15);
  const [searchBusy, setSearchBusy] = useState(false);

  const isDayOpen = day?.isOpen === true;
  const totalPages = Math.max(1, Math.ceil(totalCount / Math.max(1, count)));
  const showPagerBtns = totalPages > 1;
  const dayVisibilityTransition = reduceMotion ? { duration: 0 } : { duration: 0.3, ease: "easeInOut" as const };
  const searchTotalPages = Math.max(1, Math.ceil(searchTotalCount / Math.max(1, searchCount)));
  const searchFadeTransition = reduceMotion ? { duration: 0 } : { duration: 0.5, ease: "easeInOut" as const };

  // Coordination id: reservas_special_columns_v1
  const columnsScope: ReservasColumnsScope = specialDate?.is_active ? "special" : "normal";
  const scopeColumnDefs = useMemo(() => scopeColumns(columnsScope), [columnsScope]);
  const visibleColumns = useMemo(
    () => columnsPrefs[columnsScope] ?? defaultVisibleColumnsForWidth(viewportWidth, columnsScope),
    [columnsPrefs, columnsScope, viewportWidth],
  );
  const tableColumns = useMemo(
    () => scopeColumnDefs.filter((col) => visibleColumns.includes(col.id)),
    [scopeColumnDefs, visibleColumns],
  );

  // Default visibility follows the viewport width (legacy behaviour). As soon
  // as the user picks columns, their explicit set wins at any width and the
  // table simply relies on the existing horizontal scroll.
  // Coordination id: reservas_columns_realtime_v1
  useEffect(() => {
    const apply = () => setViewportWidth(window.innerWidth);
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, []);

  const loadMonth = useCallback(async (year: number, month: number) => {
    if (!session) return;
    setMonthBusy(true);
    try {
      const res = await api.calendar.getMonth({ year, month });
      if (!res.success) return;
      setCalendarDays((res as any).data || []);
    } finally { setMonthBusy(false); }
  }, [api, session]);

  const loadSummary = useCallback(async (d: string) => {
    if (!session) return;
    try {
      const [d0, d1, d2] = await Promise.all([api.config.getDailyLimit(d), api.dashboard.getMetrics(d), api.config.getDay(d)]);
      if (d0.success) setDailyLimit(d0 as any);
      if (d1.success) setMetrics((d1 as any).metrics || null);
      if (d2.success) setDay(d2);
    } catch { /* ignore */ }
  }, [api, session]);

  // Coordination id: special_dates_v1 - fetch the special-date settings (if any)
  // for the selected date. Cheap, idempotent, scoped to the day being shown.
  const loadSpecialDate = useCallback(async (d: string) => {
    if (!session) return;
    try {
      const res = await api.config.getSpecialDate(d);
      if (!res.success) { setSpecialDate(null); return; }
      setSpecialDate(((res as any).special_date as SpecialDateSettings | null) || null);
    } catch {
      setSpecialDate(null);
    }
  }, [api.config, session]);

  const loadBookings = useCallback(async (next: { date: string; status: string; q: string; sort: "reservation_time" | "added_date"; dir: "asc" | "desc"; page: number; count: number }) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.reservas.list({
        date: next.date, status: next.status || undefined, q: next.q || undefined,
        sort: next.sort, dir: next.dir, page: next.page, count: next.count,
      });
      if (!res.success) { setError(res.message || "Error cargando reservas"); return; }
      setRows(normalizeBookings(res.bookings));
      setFloors(Array.isArray(res.floors) ? res.floors : []);
      setTotalCount(res.total_count || res.total || 0);
      setPage(res.page || next.page);
      setCount(res.count || next.count);
    } catch (e) { setError(e instanceof Error ? e.message : "Error cargando reservas"); }
    finally { setBusy(false); }
  }, [api, session]);

  // Mejora UX 7: reservas en tiempo real sin recargar. El backend publica
  // "booking" (booking_created|booking_updated|booking_cancelled) en el socket
  // global en cada mutacion (backoffice, checkout web, bot de WhatsApp); aqui
  // se recarga la vista actual con un pequeno debounce para juntar rafagas.
  type ViewParams = Parameters<typeof loadBookings>[0];
  const viewRef = useRef<ViewParams>({ date, status, q, sort, dir, page, count });
  useEffect(() => {
    viewRef.current = { date, status, q, sort, dir, page, count };
  });
  const rtTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useGlobalSocketTopic("booking", () => {
    if (rtTimer.current) clearTimeout(rtTimer.current);
    rtTimer.current = setTimeout(() => {
      const v = viewRef.current;
      void loadBookings({ date: v.date, status: v.status, q: v.q, sort: v.sort, dir: v.dir, page: v.page, count: v.count });
      void loadSummary(v.date);
      const [y, m] = v.date.split("-").map(Number);
      if (y && m) void loadMonth(y, m);
    }, 400);
  });

  const syncURLDate = useCallback((d: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("date", d);
    window.history.replaceState(null, "", url.toString());
  }, []);

  const onSelectDate = useCallback((d: string) => {
    setDate(d);
    setDay(null);
    setSpecialDate(null);
    syncURLDate(d);
    const nextView = parseYearMonth(d);
    setView((currentView) => {
      const changedMonth = nextView.year !== currentView.year || nextView.month !== currentView.month;
      if (changedMonth) { void loadMonth(nextView.year, nextView.month); return nextView; }
      return currentView;
    });
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date: d, status, q, sort, dir, page: nextPage, count });
    void loadSummary(d);
    void loadSpecialDate(d);
  }, [count, dir, loadBookings, loadMonth, loadSpecialDate, loadSummary, q, sort, status, syncURLDate]);

  const onPrevMonth = useCallback(() => {
    setView((currentView) => {
      const next = currentView.month === 1 ? { year: currentView.year - 1, month: 12 } : { year: currentView.year, month: currentView.month - 1 };
      void loadMonth(next.year, next.month);
      return next;
    });
  }, [loadMonth]);

  const onNextMonth = useCallback(() => {
    setView((currentView) => {
      const next = currentView.month === 12 ? { year: currentView.year + 1, month: 1 } : { year: currentView.year, month: currentView.month + 1 };
      void loadMonth(next.year, next.month);
      return next;
    });
  }, [loadMonth]);

  const applyFilters = useCallback(() => {
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date, status, q, sort, dir, page: nextPage, count });
  }, [count, date, dir, loadBookings, q, sort, status]);

  const onStatusChange = useCallback((v: string) => {
    setStatus(v);
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date, status: v, q, sort, dir, page: nextPage, count });
  }, [count, date, dir, loadBookings, q, sort]);

  const onSortChange = useCallback((v: string) => {
    const nextSort = (v === "added_date" ? "added_date" : "reservation_time") as "reservation_time" | "added_date";
    setSort(nextSort);
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date, status, q, sort: nextSort, dir, page: nextPage, count });
  }, [count, date, dir, loadBookings, q, status]);

  const onDirChange = useCallback((v: string) => {
    const nextDir = (v === "desc" ? "desc" : "asc") as "asc" | "desc";
    setDir(nextDir);
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date, status, q, sort, dir: nextDir, page: nextPage, count });
  }, [count, date, loadBookings, q, sort, status]);

  const onCountChange = useCallback((v: string) => {
    const nextCount = Number(v);
    const clamped = [15, 20, 25].includes(nextCount) ? nextCount : 15;
    setCount(clamped);
    const nextPage = 1;
    setPage(nextPage);
    void loadBookings({ date, status, q, sort, dir, page: nextPage, count: clamped });
  }, [date, dir, loadBookings, q, sort, status]);

  const onPageChange = useCallback((nextPage: number) => {
    const p = Math.max(1, Math.min(totalPages, nextPage));
    setPage(p);
    void loadBookings({ date, status, q, sort, dir, page: p, count });
  }, [count, date, dir, loadBookings, q, sort, status, totalPages]);

  const onDownloadPDF = useCallback(async () => {
    if (!session) return;
    setPdfBusy(true);
    try {
      pushToast({ kind: "info", title: "PDF", message: "Generando..." });
      const res = await api.reservas.exportDay(date);
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo exportar" }); return; }
      await downloadReservationsPDF({ dateISO: date, bookings: normalizeBookings(res.bookings), logoUrl });
    } catch (e) { pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "Error generando PDF" }); }
    finally { setPdfBusy(false); }
  }, [api.reservas, date, pushToast, session]);

  const onCancel = useCallback((b: Booking) => setConfirm({ open: true, booking: b }), []);
  const openDetails = useCallback((b: Booking) => setDetails({ open: true, booking: b }), []);
  const closeDetails = useCallback(() => setDetails({ open: false, booking: null }), []);

  const onViewTabChange = useCallback((id: ViewTabId) => setViewTab(id), []);

  // Persist the tabla/grid choice per user + active restaurant (PUT /api/admin/me/preferences).
  // The initial value hydrates from SSR (data.displayMode) so no save fires for the default.
  const changeDisplayMode = useCallback((mode: DisplayMode) => {
    if (mode === displayMode) return;
    setDisplayMode(mode);
    if (!session) return;
    setSession((prev) => (prev ? { ...prev, preferences: { ...(prev.preferences ?? {}), reservasDisplayMode: mode } } : prev));
    void api.auth.setPreference("reservasDisplayMode", mode).then((res) => {
      if (!res.success) pushToast({ kind: "error", title: "Preferencia", message: res.message || "No se pudo guardar" });
    });
  }, [api.auth, displayMode, session, setSession, pushToast]);

  // Persists the visible columns for this user and broadcasts them so the
  // user's other open tabs update without a reload.
  // Coordination id: reservas_columns_realtime_v1
  // Coordination id: reservas_special_columns_v1 - each scope persists under
  // its own preference key.
  const persistColumns = useCallback((next: ReservasColumnId[]) => {
    if (next.length === 0) return;
    const value = next.join(",");
    const key = RESERVAS_COLUMNS_PREF_KEY[columnsScope];
    setColumnsPrefs((prev) => ({ ...prev, [columnsScope]: next }));
    if (!session) return;
    setSession((prev) => (prev ? { ...prev, preferences: { ...(prev.preferences ?? {}), [key]: value } } : prev));
    void api.auth.setPreference(key, value).then((res) => {
      if (!res.success) pushToast({ kind: "error", title: "Columnas", message: res.message || "No se pudo guardar" });
    });
  }, [api.auth, columnsScope, pushToast, session, setSession]);

  const toggleColumn = useCallback((id: ReservasColumnId, next: boolean) => {
    const selected = new Set(visibleColumns);
    if (next) selected.add(id); else selected.delete(id);
    const ordered = scopeColumnIds(columnsScope).filter((cid) => selected.has(cid));
    // Never let the table end up with zero columns.
    if (ordered.length === 0) return;
    persistColumns(ordered);
  }, [columnsScope, persistColumns, visibleColumns]);

  const resetColumns = useCallback(() => persistColumns(scopeColumnIds(columnsScope)), [columnsScope, persistColumns]);

  useReservasColumnsRealtime({
    userId: session?.user?.id ?? null,
    onColumns: (columns, scope) => {
      const next = normalizeVisibleColumns(columns, scope);
      if (next.length > 0) setColumnsPrefs((prev) => ({ ...prev, [scope]: next }));
    },
  });

  const onReactivate = useCallback(() => {
    void loadBookings({ date, status, q, sort, dir, page, count });
    void loadSummary(date);
  }, [loadBookings, loadSummary, date, status, q, sort, dir, page, count]);

  const doCancel = useCallback(async () => {
    const b = confirm.booking;
    if (!b) return;
    setBusy(true);
    try {
      const res = await api.reservas.cancel(b.id);
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo cancelar" }); return; }
      pushToast({ kind: "success", title: "Cancelada", message: `Reserva #${b.id} cancelada` });
      setConfirm({ open: false, booking: null });
      void loadBookings({ date, status, q, sort, dir, page, count });
      void loadSummary(date);
    } finally { setBusy(false); }
  }, [api.reservas, confirm.booking, count, date, dir, loadBookings, loadSummary, page, pushToast, q, sort, status]);

  const openEdit = useCallback((b: Booking) => setEdit({ open: true, booking: b }), []);
  const closeEdit = useCallback(() => setEdit({ open: false, booking: null }), []);

  useEffect(() => {
    if (day?.isOpen !== false) return;
    setConfirm({ open: false, booking: null });
    setDetails({ open: false, booking: null });
    setEdit({ open: false, booking: null });
    setFiltersOpen(false);
  }, [day?.isOpen]);

  // F3: +data.ts now returns an empty shell; fetch everything client-side.
  // Fire once per mount once the session is available, unless SSR hydrated data.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (!session || bootstrapped.current) return;
    bootstrapped.current = true;
    if ((data as PageData).bookings.length > 0) return;
    void loadBookings({ date, status, q, sort, dir, page, count });
    void loadMonth(view.year, view.month);
    void loadSummary(date);
    void loadSpecialDate(date);
  }, [count, data, date, dir, loadBookings, loadMonth, loadSpecialDate, loadSummary, page, q, session, sort, status, view]);

  // Coordination id: bookings_realtime_v1 - calendar day counters, the
  // occupancy donut and the list refetch live when any booking of the visible
  // month (or the selected date) changes, without a reload.
  const liveRange = useMemo(() => {
    const m = monthRangeISO(view.year, view.month);
    return { from: date && date < m.from ? date : m.from, to: date && date > m.to ? date : m.to };
  }, [date, view.month, view.year]);
  useBookingsLive(liveRange.from, liveRange.to, () => {
    void loadMonth(view.year, view.month);
    void loadSummary(date);
    void loadBookings({ date, status, q, sort, dir, page, count });
  }, Boolean(session));

  // Deep link from the POS salon map: /app/reservas?date=...&edit=<bookingId>
  // opens that booking in the regular editor. Coordination id: pos_salon_map_popover_v1
  useEffect(() => {
    if (!session) return;
    const url = new URL(window.location.href);
    const editId = Number(url.searchParams.get("edit"));
    if (!editId) return;
    url.searchParams.delete("edit");
    window.history.replaceState(null, "", url.toString());
    void api.reservas.get(editId).then((res) => {
      if (res.success) openEdit(res.booking);
      else setError(res.message || "No se pudo abrir la reserva");
    });
  }, [api.reservas, openEdit, session]);

  const editInitial = useMemo<BookingEditorDraft | null>(() => {
    const b = edit.booking;
    if (!b) return null;
    const arroz = arrozRowsFromBooking(b);
    const isSpecial = Boolean(b.special && Array.isArray(b.special.menus) && b.special.menus.length > 0);
    return {
      reservation_date: b.reservation_date,
      reservation_time: formatHHMM(b.reservation_time),
      party_size: b.party_size,
      customer_name: b.customer_name,
      contact_phone: b.contact_phone || "",
      contact_phone_country_code: b.contact_phone_country_code || "34",
      contact_email: b.contact_email || "",
      table_number: normalizeTableNumber(b.table_number || ""),
      babyStrollers: b.babyStrollers || 0,
      highChairs: b.highChairs || 0,
      // Coordination id: mobility_issues_v1 - hydrate the saved answer so
      // editing a booking does not silently reset it.
      has_mobility_issues: Boolean(b.has_mobility_issues),
      mobility_people: Number(b.mobility_people) || 0,
      special_menu: Boolean(b.special_menu) && !isSpecial,
      menu_de_grupo_id: isSpecial ? null : b.menu_de_grupo_id || null,
      principales: isSpecial ? [] : principalesRowsFromBooking(b),
      extras: isSpecial ? [] : (b.special_menu ? [] : extrasFromBooking(b)),
      arroz_enabled: !b.special_menu && !isSpecial && arroz.length > 0,
      arroz: isSpecial ? [] : arroz,
      commentary: b.commentary || "",
      preferred_floor_number: typeof b.preferred_floor_number === "number" ? b.preferred_floor_number : null,
      // Coordination id: special_booking_v1 - the editor fetches fresh
      // special-date settings on mount and uses this snapshot to seed the
      // per-menu draft (counts / payment method / principales). It is
      // cleared once the settings arrive and the draft is hydrated.
      specialInitialSnapshot: isSpecial ? b.special ?? null : null,
    };
  }, [edit.booking]);

  const submitEdit = useCallback(async (payload: any) => {
    const b = edit.booking;
    if (!b) return;
    setBusy(true);
    try {
      const res = await api.reservas.patch(b.id, payload);
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo guardar" }); return; }
      pushToast({ kind: "success", title: "Guardado", message: "Reserva actualizada" });
      closeEdit();
      void loadBookings({ date, status, q, sort, dir, page, count });
      void loadSummary(date);
    } finally { setBusy(false); }
  }, [api.reservas, closeEdit, count, date, dir, edit.booking, loadBookings, loadSummary, page, pushToast, q, sort, status]);

  const saveTableNumber = useCallback(async (b: Booking, value: string) => {
    const v = normalizeTableNumber(value);
    setBusy(true);
    try {
      const res = await api.reservas.patch(b.id, { table_number: v });
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo guardar mesa" }); return false; }
      setRows((prev) => normalizeBookings(prev).map((x) => (x.id === b.id ? { ...x, table_number: v || null } : x)));
      return true;
    } finally { setBusy(false); }
  }, [api.reservas, pushToast]);

  const onCrearFactura = useCallback((b: Booking) => {
    window.location.href = `/app/facturas?tab=añadir&booking_id=${b.id}`;
  }, []);

  const openDay = useCallback(async () => {
    if (day?.isOpen) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.config.setDay(date, true);
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo abrir el día" }); return; }
      setDay(res);
      pushToast({ kind: "success", title: "Guardado", message: "Día abierto" });
      await Promise.all([loadBookings({ date, status, q, sort, dir, page, count }), loadSummary(date)]);
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo abrir el día"); }
    finally { setBusy(false); }
  }, [api.config, count, date, day?.isOpen, dir, loadBookings, loadSummary, page, pushToast, q, sort, status]);

  const loadGeneralSearch = useCallback(async (params: BookingSearchParams) => {
    if (!session) return;
    setSearchBusy(true);
    try {
      const res = await api.reservas.search({ name: params.name, phone: params.phone, count: params.count });
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "Error en búsqueda" }); return; }
      setSearchResults(normalizeBookings(res.bookings));
      setSearchTotalCount(res.total_count || 0);
      setSearchPage(res.page || 1);
      setSearchCount(res.count || params.count);
      setSearchMode(true);
    } catch (e) { pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "Error en búsqueda" }); }
    finally { setSearchBusy(false); }
  }, [api, session, pushToast]);

  const loadGeneralSearchPage = useCallback(async (params: BookingSearchParams, p: number) => {
    if (!session) return;
    setSearchBusy(true);
    try {
      const res = await api.reservas.search({ name: params.name, phone: params.phone, count: params.count, page: p });
      if (!res.success) { pushToast({ kind: "error", title: "Error", message: res.message || "Error en búsqueda" }); return; }
      setSearchResults(normalizeBookings(res.bookings));
      setSearchTotalCount(res.total_count || 0);
      setSearchPage(res.page || p);
      setSearchCount(res.count || params.count);
    } catch (e) { pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "Error en búsqueda" }); }
    finally { setSearchBusy(false); }
  }, [api, session, pushToast]);

  const lastSearchParams = useRef<BookingSearchParams>({ name: "", phone: "", count: 15 });

  const onSearch = useCallback((params: BookingSearchParams) => {
    lastSearchParams.current = params;
    void loadGeneralSearch(params);
  }, [loadGeneralSearch]);

  const onSearchClear = useCallback(() => {
    setSearchMode(false);
    setSearchResults([]);
    setSearchTotalCount(0);
    setSearchPage(1);
  }, []);

  const onSearchPageChange = useCallback((p: number) => {
    const clamped = Math.max(1, Math.min(searchTotalPages, p));
    setSearchPage(clamped);
    void loadGeneralSearchPage(lastSearchParams.current, clamped);
  }, [loadGeneralSearchPage, searchTotalPages]);

  const navigateToBookingDay = useCallback((b: Booking) => {
    setSearchMode(false);
    setSearchResults([]);
    onSelectDate(b.reservation_date);
  }, [onSelectDate]);

  const occPeople = dailyLimit?.totalPeople ?? 0;
  const occLimit = dailyLimit?.limit ?? 45;

  const selectedDayLabel = useMemo(() => {
    if (!date) return "";
    const [y, m, d] = date.split("-").map((part) => Number.parseInt(part, 10));
    if (!y || !m || !d) return date;
    const label = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d));
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [date]);

  const pagerEl = (
    <div className={`bo-pager${showPagerBtns ? "" : " is-solo"}`} aria-label="Paginación" data-slot="reservas-page-pagination">
      <div className="bo-pagerText" data-slot="reservas-pagerText">Página {page} de {totalPages} · {totalCount} resultados</div>
      {showPagerBtns ? (
        <div className="bo-pagerBtns" data-slot="reservas-page-pagination-btns">
          <button className="bo-btn bo-btn--ghost" type="button" onClick={() => onPageChange(page - 1)} disabled={busy || page <= 1} data-testid="reservas-page-pagination-prev">Anterior</button>
          <button className="bo-btn bo-btn--ghost" type="button" onClick={() => onPageChange(page + 1)} disabled={busy || page >= totalPages} data-testid="reservas-page-pagination-next">Siguiente</button>
        </div>
      ) : null}
    </div>
  );

  return (
    <section aria-label="Reservas" data-testid="reservas-section">
      <AnimatePresence initial={false}>
        {!searchMode ? (
          <motion.div key="reservas-grid" className="bo-reservasLayout" initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }} transition={searchFadeTransition}>
            {isDayOpen ? <BookingSearch onSearch={onSearch} onClear={onSearchClear} busy={busy || searchBusy} reduceMotion={reduceMotion === true} /> : null}
            <div className={`bo-reservasGrid${isDayOpen ? "" : " bo-reservasGrid--closed"}`} data-slot="reservas-div">
              <MonthCalendar year={view.year} month={view.month} days={calendarDays} selectedDateISO={date} onSelectDate={onSelectDate} onPrevMonth={onPrevMonth} onNextMonth={onNextMonth} loading={monthBusy} />

              {isDayOpen && selectedDayLabel && !isWideDayTitle ? (
                <h2 className="bo-reservasDayTitle" data-slot="reservas-day-title">{selectedDayLabel}</h2>
              ) : null}

              <AnimatePresence initial={false}>
                {isDayOpen ? (
                  <motion.div key="reservas-side" className="bo-reservasSide" initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }} transition={dayVisibilityTransition}>
                    {/* Coordination id: special_dates_v1 - soft warn + special
                        title centered INSIDE the same container as the
                        occupancy donut (SPEC §5 point 3). Renders nothing
                        when the selected date is not an active special
                        date. The banner sits visually above the donut via
                        the parent stack. */}
                    <div
                      className="bo-reservasSpecialStack flex flex-col items-center gap-2 text-center"
                      data-slot="reservas-special-stack"
                      data-testid="reservas-special-warn"
                    >
                      {specialDate?.is_active ? (
                        <div className="bo-reservasSpecialBanner" data-slot="reservas-special-banner" data-testid="reservas-special-banner">
                          <StatusBadge variant="warning" data-testid="reservas-special-banner-badge">
                            <Sparkles size={12} strokeWidth={2} aria-hidden="true" style={{ marginRight: 4, verticalAlign: -2 }} />
                            Fecha especial
                          </StatusBadge>
                          <div className="bo-reservasSpecialBannerTitle" data-slot="reservas-special-banner-title" data-testid="reservas-special-banner-title">
                            {specialDate.title || "Fecha especial"}
                          </div>
                        </div>
                      ) : null}
                      <DonutOccupancy totalPeople={occPeople} limit={occLimit} totalBookings={metrics?.total} pending={metrics?.pending} confirmed={metrics?.confirmed} />
                    </div>

                    <div className={`bo-filters${filtersOpen ? " is-open" : ""}`} aria-label="Filtros reservas" data-slot="reservas-filtros-reservas">
                      <div className="bo-filtersTop" data-slot="reservas-filtersTop">
                        <button className="bo-btn bo-btn--ghost bo-filtersToggle" type="button" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen} aria-controls="bo-reservas-filters-body" data-testid="reservas-page-filters-toggle">
                          <Filter className="bo-ico" /> Filtros
                        </button>
                      </div>
                      <div id="bo-reservas-filters-body" className="bo-filtersBody" data-slot="reservas-filtersBody">
                        <div className="bo-filterRow bo-filterRow--selects" data-slot="reservas-page-filter-selects">
                          <Select value={status} onChange={onStatusChange} options={statusOptions} size="sm" ariaLabel="Estado" />
                          <Select value={sort} onChange={onSortChange} options={sortOptions} size="sm" ariaLabel="Ordenar" />
                          <Select value={dir} onChange={onDirChange} options={dirOptions} size="sm" ariaLabel="Dirección" />
                          <label className="bo-filterRow--count" data-slot="reservas-page-filter-count">
                            <span data-slot="reservas-filterRow-countLabel" className="bo-filterRow--countLabel">Resultados por página:</span>
                            <Select value={String(count)} onChange={onCountChange} options={pageSizeOptions} size="sm" ariaLabel="Tamaño página" className="bo-reservasCountSelect" style={{ width: 60 }} menuMinWidthPx={60} listClassName="bo-bookingSearchCountList" />
                          </label>
                        </div>
                        <div className="bo-filterRow bo-filterRow--actions" data-slot="reservas-page-filter-actions">
                          <div className="bo-search" data-slot="reservas-page-search">
                            <input className="bo-input bo-input--sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" onKeyDown={(e) => { if (e.key === "Enter") applyFilters(); }} data-testid="reservas-page-search-input" />
                            <button className="bo-btn bo-btn--ghost" type="button" onClick={applyFilters} disabled={busy} data-testid="reservas-page-search-button">Buscar</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {isDayOpen ? (
                <motion.div key="reservas-open-content" className="bo-reservasOpenContent" initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }} transition={dayVisibilityTransition}>
                  {isDayOpen && selectedDayLabel && isWideDayTitle ? (
                    <h2 className="bo-reservasDayTitle bo-reservasDayTitle--open" data-slot="reservas-day-title">{selectedDayLabel}</h2>
                  ) : null}
                  <BookingsViewTabs
                    date={date}
                    activeTab={viewTab}
                    onTabChange={onViewTabChange}
                    onReactivate={onReactivate}
                    onNavigateDate={onSelectDate}
                    busy={busy}
                    reduceMotion={reduceMotion === true}
                  />
                  {viewTab === "activas" ? (
                    <>
                      <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 8 }} data-slot="reservas-display-row">
                        <div className="bo-displayToggle" role="tablist" aria-label="Vista reservas" data-slot="reservas-display-toggle">
                          <button type="button" role="tab" aria-selected={displayMode === "tabla"} className={`bo-displayToggleBtn${displayMode === "tabla" ? " is-active" : ""}`} onClick={() => changeDisplayMode("tabla")} data-testid="reservas-display-tabla">
                            <TableIcon size={16} strokeWidth={1.8} /> <span>Tabla</span>
                          </button>
                          <button type="button" role="tab" aria-selected={displayMode === "grid"} className={`bo-displayToggleBtn${displayMode === "grid" ? " is-active" : ""}`} onClick={() => changeDisplayMode("grid")} data-testid="reservas-display-grid">
                            <LayoutGrid size={16} strokeWidth={1.8} /> <span>Grid</span>
                          </button>
                        </div>
                        {displayMode === "tabla" ? (
                          <button
                            type="button"
                            className="bo-btn bo-btn--ghost"
                            aria-label="Elegir columnas visibles"
                            title="Columnas visibles"
                            onClick={() => setColumnsModalOpen(true)}
                            data-testid="reservas-columns-open"
                          >
                            <MoreVertical size={18} strokeWidth={1.8} />
                          </button>
                        ) : null}
                        {specialDate?.is_active ? (
                          <button
                            type="button"
                            className="bo-btn bo-btn--ghost bo-btn--downloadRight bo-btn--iconOnMobile"
                            onClick={() => setScannerOpen(true)}
                            aria-label="Escanear QR"
                            title="Escanear QR"
                            data-testid="reservas-qr-scan-open"
                          >
                            <ScanLine className="bo-ico" aria-hidden="true" />
                            <span className="bo-btnLabel--mobileHidden" data-slot="reservas-qr-scan-label">Escanear QR</span>
                          </button>
                        ) : null}
                        <DownloadButton
                          onDownload={onDownloadPDF}
                          disabled={pdfBusy || busy}
                          testId="reservas-page-download-display-row"
                          className={specialDate?.is_active ? undefined : "bo-btn--downloadRight"}
                        />
                      </div>
                      {/* Coordination id: hour_split_realtime_v1 */}
                      <HourOverCapacityAlert api={api} date={date} />
                      {displayMode === "tabla" ? (
                        <div className="bo-tableWrap" style={{ marginTop: 10 }} data-slot="reservas-tableWrap">
                          <div className="bo-tableScroll" data-slot="reservas-tableScroll">
                            <table className={`bo-table bo-table--reservas${columnsReady ? " bo-table--reservas--columns" : ""}`} aria-label="Tabla de reservas" data-slot="reservas-tabla-de-reservas">
                              <thead data-slot="reservas-thead">
                                <tr data-slot="reservas-tr">
                                  {tableColumns.map((col) => (
                                    <th key={col.id} className={col.thClass} data-slot={`reservas-col-${col.id}`}>{col.label}</th>
                                  ))}
                                  <th className="end" data-slot="reservas-end" />
                                </tr>
                              </thead>
                              <tbody data-slot="reservas-tbody">
                                {rows.map((b) => (
                                  <BookingRow key={b.id} booking={b} columns={tableColumns} onOpenQr={setQrBooking} onOpenDocuments={(b) => setDocumentsBookingId(b.id)} onCancel={onCancel} onEdit={openEdit} onOpenDetails={openDetails} onCrearFactura={onCrearFactura} onSaveTable={saveTableNumber} busy={busy} />
                                ))}
                                {!rows.length ? (
                                  <tr data-slot="reservas-tro"><td colSpan={tableColumns.length + 1} style={{ padding: 16, color: "var(--bo-muted)" }}>{busy ? "Cargando..." : "No hay reservas para este filtro."}</td></tr>
                                ) : null}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="bo-bookingCardsWrap" style={{ marginTop: 10 }} data-slot="reservas-booking-cards-wrap">
                          <BookingCardGrid
                            bookings={rows}
                            busy={busy}
                            onOpenDetails={openDetails}
                            onEdit={openEdit}
                            onCancel={onCancel}
                            onCrearFactura={onCrearFactura}
                            onSaveTable={saveTableNumber}
                          />
                        </div>
                      )}
                      {pagerEl}
                      <div className="bo-reservasPagerDownload" data-slot="reservas-page-pagination-download" data-testid="reservas-page-pagination-download">
                        <DownloadButton
                          onDownload={onDownloadPDF}
                          disabled={pdfBusy || busy}
                          testId="reservas-page-download-pagination"
                        />
                      </div>
                    </>
                  ) : null}
                </motion.div>
              ) : (
                <motion.div key="reservas-closed-content" className="bo-reservasClosedContent" style={{ marginTop: 14 }} initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }} transition={dayVisibilityTransition}>
                  <ReservationDayPanel title="Día cerrado" meta={date} day={day ?? { date, isOpen: false }} busy={busy} onToggleDay={openDay} actionMode="openOnly" bodyClassName="bo-configDayLimitRow--single" />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {searchMode ? (
          <motion.div key="search-results" initial={reduceMotion ? { opacity: 0 } : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }} transition={searchFadeTransition}>
            <BookingSearch onSearch={onSearch} onClear={onSearchClear} busy={busy || searchBusy} reduceMotion={reduceMotion === true} />
            <SearchResultsTable
            searchResults={searchResults}
            searchPage={searchPage}
            searchTotalPages={searchTotalPages}
            searchTotalCount={searchTotalCount}
            searchBusy={searchBusy}
            onSearchPageChange={onSearchPageChange}
            onNavigate={navigateToBookingDay}
          />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ConfirmDialog open={confirm.open} title="Cancelar reserva" message={confirm.booking ? `Cancelar la reserva #${confirm.booking.id} de ${confirm.booking.customer_name}?` : ""} confirmText="Cancelar" danger onClose={() => setConfirm({ open: false, booking: null })} onConfirm={doCancel} />

      <SpecialBookingQrModal booking={qrBooking} onClose={() => setQrBooking(null)} />
      <QrScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
      {/* Coordination id: booking_documents_v1 */}
      <BookingDocumentsModal bookingId={documentsBookingId} onClose={() => setDocumentsBookingId(null)} />

      <ReservasColumnsModal
        open={columnsModalOpen}
        columns={scopeColumnDefs}
        special={columnsScope === "special"}
        visible={visibleColumns}
        busy={busy}
        onToggle={toggleColumn}
        onReset={resetColumns}
        onClose={() => setColumnsModalOpen(false)}
      />

      <Modal open={details.open} title="Reserva completa" onClose={closeDetails} widthPx={820} className="bo-reservasModal bo-reservasModal--details" hideClose>
        <ModalHeader title="Reserva completa" onClose={closeDetails} />
        <ScrollArea dataSlot="reservas-modalOutline"><div className="bo-modalOutline" style={{ marginTop: 10 }} data-slot="reservas-modalOutline">
          {details.booking && <BookingDetailsPanel booking={details.booking} floors={floors} />}
        </div></ScrollArea>
        <div className="bo-modalActions bo-modalActions--reservas" data-slot="reservas-page-details-actions">
          <button className="bo-btn bo-btn--ghost" type="button" onClick={closeDetails} data-testid="reservas-page-details-close-btn">Cerrar</button>
          {details.booking && (
            <button className="bo-btn bo-btn--primary" type="button" onClick={() => { closeDetails(); openEdit(details.booking!); }} data-testid="reservas-page-details-edit-btn">Editar</button>
          )}
        </div>
      </Modal>

      <Modal open={edit.open} title="Editar reserva" onClose={closeEdit} widthPx={1040} className="bo-reservasModal bo-reservasModal--edit" hideClose>
        <ModalHeader title="Editar reserva" onClose={closeEdit} />
        <div style={{ marginTop: 10, flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }} data-slot="reservas-modalOutline-edit">
          {edit.booking && editInitial ? (
            <BookingEditor api={api} initial={editInitial} busy={busy} submitLabel="Guardar" onSubmit={submitEdit} onCancel={closeEdit} stickyFooter footerContainerRef={editFooterRef} floors={floors} showHourFullWarning hourFullExcludeInitial />
          ) : <InlineAlert kind="info" title="Cargando" message="Preparando editor..." />}
        </div>
        <div ref={editFooterRef} data-slot="reservas-edit-footer" />
      </Modal>
    </section>
  );
}
