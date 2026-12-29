import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAtomValue } from "jotai";
import { usePageContext } from "vike-react/usePageContext";
import { Building2, LayoutGrid, Phone, UtensilsCrossed, CalendarDays, Scale, Sparkles, Cloud, CreditCard, GitBranch, Star, Mail } from "lucide-react";
import { hasSectionAccess } from "../../../lib/access-policy";
import EmailProviderConfig from "./functionalComponents/EmailProviderConfig/EmailProviderConfig";

import { createClient } from "../../../api/client";
import type { ConfigDefaults, ConfigFloor, RestaurantInfo } from "../../../api/types";
import { sessionAtom } from "../../../state/atoms";
import { ROOT_ONLY_CONFIG_CONTENT } from "../../../lib/navigation";
import { InlineAlert } from "../../../ui/feedback/InlineAlert";
import { useErrorToast } from "../../../ui/feedback/useErrorToast";
import { useToasts } from "../../../ui/feedback/useToasts";
import { useBooleanPreference } from "../../../ui/hooks/useBooleanPreference";
import { Select } from "../../../ui/inputs/Select";
import { Switch } from "../../../ui/shadcn/Switch";
import { PlusMinusCounter } from "../../../ui/widgets/PlusMinusCounter";
import { Tabs, type TabItem } from "../../../ui/nav/Tabs";
import { Accordion } from "../../../ui/overlays/Accordion";
import { ConfigRestauranteContent as ConfigRestaurante } from "./functionalComponents/ConfigRestaurante/ConfigRestaurante";
import { ConfigContactoContent as ConfigContacto } from "./functionalComponents/ConfigContacto/ConfigContacto";
import { BookingManager } from "./booking/BookingManager";
import { ConfigLegalPages } from "./functionalComponents/ConfigLegalPages/ConfigLegalPages";
import { ConfigAIImage } from "./functionalComponents/ConfigAIImage/ConfigAIImage";
import { ConfigMiniMax } from "./functionalComponents/ConfigMiniMax/ConfigMiniMax";
import { ConfigBunnyStorage } from "./functionalComponents/ConfigBunnyStorage/ConfigBunnyStorage";
import { ConfigCobrosOnline } from "./functionalComponents/ConfigCobrosOnline/ConfigCobrosOnline";
import { ConfigGoogleReviews } from "./functionalComponents/ConfigGoogleReviews/ConfigGoogleReviews";
import { ConfigWhatsAppBot } from "./functionalComponents/ConfigWhatsAppBot/ConfigWhatsAppBot";
import { ConfigBotAI } from "./functionalComponents/ConfigBotAI/ConfigBotAI";
import { ConfigBotPipeline } from "./functionalComponents/ConfigBotPipeline/ConfigBotPipeline";
import { ConfigChatGPTPlugin } from "./functionalComponents/ConfigChatGPTPlugin/ConfigChatGPTPlugin";

type PageData = {
  defaults: ConfigDefaults | null;
  floors: ConfigFloor[];
  restaurantInfo: RestaurantInfo | null;
  hourSplitDetailsOpen: boolean;
  error: string | null;
};

type ContentTab = "restaurante" | "contacto" | "booking" | "correo" | "legal-pages" | "ia" | "pipeline" | "cdn" | "stripe" | "resenas";

function resolveContentTab(raw: unknown, isRoot: boolean, canManageMail: boolean): ContentTab {
  const value = String(raw ?? "").trim() as ContentTab;
  if (value === "correo") return canManageMail ? value : "restaurante";
  if (ROOT_ONLY_CONFIG_CONTENT.includes(value)) return isRoot ? value : "restaurante";
  if (value === "contacto" || value === "booking" || value === "legal-pages" || value === "restaurante") return value;
  return "restaurante";
}

// ─── Hour/slot helpers (shared) ───────────────────────────────────────────────

type HourSlot = {
  id: string;
  value: string;
  label: string;
};

const tableLimitValues = [...Array.from({ length: 41 }, (_, i) => String(i)), "999"];

function normalizeToHHMM(totalMinutes: number): string {
  const day = 24 * 60;
  const normalized = ((totalMinutes % day) + day) % day;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function buildHalfHourSlots(startMinutes: number, endMinutes: number, prefix: string): HourSlot[] {
  const out: HourSlot[] = [];
  const target = endMinutes < startMinutes ? endMinutes + 24 * 60 : endMinutes;
  for (let cursor = startMinutes; cursor <= target; cursor += 30) {
    const value = normalizeToHHMM(cursor);
    out.push({
      id: `${prefix}-${value.replace(":", "")}`,
      value,
      label: value,
    });
  }
  return out;
}

function serviceSortKey(hhmm: string): number {
  const [hRaw, mRaw] = hhmm.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  const minutes = h * 60 + m;
  return minutes < 8 * 60 ? minutes + 24 * 60 : minutes;
}

function sortServiceHours(hours: string[]): string[] {
  return [...hours].sort((a, b) => {
    const ka = serviceSortKey(a);
    const kb = serviceSortKey(b);
    if (ka === kb) return a.localeCompare(b);
    return ka - kb;
  });
}

function toggleHour(current: string[], hour: string): string[] {
  const set = new Set(current);
  if (set.has(hour)) set.delete(hour);
  else set.add(hour);
  return sortServiceHours([...set]);
}

function clampDailyLimit(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(500, Math.trunc(v)));
}

function normalizeTableLimit(value: string | null | undefined): string {
  if (value === "999") return "999";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "999";
  const clamped = Math.max(0, Math.min(40, Math.trunc(parsed)));
  return String(clamped);
}

function stepTableLimit(current: string, direction: -1 | 1): string {
  const currentValue = normalizeTableLimit(current);
  const currentIndex = tableLimitValues.indexOf(currentValue);
  const safeIndex = currentIndex === -1 ? tableLimitValues.indexOf("999") : currentIndex;
  const nextIndex = Math.max(0, Math.min(tableLimitValues.length - 1, safeIndex + direction));
  return tableLimitValues[nextIndex] || currentValue;
}

function formatTableLimit(value: string): string {
  const normalized = normalizeTableLimit(value);
  return normalized === "999" ? "Sin límite" : normalized;
}

function readAPIMessage(result: unknown, fallback: string): string {
  if (!result || typeof result !== "object") return fallback;
  if (!("message" in result)) return fallback;
  const message = (result as { message?: unknown }).message;
  if (typeof message !== "string") return fallback;
  const trimmed = message.trim();
  return trimmed || fallback;
}

export type { HourSlot };
export { buildHalfHourSlots, sortServiceHours, toggleHour, clampDailyLimit, stepTableLimit, formatTableLimit, readAPIMessage };

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Page() {
  const pageContext = usePageContext();
  const data = pageContext.data as PageData;
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const session = useAtomValue(sessionAtom);
  const { pushToast } = useToasts();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(data.error);
  const [defaults, setDefaults] = useState<ConfigDefaults | null>(data.defaults);
  const [floors, setFloors] = useState<ConfigFloor[]>(data.floors || []);
  const [hourSplitDetailsOpen, setHourSplitDetailsOpen] = useBooleanPreference(
    api,
    "hourSplitDetailsOpenDefault",
    data.hourSplitDetailsOpen,
  );
  const [restaurantInfo, setRestaurantInfo] = useState<RestaurantInfo | null>(
    data.restaurantInfo ?? {
      direccion: "",
      telefono: "",
      managementPhone: "",
      email: "",
      website: "",
      cif: "",
      direccionFacturacion: "",
      clasificacion: "sociedad",
                  tipoEmpresa: "sl",
    },
  );

  const currentSession = session ?? pageContext.bo?.session;
  const user = currentSession?.user;
  const isRoot = user?.role === "root";
  const canManageMail = hasSectionAccess(user?.role, "correo", user?.sectionAccess, user?.roleImportance, user?.appVersion);
  const restaurantId = currentSession?.activeRestaurantId ?? 0;
  const { tab, content } = pageContext.urlParsed.search;
  const initialTab = tab === "correo" ? tab : content;
  const [requestedTab, setRequestedTab] = useState(initialTab);
  useEffect(() => setRequestedTab(initialTab), [initialTab]);
  const contentTab = resolveContentTab(requestedTab, isRoot, canManageMail);

  const contentTabs = useMemo<TabItem[]>(
    () => [
      {
        id: "restaurante",
        label: "Restaurante",
        href: "#restaurante",
        icon: <UtensilsCrossed className="bo-ico" />,
      },
      {
        id: "contacto",
        label: "Contacto",
        href: "#contacto",
        icon: <Phone className="bo-ico" />,
      },
      {
        id: "booking",
        label: "Booking",
        href: "#booking",
        icon: <CalendarDays className="bo-ico" />,
      },
      ...(canManageMail ? [{
        id: "correo",
        label: "Correo",
        href: "/app/config?tab=correo",
        icon: <Mail className="bo-ico" data-testid="config-correo-tab-icon" />,
      }] : []),
      {
        id: "legal-pages",
        label: "Paginas legales",
        href: "#legal-pages",
        icon: <Scale className="bo-ico" />,
      },
      ...(isRoot
        ? [{
            id: "ia",
            label: "IA",
            href: "#ia",
            icon: <Sparkles className="bo-ico" />,
          } as TabItem,
          {
            id: "pipeline",
            label: "Pipeline IA",
            href: "#pipeline",
            icon: <GitBranch className="bo-ico" />,
          } as TabItem,
          {
            id: "cdn",
            label: "CDN",
            href: "#cdn",
            icon: <Cloud className="bo-ico" />,
          } as TabItem,
          {
            id: "stripe",
            label: "Cobros online",
            href: "#stripe",
            icon: <CreditCard className="bo-ico" />,
          } as TabItem,
          {
            // Coordination id: google_reviews_ai_v1
            id: "resenas",
            label: "Reseñas Google",
            href: "#resenas",
            icon: <Star className="bo-ico" />,
          } as TabItem]
        : []),
    ],
    [isRoot, canManageMail],
  );

  useErrorToast(error);

  const openTab = useCallback((id: string) => {
    setRequestedTab(id);
    const search = id === "correo" ? "tab=correo" : `content=${id}`;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${search}`);
  }, []);

  const onNavigateContentTab = useCallback(
    (_href: string, id: string, event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      openTab(id);
    },
    [openTab],
  );

  const reload = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [defaultsRes, floorsRes, infoRes] = await Promise.all([
        api.config.getDefaults(),
        api.config.getDefaultFloors(),
        api.config.getRestaurantInfo(),
      ]);

      if (!defaultsRes.success) {
        setError(readAPIMessage(defaultsRes, "Error cargando configuración por defecto"));
        return;
      }
      if (!floorsRes.success) {
        setError(readAPIMessage(floorsRes, "Error cargando plantas"));
        return;
      }

      setDefaults(defaultsRes);
      setFloors(floorsRes.floors || []);
      if (infoRes.success) {
        setRestaurantInfo(infoRes.restaurantInfo);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error cargando configuración");
    } finally {
      setBusy(false);
    }
  }, [api.config]);

  // F3: +data.ts returns an empty shell; fetch defaults/floors/info client-side
  // on mount (once session is ready) unless SSR already hydrated data.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (!session || bootstrapped.current || contentTab === "correo") return;
    bootstrapped.current = true;
    if ((data as PageData).defaults) return;
    void reload();
  }, [contentTab, data, reload, session]);

  // If the bootstrap fetch failed (defaults still null but an error is set),
  // show a retry affordance instead of an endless "Cargando" behind an
  // unreachable Recargar button.
  if (!defaults && contentTab !== "correo") {
    return (
      <section aria-label="Configuración" className={`w-full mx-auto max-sm:mx-0 max-sm:px-0 max-w-3xl`} data-testid="config-section">
        {error ? (
          <>
            <InlineAlert kind="error" title="No se pudo cargar la configuración" message={error} />
            <div data-slot="config-text-center" className="mt-4 text-center">
              <button className="bo-btn bo-btn--ghost" type="button" onClick={() => void reload()} disabled={busy} data-testid="config-reload-button">
                Reintentar
              </button>
            </div>
          </>
        ) : (
          <InlineAlert kind="info" title="Cargando" message="Preparando configuración..." />
        )}
      </section>
    );
  }

  return (
    <>
      <style>{`@media (max-width: 640px) { .bo-main:has([data-testid="config-section"]) { padding: 0 1rem 2rem !important } .bo-install-code, .bo-install-code code { white-space: pre-wrap !important; word-break: break-all !important; overflow-x: auto !important; max-width: 100% !important } }`}</style>
    {/* Tabs are a direct child of app-layout-main (not of the 768px column) so
        they center on the main area and may be wider than the content. */}
    <div className="bo-configTabsWrap" data-mail-active={contentTab === "correo"} data-testid="config-tabs-wrap">
      <Tabs
        testId="config-tabs"
        tabs={contentTabs}
        activeId={contentTab}
        ariaLabel="Secciones de configuración"
        className="bo-tabs--reservas bo-configTabs"
        onNavigate={onNavigateContentTab}
        layoutId="boContentTabIndicator"
      />
    </div>
    <section aria-label="Configuración" className={`w-full mx-auto max-sm:mx-0 max-sm:px-0 ${contentTab === "correo" ? "mail-settings-section" : "max-w-3xl"}`} data-testid="config-section">

      <AnimatePresence mode="wait">
        <motion.div
          key={contentTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="bo-stack"
        >
          {contentTab === "correo" ? (
            canManageMail && restaurantId > 0 ? (
              <EmailProviderConfig key={restaurantId} restaurantId={restaurantId} onBack={() => openTab("restaurante")} />
            ) : null
          ) : contentTab === "ia" ? (
            isRoot ? (
              <>
                {/* Coordination id: config_ia_accordions_v1 — each IA section
                    collapses; `embedded` hides the section's own title head so
                    the accordion trigger is the single section header. */}
                <Accordion title="IA del bot de WhatsApp" testId="config-ia-accordion-bot" defaultOpen>
                  <ConfigBotAI
                    restaurants={pageContext.bo?.session?.restaurants ?? []}
                    activeRestaurantId={pageContext.bo?.session?.activeRestaurantId ?? 0}
                    embedded
                  />
                </Accordion>
                <Accordion title="Generación de imágenes IA" testId="config-ia-accordion-image">
                  <ConfigAIImage embedded />
                </Accordion>
                <Accordion title="Plugin ChatGPT" testId="config-ia-accordion-chatgpt">
                  <ConfigChatGPTPlugin embedded />
                </Accordion>
                <Accordion title="MiniMax" testId="config-ia-accordion-minimax">
                  <ConfigMiniMax embedded />
                </Accordion>
                <Accordion title="Bot de WhatsApp" testId="config-ia-accordion-wa-bot">
                  <ConfigWhatsAppBot
                    restaurants={pageContext.bo?.session?.restaurants ?? []}
                    activeRestaurantId={pageContext.bo?.session?.activeRestaurantId ?? 0}
                    embedded
                  />
                </Accordion>
              </>
            ) : null
          ) : contentTab === "pipeline" ? (
            isRoot ? (
              <ConfigBotPipeline
                restaurants={pageContext.bo?.session?.restaurants ?? []}
                activeRestaurantId={pageContext.bo?.session?.activeRestaurantId ?? 0}
              />
            ) : null
          ) : contentTab === "cdn" ? (
            isRoot ? <ConfigBunnyStorage /> : null
          ) : contentTab === "stripe" ? (
            isRoot ? <ConfigCobrosOnline /> : null
          ) : contentTab === "resenas" ? (
            isRoot ? <ConfigGoogleReviews /> : null
          ) : contentTab === "restaurante" && defaults ? (
            <ConfigRestaurante
              defaults={defaults}
              floors={floors}
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              api={api}
              pushToast={pushToast}
              onFloorsChanged={setFloors}
              onDefaultsChanged={(patch) => setDefaults((prev) => (prev ? { ...prev, ...patch } : prev))}
              hourSplitDetailsOpen={hourSplitDetailsOpen}
              onHourSplitDetailsOpenChange={setHourSplitDetailsOpen}
            />
          ) : contentTab === "contacto" ? (
            <ConfigContacto
              initialInfo={
                restaurantInfo ?? {
                  direccion: "",
                  telefono: "",
                  managementPhone: "",
                  email: "",
                  website: "",
                  cif: "",
                  direccionFacturacion: "",
                  clasificacion: "sociedad",
                  tipoEmpresa: "sl",
                }
              }
              busy={busy}
              setBusy={setBusy}
              setError={setError}
              api={api}
              pushToast={pushToast}
            />
          ) : contentTab === "legal-pages" ? (
            <ConfigLegalPages />
          ) : (
            <BookingManager />
          )}
        </motion.div>
      </AnimatePresence>
    </section>
    </>
  );
}
