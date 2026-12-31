import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ImagePlus, Info, Plus, Trash2 } from "lucide-react";

import type { MenuSelectorItem, SpecialDateMenu, SpecialDateMenuSection, SpecialDatePaymentMethod, SpecialDateSavePayload, SpecialDateSettings } from "../../../../../api/types";
import { SPECIAL_DATE_PAYMENT_METHODS } from "../../../../../api/types";
import { createClient } from "../../../../../api/client";
import { useToasts } from "../../../../../ui/feedback/useToasts";
import { Switch } from "../../../../../ui/shadcn/Switch";
import { EuroInput } from "../../../../../ui/inputs/EuroInput";
import { InlineDateRangeCalendar } from "../../../../../ui/inputs/InlineDateRangeCalendar";
import { Select } from "../../../../../ui/inputs/Select";
import { PlusMinusCounter } from "../../../../../ui/widgets/PlusMinusCounter";
// Coordination id: menu_type_codes_v1 - menu types are numeric codes.
import { isSpecialMenuType } from "../../../../../ui/widgets/menus/menuTypeCodes";
import { FadeSeparator } from "../../../../../ui/layout/FadeSeparator";
import { emptySpecialDate } from "../hooks/useSpecialDateActivation";

type EditableMenu = SpecialDateMenu & { _key: string };

/** Backend contract: max_per_table must be >= 1 when the limit is enabled. */
const MAX_PER_TABLE_MIN = 1;

function uid(): string {
  return "m_" + Math.random().toString(36).slice(2, 9);
}

function withKeys(menus: SpecialDateMenu[]): EditableMenu[] {
  return menus.map((m) => ({ ...m, _key: uid() }));
}

// Coordination id: special_date_section_menus_v1 - "Todos iguales" also
// applies to every section of a special-type menu.
function withUnifiedAdelanto<T extends SpecialDateMenu>(m: T, amount: number): T {
  return { ...m, adelanto_amount: amount, sections: m.sections?.map((sec) => ({ ...sec, adelanto_amount: amount })) };
}

function toNumberOrNull(v: string): number | null {
  if (v === "" || v == null) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Mobile-friendly toggle row: the whole row is the tap target (>=44px), the
 * Switch stays the keyboard/AT control. Clicking the Switch stops propagation
 * so the row handler and the switch never double-toggle.
 */
function ToggleRow({
  title,
  desc,
  checked,
  onToggle,
  ariaLabel,
  testId,
  variant = "default",
}: {
  title: string;
  desc: string;
  checked: boolean;
  onToggle: (v: boolean) => void;
  ariaLabel: string;
  testId: string;
  variant?: "default" | "plain";
}) {
  const chrome =
    variant === "plain"
      ? "bg-transparent border-0 shadow-none"
      : "rounded-lg border border-(--bo-border) bg-(--bo-surface-2) active:border-(--bo-accent-border, var(--bo-border))";
  return (
    <div
      data-ui={testId}
      data-testid={testId}
      role="group"
      aria-label={title}
      className={`flex min-h-12 cursor-pointer select-none items-center justify-between gap-3 px-3 py-2 ${chrome}`}
      onClick={() => onToggle(!checked)}
    >
      <div data-slot="toggle-row-text" data-testid={`${testId}-text`}>
        <div className="text-sm font-medium" data-testid={`${testId}-title`}>{title}</div>
        <div className="text-xs text-(--bo-muted)" data-testid={`${testId}-desc`}>{desc}</div>
      </div>
      <span onClick={(e) => e.stopPropagation()}>
        <Switch checked={checked} onCheckedChange={onToggle} aria-label={ariaLabel} data-testid={`${testId}-switch`} />
      </span>
    </div>
  );
}

/**
 * Sections of a special-type menu: each section carries its own price (edited
 * in the menu editor), so the date has no menu price input. Every section has
 * a switch that enables / disables it for online booking on this date.
 * Coordination id: special_date_section_menus_v1 + special_date_section_online_v1
 */
function SpecialMenuSectionsSummary({
  rowIndex,
  menuTitle,
  sections,
  onToggleOnline,
}: {
  rowIndex: number;
  menuTitle: string;
  sections?: SpecialDateMenuSection[];
  onToggleOnline: (sectionId: number, enabled: boolean) => void;
}) {
  const tid = `special-date-menu-row-${rowIndex}-sections`;
  const onlineCount = (sections ?? []).filter((sec) => sec.online_enabled !== false).length;
  return (
    <div className="grid gap-1" data-testid={tid}>
      <div className="flex items-center justify-between gap-3 text-xs text-(--bo-muted)" data-testid={`${tid}-label`}>
        <span>Menú especial: precio por sección</span>
        <span>Reserva online</span>
      </div>
      {!sections ? (
        <div className="text-xs text-(--bo-muted)" data-testid={`${tid}-loading`}>Cargando secciones…</div>
      ) : sections.length === 0 ? (
        <div className="text-xs text-(--bo-muted)" data-testid={`${tid}-empty`}>Este menú especial no tiene secciones todavía.</div>
      ) : (
        <ul className="grid gap-1" data-testid={`${tid}-list`}>
          {sections.map((sec) => {
            const enabled = sec.online_enabled !== false;
            const label = sec.title || `Sección ${sec.position + 1}`;
            return (
              <li
                key={sec.id}
                className="flex min-h-11 items-center justify-between gap-3 text-sm"
                data-state={enabled ? "on" : "off"}
                data-testid={`${tid}-item-${sec.id}`}
              >
                <span className={`min-w-0 truncate transition-opacity duration-150${enabled ? "" : " opacity-60"}`} data-testid={`${tid}-item-${sec.id}-title`}>
                  {label}
                  {enabled ? null : (
                    <span className="ml-2 text-xs text-(--bo-muted)" data-testid={`${tid}-item-${sec.id}-offline`}>No disponible online</span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="tabular-nums text-(--bo-muted)" data-testid={`${tid}-item-${sec.id}-price`}>
                    {sec.price != null ? `${sec.price.toFixed(2)} € / persona` : "Sin precio"}
                  </span>
                  <Switch
                    checked={enabled}
                    onCheckedChange={(v) => onToggleOnline(sec.id, v)}
                    aria-label={`${enabled ? "Desactivar" : "Activar"} ${menuTitle} · ${label} para reservas online`}
                    data-testid={`${tid}-item-${sec.id}-online-switch`}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {sections && sections.length > 0 && onlineCount === 0 ? (
        <div className="text-xs text-(--bo-muted)" data-testid={`${tid}-all-offline`}>
          Ninguna sección está disponible online: este menú no se mostrará en la reserva online.
        </div>
      ) : null}
    </div>
  );
}

/** Vertical-stack label + full-width control. */
function Field({
  label,
  testId,
  children,
}: {
  label: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5" data-testid={testId}>
      <label className="bo-label text-left" data-testid={`${testId}-label`}>{label}</label>
      {children}
    </div>
  );
}

/** Compact payment-method chip with a checkmark when selected. */
function PaymentChip({
  value,
  label,
  selected,
  onClick,
}: {
  value: SpecialDatePaymentMethod;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onClick}
      className={`bo-chip inline-flex h-8 items-center gap-1.5 px-3 text-xs transition-transform duration-150 active:scale-[0.96]${selected ? " is-on" : ""}`}
      data-testid={`special-date-payment-method-${value}`}
    >
      {selected ? <Check size={14} strokeWidth={2} aria-hidden="true" /> : null}
      <span>{label}</span>
    </button>
  );
}

export interface SpecialDateFormProps {
  date: string;
  initial: SpecialDateSettings | null;
  availableMenus: MenuSelectorItem[];
  onSaved?: (settings: SpecialDateSettings) => void;
}

export function SpecialDateForm({ date, initial, availableMenus, onSaved }: SpecialDateFormProps) {
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const { pushToast } = useToasts();

  const [draft, setDraft] = useState<SpecialDateSettings>(() => initial ?? emptySpecialDate(date));
  const [editableMenus, setEditableMenus] = useState<EditableMenu[]>(() => withKeys(initial?.menus ?? []));

  // The adelanto is charged per menu, so the whole adelanto block has nothing
  // to act on until a menu exists. Derived from the live editable rows (not
  // `initial`) so adding or removing a menu flips the fallback immediately.
  const hasNoMenus = editableMenus.length === 0;
  const [saving, setSaving] = useState(false);
  const [maxPerTableDraft, setMaxPerTableDraft] = useState<string>(() =>
    initial?.max_per_table_enabled && initial?.max_per_table != null ? String(initial.max_per_table) : "",
  );
  const [unifiedAmountDraft, setUnifiedAmountDraft] = useState<string>(() =>
    initial?.adelanto_unified && initial?.adelanto_unified_amount != null ? String(initial?.adelanto_unified_amount) : "",
  );

  useEffect(() => {
    setDraft(initial ?? emptySpecialDate(date));
    setEditableMenus(withKeys(initial?.menus ?? []));
    setMaxPerTableDraft(initial?.max_per_table_enabled && initial?.max_per_table != null ? String(initial.max_per_table) : "");
    setUnifiedAmountDraft(initial?.adelanto_unified && initial?.adelanto_unified_amount != null ? String(initial?.adelanto_unified_amount) : "");
  }, [initial, date]);

  const patch = useCallback((p: Partial<SpecialDateSettings>) => {
    setDraft((prev: SpecialDateSettings) => ({ ...prev, ...p }));
  }, []);

  // Turning the limit on must seed a usable value. The backend rejects
  // max_per_table < 1 (and a null value while enabled), so leaving the draft
  // empty rendered the counter at 0 and made "Guardar" fail.
  const handleMaxPerTableToggle = useCallback(
    (checked: boolean) => {
      if (!checked) {
        patch({ max_per_table_enabled: false });
        return;
      }
      const current = toNumberOrNull(maxPerTableDraft);
      const seeded = current != null && current >= MAX_PER_TABLE_MIN ? Math.trunc(current) : MAX_PER_TABLE_MIN;
      setMaxPerTableDraft(String(seeded));
      patch({ max_per_table_enabled: true, max_per_table: seeded });
    },
    [maxPerTableDraft, patch],
  );
  // Never below the floor, even if the draft is empty or malformed.
  const maxPerTableValue = Math.max(MAX_PER_TABLE_MIN, toNumberOrNull(maxPerTableDraft) ?? MAX_PER_TABLE_MIN);

  // Coordination id: mobility_issues_v1
  const handleMobilityToggle = useCallback(
    (checked: boolean) => patch({ mobility_enabled: checked }),
    [patch],
  );

  // Coordination id: reservation_self_modification_v1
  const handleCustomerModificationToggle = useCallback(
    (checked: boolean) => patch({ allow_customer_modification: checked }),
    [patch],
  );

  // Coordination id: guest_count_flags_v1
  const handleAskAdultsToggle = useCallback((checked: boolean) => patch({ ask_adults: checked }), [patch]);
  const handleAskHighChairsToggle = useCallback((checked: boolean) => patch({ ask_high_chairs: checked }), [patch]);
  const handleAskBabyStrollersToggle = useCallback((checked: boolean) => patch({ ask_baby_strollers: checked }), [patch]);

  // Coordination id: special_date_whatsapp_only_v1
  const handleWhatsAppOnlyToggle = useCallback((checked: boolean) => patch({ whatsapp_only: checked }), [patch]);

  const handlePrereservaToggle = useCallback(
    (checked: boolean) => {
      patch({
        prereserva_enabled: checked,
        requires_adelanto: checked ? draft.requires_adelanto : false,
        adelanto_payment_methods: checked ? draft.adelanto_payment_methods : [],
      });
    },
    [patch, draft.requires_adelanto, draft.adelanto_payment_methods],
  );
  const handleRequiresAdelantoToggle = useCallback(
    (checked: boolean) => patch({ requires_adelanto: checked }),
    [patch],
  );
  const togglePaymentMethod = useCallback(
    (method: SpecialDatePaymentMethod) => {
      const cur = draft.adelanto_payment_methods;
      // Coordination id: stripe_prereserva_adelanto_v1 - Stripe is exclusive:
      // picking it drops the others, picking another drops Stripe.
      const next = cur.includes(method)
        ? cur.filter((m: SpecialDatePaymentMethod) => m !== method)
        : method === "stripe"
          ? ["stripe" as SpecialDatePaymentMethod]
          : [...cur.filter((m: SpecialDatePaymentMethod) => m !== "stripe"), method];
      patch({ adelanto_payment_methods: next });
    },
    [draft.adelanto_payment_methods, patch],
  );
  const handleAdelantoUnifiedToggle = useCallback(
    (checked: boolean) => {
      patch({
        adelanto_unified: checked,
        menus: checked
          ? editableMenus.map((m) => withUnifiedAdelanto(m, toNumberOrNull(unifiedAmountDraft) ?? m.adelanto_amount ?? 0))
          : editableMenus.map((m) => ({ ...m })),
      });
    },
    [editableMenus, patch, unifiedAmountDraft],
  );
  const handleUnifiedAmountCommit = useCallback(() => {
    const n = toNumberOrNull(unifiedAmountDraft);
    const safe = n != null && n >= 0 ? n : 0;
    patch({ adelanto_unified_amount: safe, menus: editableMenus.map((m) => withUnifiedAdelanto(m, safe)) });
    setUnifiedAmountDraft(String(safe));
  }, [editableMenus, patch, unifiedAmountDraft]);

  const [addingMenu, setAddingMenu] = React.useState(false);
  // Stable ref so the onClick prop identity doesn't churn across re-renders
  // (avoids duplicate invocations when the button prop swap is briefly stacked).
  const addMenuRowRef = React.useRef<() => void>(() => undefined);
  const addMenuRow = useCallback(() => {
    if (addingMenu) return;
    setAddingMenu(true);
    setEditableMenus((prev) => {
      const usedIds = new Set(prev.map((m) => m.menu_id).filter((v): v is number => typeof v === "number"));
      const nextAvailable = availableMenus.find((am) => !usedIds.has(am.id)) ?? availableMenus[0];
      return [
        ...prev,
        {
          _key: uid(),
          menu_id: nextAvailable?.id ?? null,
          custom_title: null,
          custom_image_url: null,
          adelanto_amount: draft.adelanto_unified ? toNumberOrNull(unifiedAmountDraft) ?? 0 : null,
          position: prev.length,
        },
      ];
    });
    setTimeout(() => setAddingMenu(false), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addingMenu, availableMenus, draft.adelanto_unified, unifiedAmountDraft]);
  addMenuRowRef.current = addMenuRow;

  const removeMenuRow = useCallback((key: string) => {
    setEditableMenus((prev) => prev.filter((m) => m._key !== key));
  }, []);

  const updateMenuRow = useCallback((key: string, patchRow: Partial<EditableMenu>) => {
    setEditableMenus((prev) => prev.map((m) => (m._key === key ? { ...m, ...patchRow } : m)));
  }, []);

  // Coordination id: special_date_section_menus_v1 - a special-type menu is
  // priced per image section, so it has no menu price input and its adelanto
  // is set per section. Sections come with the saved date (GET) or are
  // fetched when the operator picks the menu.
  const isSpecialMenuId = useCallback(
    (menuId: number | null | undefined) => menuId != null && isSpecialMenuType(availableMenus.find((am) => am.id === menuId)?.menu_type),
    [availableMenus],
  );

  useEffect(() => {
    const missing = editableMenus.filter((m) => isSpecialMenuId(m.menu_id) && !m.sections);
    if (missing.length === 0) return;
    let cancelled = false;
    for (const row of missing) {
      void api.menus.gruposV2.listSpecialSections(Number(row.menu_id)).then((res) => {
        if (cancelled || !res.success) return;
        const sections: SpecialDateMenuSection[] = res.sections.map((sec) => ({
          id: sec.id, title: sec.title, price: sec.price ?? null, adelanto_amount: null, position: sec.position, online_enabled: true,
        }));
        setEditableMenus((prev) => prev.map((m) => (m._key === row._key && m.menu_id === row.menu_id ? { ...m, sections } : m)));
        console.log("[checkpoint] special_date_menu_sections_loaded", `menu=${row.menu_id}`, `sections=${sections.length}`);
      });
    }
    return () => { cancelled = true; };
  }, [api, editableMenus, isSpecialMenuId]);

  const updateSectionAdelanto = useCallback((key: string, sectionId: number, amount: number | null) => {
    setEditableMenus((prev) => prev.map((m) => (m._key !== key ? m : {
      ...m,
      sections: (m.sections ?? []).map((sec) => (sec.id === sectionId ? { ...sec, adelanto_amount: amount } : sec)),
    })));
  }, []);

  // Coordination id: special_date_section_online_v1
  const updateSectionOnline = useCallback((key: string, sectionId: number, enabled: boolean) => {
    setEditableMenus((prev) => prev.map((m) => (m._key !== key ? m : {
      ...m,
      sections: (m.sections ?? []).map((sec) => (sec.id === sectionId ? { ...sec, online_enabled: enabled } : sec)),
    })));
  }, []);

  // Row key whose custom image is uploading (coordination id: special_date_menu_image_v1)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const uploadCustomImage = useCallback(
    async (key: string, file: File) => {
      setUploadingKey(key);
      try {
        const res = await api.config.uploadSpecialDateMenuImage(file);
        if (!res.success) {
          pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo subir la imagen" });
          return;
        }
        updateMenuRow(key, { custom_image_url: (res as { url?: string }).url ?? null });
        pushToast({ kind: "success", title: "Imagen subida", message: "Imagen del menú personalizada guardada" });
      } catch (e) {
        pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo subir la imagen" });
      } finally {
        setUploadingKey((cur) => (cur === key ? null : cur));
      }
    },
    [api, pushToast, updateMenuRow],
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    const payload: SpecialDateSavePayload = {
      ...draft,
      date,
      menus: editableMenus.map((m, idx) => ({
        id: m.id ?? null,
        menu_id: m.menu_id ?? null,
        custom_title: m.custom_title ?? null,
        custom_image_url: m.custom_image_url ?? null,
        adelanto_amount: m.adelanto_amount ?? null,
        price: isSpecialMenuId(m.menu_id) ? null : m.price ?? null,
        // Coordination id: special_menu_completo_v1 - explicit boolean so the
        // backend can unset it; custom menus (no menu_id) skip the field.
        completo: m.menu_id != null ? m.completo === true : undefined,
        position: idx,
        // Coordination id: special_date_section_menus_v1
        // (lean shape: the endpoint rejects unknown fields)
        sections: isSpecialMenuId(m.menu_id)
          ? (m.sections ?? []).map((sec) => ({ section_id: sec.id, adelanto_amount: sec.adelanto_amount, online_enabled: sec.online_enabled !== false }))
          : undefined,
      })),
    };
    try {
      const res = await api.config.saveSpecialDate(payload);
      if (!res.success) {
        pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo guardar la configuración" });
        return;
      }
      // The POST endpoint only returns { success, date } — it does NOT
      // echo the saved settings. Re-fetch via getSpecialDate so the form
      // reflects the real DB row. Without this, the optimistic local
      // `setDraft(res.special_date)` set `draft` to undefined and the next
      // render crashed with "Cannot read properties of undefined
      // (reading 'requires_adelanto')", breaking the whole UI.
      const fresh = await api.config.getSpecialDate(date);
      if (fresh.success) {
        const saved = (fresh as { special_date: SpecialDateSettings | null }).special_date;
        if (saved) {
          setDraft(saved);
          setEditableMenus(withKeys(saved.menus ?? []));
          onSaved?.(saved);
        }
      }
      pushToast({ kind: "success", title: "Guardado", message: "Reservas especiales actualizadas" });
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar la configuración" });
    } finally {
      setSaving(false);
    }
  }, [api, date, draft, editableMenus, onSaved, pushToast]);

  return (
    <section
      data-ui="special-date-form"
      data-testid="special-date-form-section"
      aria-label="Reservas especiales"
    >
      <div
        data-ui="special-date-form-card"
        data-testid="special-date-form-card"
        className="bo-panel relative mx-auto w-full max-w-[768px]"
      >
        <div data-slot="panel-head" className="bo-panelHead" data-testid="special-date-form-head">
          <div data-role="title" className="bo-panelTitle" data-testid="special-date-form-title">
            Reservas especiales · {date}
          </div>
          <div data-role="meta" className="bo-panelMeta" data-testid="special-date-form-meta">
            Fecha especial activa
          </div>
        </div>

        {/* Form body — holds every field and, as its last child, the save
            row. The save bar is not sticky any more, so the bottom padding
            here is just breathing room under the save button. */}
        <div
          data-slot="panel-body"
          className="bo-panelBody grid gap-5 pb-6"
          data-testid="special-date-form-body"
        >
          {/* #1 Title + Description — labels above, full width */}
          <Field label="Título" testId="special-date-title-field">
            <input
              className="bo-input w-full"
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder="Ej: Cena de gala"
              data-testid="special-date-title-input"
            />
          </Field>

          <FadeSeparator testId="special-date-sep-title-description" />

          <Field label="Descripción" testId="special-date-description-field">
            <textarea
              className="bo-input w-full"
              rows={3}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
              placeholder="Detalles visibles para el cliente"
              data-testid="special-date-description-input"
            />
          </Field>

          <FadeSeparator testId="special-date-sep-description-notice" />

          {/* Notificación personalizada - warn notice the guest sees on step 2
              of the online special-date booking. Coordination id:
              special_date_custom_notice_v1 */}
          <div className="grid gap-1.5" data-ui="special-date-custom-notice" data-testid="special-date-custom-notice-field">
            <label htmlFor="special-date-custom-notice-input" className="bo-label text-left" data-testid="special-date-custom-notice-field-label">
              Notificación personalizada
            </label>
            <div className="text-xs text-(--bo-muted)" data-testid="special-date-custom-notice-hint">
              Se muestra como aviso en el paso 2 de la reserva online de esta fecha. Déjalo vacío para no mostrar nada.
            </div>
            <textarea
              id="special-date-custom-notice-input"
              className="bo-input w-full"
              style={{ fontSize: 16 }}
              rows={4}
              value={draft.custom_notice ?? ""}
              onChange={(e) => patch({ custom_notice: e.target.value })}
              placeholder="Ej: Este día el aparcamiento estará cerrado. Os recomendamos venir con antelación."
              data-testid="special-date-custom-notice-input"
            />
          </div>

          <FadeSeparator testId="special-date-sep-description-menus" />

          {/* #2 Menus — moved above prereserva. Each row is its own card with a
              soft border and a full-width Select that excludes already-chosen
              catalogue menus. */}
          <div data-ui="special-date-menus" data-testid="special-date-menus-section">
            <div className="bo-label mb-1.5 text-left" data-testid="special-date-menus-label">
              Menús de la fecha especial
            </div>
            <div
              className="flex flex-col gap-2"
              data-slot="menusList"
              data-testid="special-date-menus-list"
            >
              {editableMenus.map((m, idx) => {
                const isCustom = !m.menu_id;
                const usedIds = new Set(
                  editableMenus.map((x) => x.menu_id).filter((v): v is number => typeof v === "number"),
                );
                const menuOptions = [
                  { value: "__custom__", label: "Personalizado (título + imagen)" },
                  ...availableMenus
                    .filter((am) => !usedIds.has(am.id) || am.id === m.menu_id)
                    .map((am) => ({ value: String(am.id), label: am.menu_title })),
                ];
                const selectedLabel = isCustom
                  ? "Personalizado (título + imagen)"
                  : availableMenus.find((am) => am.id === m.menu_id)?.menu_title ?? "Selecciona menú";
                return (
                  <div
                    key={m._key}
                    data-testid={`special-date-menu-row-${idx + 1}`}
                    className="grid gap-2.5 rounded-lg bg-transparent p-3 outline outline-1 outline-bo-border"
                  >
                    <div
                      className="flex items-center justify-between gap-2"
                      data-testid={`special-date-menu-row-${idx + 1}-head`}
                    >
                      <div className="text-sm font-medium" data-testid={`special-date-menu-row-${idx + 1}-index`}>
                        Menú {idx + 1}
                      </div>
                      <button
                        type="button"
                        className="bo-btn bo-btn--ghost bo-btn--icon"
                        onClick={() => removeMenuRow(m._key)}
                        aria-label={`Eliminar menú ${idx + 1}`}
                        data-testid={`special-date-menu-row-${idx + 1}-delete`}
                      >
                        <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </div>

                    <div data-slot={`menuSource-${idx}`}>
                      <div
                        className="text-xs text-(--bo-muted)"
                        data-testid={`special-date-menu-row-${idx + 1}-source-label`}
                      >
                        Menú del catálogo
                      </div>
                      <div className="mt-1 w-full" data-testid={`special-date-menu-row-${idx + 1}-source-select`}>
                        <Select
                          value={m.menu_id != null ? String(m.menu_id) : "__custom__"}
                          onChange={(v) => {
                            if (v === "__custom__") updateMenuRow(m._key, { menu_id: null });
                            else updateMenuRow(m._key, { menu_id: Number(v), custom_title: null, custom_image_url: null, sections: undefined, price: null });
                          }}
                          options={menuOptions}
                          placeholder={selectedLabel}
                          className="w-full"
                          ariaLabel={`Menú del catálogo para la fila ${idx + 1}`}
                        />
                      </div>
                    </div>

                    {isCustom ? (
                      <>
                        <div data-slot={`menuCustom-${idx}`}>
                          <div
                            className="text-xs text-(--bo-muted)"
                            data-testid={`special-date-menu-row-${idx + 1}-custom-title-label`}
                          >
                            Título personalizado
                          </div>
                          <input
                            className="bo-input mt-1 w-full"
                            value={m.custom_title ?? ""}
                            onChange={(e) => updateMenuRow(m._key, { custom_title: e.target.value })}
                            placeholder="Ej: Menú infantil"
                            data-testid={`special-date-menu-row-${idx + 1}-custom-title-input`}
                          />
                        </div>
                        <div
                          className="grid justify-items-center gap-2"
                          data-slot={`menuCustomImage-${idx}`}
                          data-testid={`special-date-menu-row-${idx + 1}-custom-image`}
                        >
                          <div
                            className="text-xs text-bo-muted"
                            data-testid={`special-date-menu-row-${idx + 1}-custom-image-heading`}
                          >
                            Imagen
                          </div>
                          {uploadingKey === m._key ? (
                            <div
                              className="flex h-32 w-32 flex-col items-center justify-center gap-2 rounded border border-dashed border-bo-border text-bo-muted"
                              data-testid={`special-date-menu-row-${idx + 1}-custom-image-uploading`}
                            >
                              <span
                                className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
                                data-testid={`special-date-menu-row-${idx + 1}-custom-image-spinner`}
                              />
                              <span
                                className="text-xs"
                                data-testid={`special-date-menu-row-${idx + 1}-custom-image-uploading-text`}
                              >
                                Subiendo...
                              </span>
                            </div>
                          ) : m.custom_image_url ? (
                            <img
                              src={m.custom_image_url}
                              alt={m.custom_title || "Menú personalizado"}
                              className="h-32 w-32 rounded border border-bo-border object-cover"
                              data-testid={`special-date-menu-row-${idx + 1}-custom-image-preview`}
                            />
                          ) : (
                            <div
                              className="flex h-32 w-32 items-center justify-center rounded border border-dashed border-bo-border text-bo-muted"
                              data-testid={`special-date-menu-row-${idx + 1}-custom-image-empty`}
                            >
                              <ImagePlus size={28} strokeWidth={1.8} aria-hidden="true" />
                            </div>
                          )}
                          <label className="bo-btn bo-btn--ghost w-fit" data-testid={`special-date-menu-row-${idx + 1}-custom-image-label`}>
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void uploadCustomImage(m._key, f);
                              }}
                              data-testid={`special-date-menu-row-${idx + 1}-custom-image-input`}
                            />
                            Añadir imagen
                          </label>
                        </div>
                      </>
                    ) : null}

                    {/* Variable price per menu — used for total / adelanto
                        calculations in the booking wizard. Defaults to the
                        catalogue price when menu_id is set. Special-type menus
                        are priced per section instead (special_date_section_menus_v1). */}
                    {isSpecialMenuId(m.menu_id) ? (
                      <SpecialMenuSectionsSummary
                        rowIndex={idx + 1}
                        menuTitle={selectedLabel}
                        sections={m.sections}
                        onToggleOnline={(sectionId, enabled) => updateSectionOnline(m._key, sectionId, enabled)}
                      />
                    ) : (
                      <div
                        className="grid gap-1"
                        data-testid={`special-date-menu-row-${idx + 1}-price-field`}
                      >
                        <div
                          className="text-xs text-(--bo-muted)"
                          data-testid={`special-date-menu-row-${idx + 1}-price-label`}
                        >
                          Precio del menú (€ / persona)
                        </div>
                        <EuroInput
                          min={0}
                          step={0.5}
                          value={m.price != null ? String(m.price) : ""}
                          onChange={(e) =>
                            updateMenuRow(m._key, { price: toNumberOrNull(e.target.value) })
                          }
                          placeholder="0.00"
                          data-testid={`special-date-menu-row-${idx + 1}-price-input`}
                        />
                      </div>
                    )}
                    {/* Coordination id: special_menu_completo_v1 - flags the
                        catalogue menu as COMPLETO; the public site renders a
                        red ribbon (menu page, home card, burger nav). Only
                        catalogue menus: custom rows have no public page. */}
                    {!isCustom ? (
                      <ToggleRow
                        title="COMPLETO"
                        desc={
                          isSpecialMenuId(m.menu_id)
                            ? "Muestra una banda roja en la web y cierra las reservas nuevas de este menú"
                            : "Marca el menú como completo y muestra una banda roja en la web"
                        }
                        checked={m.completo === true}
                        onToggle={(v) => updateMenuRow(m._key, { completo: v })}
                        ariaLabel={`Marcar ${selectedLabel} como completo`}
                        testId={`special-date-menu-row-${idx + 1}-completo-row`}
                        variant="plain"
                      />
                    ) : null}
                  </div>
                );
              })}
              <button
                type="button"
                className="bo-btn bo-btn--ghost flex w-fit items-center justify-center gap-2 disabled:opacity-50"
                onClick={() => addMenuRowRef.current()}
                disabled={addingMenu}
                data-testid="special-date-menus-add-btn"
              >
                <Plus size={16} strokeWidth={1.8} aria-hidden="true" />
                Añadir menú
              </button>
            </div>
          </div>

          <FadeSeparator testId="special-date-sep-menus-prereserva" />

          {/* Coordination id: special_date_whatsapp_only_v1 - the public
              wizard shows a WhatsApp notice instead of time / party. */}
          <ToggleRow
            title="Reservas solo por WhatsApp"
            desc="La web no permite reservar ni prereservar este día: muestra un aviso con el WhatsApp del restaurante"
            checked={draft.whatsapp_only === true}
            onToggle={handleWhatsAppOnlyToggle}
            ariaLabel="Reservas solo por WhatsApp"
            testId="special-date-whatsapp-only-row"
          />

          {/* #3 Prereserva toggle */}
          <ToggleRow
            title="Prereserva"
            desc="Activa el modo prereserva para este día"
            checked={draft.prereserva_enabled}
            onToggle={handlePrereservaToggle}
            ariaLabel="Activar prereserva"
            testId="special-date-prereserva-row"
          />

          <AnimatePresence>
            {draft.prereserva_enabled ? (
              <motion.div
                key="special-date-prereserva-body"
                data-slot="special-date-prereserva-body"
                data-testid="special-date-prereserva-body"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                style={{ display: "grid", gap: 14 }}
              >
                {/* Requires adelanto */}
                <ToggleRow
                  title="Requiere adelanto"
                  desc="El cliente debe pagar un adelanto para confirmar"
                  checked={draft.requires_adelanto}
                  onToggle={handleRequiresAdelantoToggle}
                  ariaLabel="Activar adelanto"
                  testId="special-date-requires-adelanto-row"
                />

                <AnimatePresence>
                  {draft.requires_adelanto ? (
                    <motion.div
                      key="special-date-adelanto-body"
                      data-slot="special-date-adelanto-body"
                      data-testid="special-date-adelanto-body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ display: "grid", gap: 14 }}
                    >
                      {hasNoMenus ? (
                        /* An adelanto is always charged per menu, so every
                           control in here (payment methods, unified amount,
                           per-menu amounts) is meaningless until at least one
                           menu exists. Show the reason instead of inputs that
                           cannot be applied to anything. */
                        <div
                          className="rounded-lg border border-dashed border-[color:var(--bo-border)] bg-[var(--bo-surface-2)] px-4 py-5 text-center"
                          data-ui="special-date-adelanto-empty"
                          data-testid="special-date-adelanto-empty"
                        >
                          <Info
                            size={18}
                            strokeWidth={1.8}
                            className="mx-auto mb-2 text-[color:var(--bo-card-ink-2)]"
                            aria-hidden="true"
                            data-testid="special-date-adelanto-empty-icon"
                          />
                          <p
                            className="text-sm font-medium text-[color:var(--bo-text)]"
                            data-testid="special-date-adelanto-empty-title"
                          >
                            Añade un menú primero
                          </p>
                          <p
                            className="mt-1 text-xs text-[color:var(--bo-card-ink-2)]"
                            data-testid="special-date-adelanto-empty-desc"
                          >
                            El adelanto se cobra por menú. Añade al menos un menú en
                            “Menús de la fecha especial” para configurarlo.
                          </p>
                        </div>
                      ) : (
                      <>
                      {/* Payment methods — extra top margin, compact chips with tick. */}
                      <div data-ui="special-date-payment-methods-field" data-testid="special-date-payment-methods-field">
                        <div
                          className="bo-label mb-3 text-left"
                          data-testid="special-date-payment-methods-label"
                        >
                          Métodos de pago aceptados
                        </div>
                        <div
                          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
                          data-slot="paymentMethodsChips"
                          data-testid="special-date-payment-methods-chips"
                        >
                          {SPECIAL_DATE_PAYMENT_METHODS.map((m) => (
                            <PaymentChip
                              key={m.value}
                              value={m.value}
                              label={m.label}
                              selected={draft.adelanto_payment_methods.includes(m.value)}
                              onClick={() => togglePaymentMethod(m.value)}
                            />
                          ))}
                        </div>
                        {draft.adelanto_payment_methods.includes("stripe") ? (
                          <p className="mt-2 text-xs text-(--bo-muted)" data-testid="special-date-payment-methods-stripe-hint">
                            Con Stripe el cliente paga el adelanto online al terminar la prereserva, y la prereserva solo se registra cuando el pago se completa. Actívalo en Configuración → Cobros online.
                          </p>
                        ) : null}
                      </div>

                      {/* Per-menu adelanto amounts: the "lista de menús +
                          adelanto amount" the unified toggle sits below. */}
                      {!draft.adelanto_unified && editableMenus.length > 0 ? (
                        <div data-ui="special-date-per-menu-amounts" data-testid="special-date-per-menu-amounts">
                          <div
                            className="bo-label mb-1.5 text-left"
                            data-testid="special-date-per-menu-amounts-label"
                          >
                            Adelanto por menú
                          </div>
                          <div
                            className="flex flex-col gap-2"
                            data-slot="perMenuAmountsList"
                            data-testid="special-date-per-menu-amounts-list"
                          >
                            {editableMenus.flatMap((m) => {
                              // Coordination id: special_date_section_menus_v1
                              if (isSpecialMenuId(m.menu_id)) {
                                const menuTitle = availableMenus.find((am) => am.id === m.menu_id)?.menu_title ?? "Menú especial";
                                return (m.sections ?? []).map((sec) => (
                                  <div
                                    key={`${m._key}-${sec.id}`}
                                    className="flex items-center justify-between gap-3 rounded-lg border border-bo-border bg-bo-surface-2 px-3 py-2"
                                    data-testid={`special-date-per-section-amount-row-${m._key}-${sec.id}`}
                                  >
                                    <div className="text-sm" data-testid={`special-date-per-section-amount-row-${m._key}-${sec.id}-label`}>
                                      {menuTitle} · {sec.title || `Sección ${sec.position + 1}`}
                                      {sec.online_enabled === false ? (
                                        <div className="text-xs text-(--bo-muted)" data-testid={`special-date-per-section-amount-row-${m._key}-${sec.id}-offline`}>
                                          No disponible online: no se cobra en la reserva online
                                        </div>
                                      ) : null}
                                    </div>
                                    <EuroInput
                                      wrapperStyle={{ maxWidth: 120 }}
                                      min={0}
                                      step={0.5}
                                      value={sec.adelanto_amount != null ? String(sec.adelanto_amount) : ""}
                                      onChange={(e) => updateSectionAdelanto(m._key, sec.id, toNumberOrNull(e.target.value))}
                                      placeholder="0.00"
                                      data-testid={`special-date-per-section-amount-row-${m._key}-${sec.id}-input`}
                                    />
                                  </div>
                                ));
                              }
                              const label =
                                m.custom_title ||
                                availableMenus.find((am) => am.id === m.menu_id)?.menu_title ||
                                `Menú ${m._key.slice(-4)}`;
                              return (
                                <div
                                  key={m._key}
                                  className="flex items-center justify-between gap-3 rounded-lg border border-bo-border bg-bo-surface-2 px-3 py-2"
                                  data-testid={`special-date-per-menu-amount-row-${m._key}`}
                                >
                                  <div
                                    className="text-sm"
                                    data-testid={`special-date-per-menu-amount-row-${m._key}-label`}
                                  >
                                    {label}
                                  </div>
                                  <EuroInput
                                    wrapperStyle={{ maxWidth: 120 }}
                                    min={0}
                                    step={0.5}
                                    value={m.adelanto_amount != null ? String(m.adelanto_amount) : ""}
                                    onChange={(e) =>
                                      updateMenuRow(m._key, { adelanto_amount: toNumberOrNull(e.target.value) })
                                    }
                                    placeholder="0.00"
                                    data-testid={`special-date-per-menu-amount-row-${m._key}-input`}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      {/* Adelanto unified toggle — only meaningful with more
                          than one menu, and always below the per-menu list. */}
                      {editableMenus.length > 1 ? (
                        <ToggleRow
                          title="Todos iguales"
                          desc="Aplica el mismo adelanto por persona a todos los menús"
                          checked={draft.adelanto_unified}
                          onToggle={handleAdelantoUnifiedToggle}
                          ariaLabel="Unificar adelanto"
                          testId="special-date-adelanto-unified-row"
                        />
                      ) : null}

                      {draft.adelanto_unified ? (
                        <Field label="Adelanto por persona (€)" testId="special-date-unified-amount-field">
                          <EuroInput
                            min={0}
                            step={0.5}
                            value={unifiedAmountDraft}
                            onChange={(e) => setUnifiedAmountDraft(e.target.value)}
                            onBlur={handleUnifiedAmountCommit}
                            placeholder="0.00"
                            data-testid="special-date-unified-amount-input"
                          />
                        </Field>
                      ) : null}
                      </>
                      )}

                      {/* Prereserva window — one centred range calendar instead
                          of two date pickers, reusing the shared
                          InlineDateRangeCalendar (coordination id: prereserva_window_v1). */}
                      <div data-ui="special-date-prereserva-window" data-testid="special-date-prereserva-window">
                        <div
                          className="bo-label mb-1.5 text-left"
                          data-testid="special-date-prereserva-window-label"
                        >
                          Ventana de prereserva
                        </div>
                        <div
                          className="flex justify-center"
                          data-slot="prereservaWindowRow"
                          data-testid="special-date-prereserva-window-row"
                        >
                          <InlineDateRangeCalendar
                            from={draft.prereserva_starts_on ?? ""}
                            to={draft.prereserva_ends_on ?? ""}
                            onChange={({ from, to }) =>
                              patch({ prereserva_starts_on: from || null, prereserva_ends_on: to || null })
                            }
                          />
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <FadeSeparator testId="special-date-sep-prereserva-maxpertable" />

          {/* Max per table (kept at the end of the active group). */}
          <ToggleRow
            title="Máximo por mesa"
            desc="Limita el número de comensales por reserva para esta fecha"
            checked={draft.max_per_table_enabled}
            onToggle={handleMaxPerTableToggle}
            ariaLabel="Activar máximo por mesa"
            testId="special-date-max-per-table-row"
            variant="plain"
          />

          <AnimatePresence>
            {draft.max_per_table_enabled ? (
              <motion.div
                key="special-date-max-per-table-body"
                data-slot="special-date-max-per-table-body"
                data-testid="special-date-max-per-table-body"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex justify-center rounded-none border-0 bg-transparent shadow-none"
              >
                <PlusMinusCounter
                  variant="counter"
                  label="Máximo por mesa"
                  value={maxPerTableValue}
                  canDecrease={maxPerTableValue > MAX_PER_TABLE_MIN}
                  onDecrease={() => {
                    const next = Math.max(MAX_PER_TABLE_MIN, maxPerTableValue - 1);
                    setMaxPerTableDraft(String(next));
                    patch({ max_per_table: next });
                  }}
                  onIncrease={() => {
                    const next = maxPerTableValue + 1;
                    setMaxPerTableDraft(String(next));
                    patch({ max_per_table: next });
                  }}
                  helperText={`Mínimo ${MAX_PER_TABLE_MIN}`}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
          <FadeSeparator testId="special-date-sep-maxpertable-mobility" />

          {/* Movilidad — asks the guest about mobility issues so the floor
              can avoid seating them upstairs when there is no lift.
              Coordination id: mobility_issues_v1 */}
          <ToggleRow
            title="Problemas de movilidad"
            desc="Preguntar si hay personas con problemas de movilidad, para poder ubicar mejor la reserva si el restaurante tiene una primera planta sin ascensor"
            checked={draft.mobility_enabled}
            onToggle={handleMobilityToggle}
            ariaLabel="Activar pregunta de problemas de movilidad"
            testId="special-date-mobility-row"
          />

          <FadeSeparator testId="special-date-sep-mobility-selfmodify" />

          {/* Modificacion por el cliente — lets the guest fix a duplicate
              booking on this date instead of creating a new one.
              Coordination id: reservation_self_modification_v1 */}
          <ToggleRow
            title="Permitir modificacion por el cliente"
            desc="El cliente podrá modificar online su reserva si ya existe una para este día"
            checked={draft.allow_customer_modification}
            onToggle={handleCustomerModificationToggle}
            ariaLabel="Permitir que el cliente modifique su reserva en esta fecha"
            testId="special-date-allow-customer-modification-row"
          />

          <FadeSeparator testId="special-date-sep-selfmodify-guestcounts" />

          {/* Contadores de comensales — decide qué preguntas de adultos,
              tronas y carros de bebé hace el wizard público en esta fecha.
              Si las tres están desactivadas, el paso de datos no aparece.
              Coordination id: guest_count_flags_v1 */}
          <div className="grid gap-2" data-ui="special-date-guest-counts" data-testid="special-date-guest-counts-section">
            <div className="bo-label text-left" data-testid="special-date-guest-counts-label">
              Preguntas de comensales en la reserva online
            </div>
            <ToggleRow
              title="Preguntar nº de adultos"
              desc="El wizard pedirá cuántos adultos (y por diferencia, niños) vienen"
              checked={draft.ask_adults}
              onToggle={handleAskAdultsToggle}
              ariaLabel="Preguntar número de adultos"
              testId="special-date-ask-adults-row"
            />
            <ToggleRow
              title="Preguntar nº de tronas"
              desc="El wizard pedirá cuántas tronas se necesitan"
              checked={draft.ask_high_chairs}
              onToggle={handleAskHighChairsToggle}
              ariaLabel="Preguntar número de tronas"
              testId="special-date-ask-high-chairs-row"
            />
            <ToggleRow
              title="Preguntar nº de carros de bebé"
              desc="El wizard pedirá cuántos carros de bebé traerán"
              checked={draft.ask_baby_strollers}
              onToggle={handleAskBabyStrollersToggle}
              ariaLabel="Preguntar número de carros de bebé"
              testId="special-date-ask-baby-strollers-row"
            />
          </div>

          {/* Save row — last child of the form body. It is a plain sibling
              of the fields above (never inside an AnimatePresence subtree),
              so it does not reintroduce the Vike transform trap from
              PR #395/#396. Not sticky: it scrolls with the page so the
              "Guardar" button does not move while the operator scrolls.
              Observation point: `special_date.save_row.render` — coordination
              id special_dates_v1 (frontend form -> save endpoint). */}
          <div
            className="mt-1 flex w-full justify-end border-t border-[color:var(--bo-border)] pt-4"
            data-ui="special-date-save-row"
            data-testid="special-date-save-row"
          >
            <button
              type="button"
              className="bo-btn bo-btn--primary w-fit px-8 transition-transform duration-150 active:scale-[0.96] motion-reduce:transition-none"
              onClick={() => void handleSave()}
              disabled={saving}
              data-testid="special-date-save-btn"
            >
              {saving ? (
                <span className="flex items-center gap-2" data-testid="special-date-save-saving">
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    data-testid="special-date-save-spinner"
                  />
                  <span data-testid="special-date-save-saving-text">Guardando...</span>
                </span>
              ) : (
                <span data-testid="special-date-save-btn-text">Guardar configuración</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
