import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarRange, ImagePlus, X } from "lucide-react";
import { createClient } from "../../../../../api/client";
import type { SpecialMenuSchedule, SpecialMenuScheduleConfig, SpecialMenuState } from "../../../../../api/types";
import { InlineAlert } from "../../../../../ui/feedback/InlineAlert";
import { StatusBadge } from "../../../../../ui/feedback/StatusBadge";
import { AutosaveInput } from "../../../../../ui/inputs/AutosaveInput";
import { DatePicker } from "../../../../../ui/inputs/DatePicker";
import { ImageDropInput } from "../../../../../ui/inputs/ImageDropInput";
import { Select } from "../../../../../ui/inputs/Select";

type DateKey = "menu_from" | "menu_until" | "page_from" | "page_until";
type TextKey = "alt_title" | "alt_title_english" | "alt_text" | "alt_text_english";

const STATES: Record<SpecialMenuState, { label: string; variant: "success" | "danger" | "info" | "warning" }> = {
  open: { label: "Abierto: se ve y se reserva", variant: "success" },
  full: { label: "COMPLETO, sin reservas", variant: "danger" },
  alternative: { label: "Contenido alternativo", variant: "info" },
  redirect: { label: "Redirige a los menús", variant: "warning" },
  gone: { label: "Página retirada (410)", variant: "warning" },
};

const option = (value: SpecialMenuState) => ({ value, label: STATES[value].label });
const MENU_OFF_OPTIONS = (["full", "alternative", "redirect", "gone"] as const).map(option);
const PAGE_OFF_OPTIONS = (["redirect", "alternative", "gone"] as const).map(option);

const RANGES: Array<{ id: string; title: string; help: string; dates: Array<{ key: DateKey; label: string; empty: string }> }> = [
  {
    id: "menu",
    title: "Menú activo",
    help: "Días en que se puede consultar y reservar.",
    dates: [{ key: "menu_from", label: "Menú desde", empty: "Sin inicio" }, { key: "menu_until", label: "Menú hasta", empty: "Sin fin" }],
  },
  {
    id: "page",
    title: "Página activa",
    help: "Puede seguir visible después del menú. Tiene que cubrir todas sus fechas.",
    dates: [{ key: "page_from", label: "Página desde", empty: "Sin inicio" }, { key: "page_until", label: "Página hasta", empty: "Sin fin" }],
  },
];

const TEXTS: Array<{ key: TextKey; label: string; multiline?: boolean }> = [
  { key: "alt_title", label: "Título alternativo" },
  { key: "alt_text", label: "Texto alternativo (separa los párrafos con una línea en blanco)", multiline: true },
  { key: "alt_title_english", label: "Título alternativo (English, opcional)" },
  { key: "alt_text_english", label: "Texto alternativo (English, opcional)", multiline: true },
];

/** Same rules the backend enforces, so the mistake shows before saving. */
export function specialScheduleError(c: SpecialMenuScheduleConfig): string {
  if (c.menu_from && c.menu_until && c.menu_from > c.menu_until) return "El inicio del menú no puede ser posterior a su fin";
  if (c.page_from && c.page_until && c.page_from > c.page_until) return "El inicio de la página no puede ser posterior a su fin";
  if ((c.page_from && (!c.menu_from || c.menu_from < c.page_from)) || (c.page_until && (!c.menu_until || c.menu_until > c.page_until))) {
    return "La página tiene que estar activa durante todas las fechas del menú";
  }
  const hasDates = Boolean(c.menu_from || c.menu_until || c.page_from || c.page_until);
  if (hasDates && (c.menu_off === "alternative" || c.page_off === "alternative") && (!c.alt_title.trim() || !c.alt_text.trim())) {
    return "El contenido alternativo necesita título y texto";
  }
  return "";
}

const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });

/**
 * Active dates of a special menu and of its page, and what the page shows the
 * rest of the time.
 *
 * Coordination id: special_menu_schedule_v1
 */
export function SpecialMenuScheduleSettings({ menuId, published, onSaveState }: {
  menuId: number | null;
  /** Active and public switches: a menu switched off is a closed page. */
  published: boolean;
  onSaveState?: (state: "saving" | "saved" | "error") => void;
}) {
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const [saved, setSaved] = useState<SpecialMenuSchedule | null>(null);
  const [draft, setDraft] = useState<SpecialMenuScheduleConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    setSaved(null); setDraft(null); setFailure("");
    if (!menuId) return;
    let cancelled = false;
    void api.menus.gruposV2.get(menuId).then((result) => {
      if (cancelled) return;
      const schedule = result.success ? result.menu.special_schedule : null;
      if (!schedule) { setFailure("No se pudieron cargar las fechas del menú"); return; }
      setSaved(schedule); setDraft(schedule.config);
    }).catch(() => { if (!cancelled) setFailure("No se pudieron cargar las fechas del menú"); });
    return () => { cancelled = true; };
  }, [api, menuId]);

  const patch = useCallback((next: Partial<SpecialMenuScheduleConfig>) => {
    setFailure("");
    setDraft((current) => (current ? { ...current, ...next } : current));
  }, []);

  const save = useCallback(async () => {
    if (!menuId || !draft) return;
    setBusy(true); setFailure(""); onSaveState?.("saving");
    const result = await api.menus.gruposV2.putSpecialSchedule(menuId, draft).catch(() => null);
    setBusy(false);
    onSaveState?.(result?.success ? "saved" : "error");
    if (!result?.success) { setFailure(result?.message || "No se pudieron guardar las fechas"); return; }
    setSaved(result.special_schedule); setDraft(result.special_schedule.config);
    console.log("[checkpoint] special_menu_schedule_saved", `menu_id=${menuId}`);
  }, [api, draft, menuId, onSaveState]);

  const upload = useCallback(async (file: File) => {
    setBusy(true); setFailure("");
    const result = await api.menus.gruposV2.uploadSpecialScheduleImage(file).catch(() => null);
    setBusy(false);
    if (!result?.success) { setFailure(result?.message || "No se pudo subir la imagen"); return; }
    patch({ alt_image_url: result.url });
  }, [api, patch]);

  const status = useMemo(() => {
    if (!saved || saved.timeline.length === 0) return null;
    const { timeline, today, config } = saved;
    const current = timeline.filter((phase) => phase.from <= today).at(-1) ?? timeline[0];
    return {
      state: published ? current.state : config.page_off,
      next: published ? timeline.find((phase) => phase.from > today) : undefined,
      phases: timeline.map((phase, index) => ({ ...phase, current: published && phase === current, first: index === 0 })),
    };
  }, [published, saved]);

  if (!draft || !saved) {
    return failure ? <InlineAlert kind="error" title={failure} testId="special-schedule-load-error" /> : (
      <p className="bo-mutedText" data-testid="special-schedule-loading">{menuId ? "Cargando fechas…" : "Guarda el menú para configurar sus fechas."}</p>
    );
  }

  const error = specialScheduleError(draft);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved.config);
  // COMPLETO only applies once the menu is over: before menu_from the page
  // shows the alternative content, or redirects without one.
  const needsAlternative = draft.menu_off === "alternative" || draft.page_off === "alternative";
  const usesAlternative = needsAlternative || (draft.menu_off === "full" && Boolean(draft.menu_from));

  return (
    <div className="flex flex-col gap-5" data-testid="special-schedule-settings" data-coordination-id="special_menu_schedule_v1">
      <div className="flex flex-col gap-2" role="status" aria-live="polite" data-testid="special-schedule-status">
        <div className="flex flex-wrap items-center gap-2" data-testid="special-schedule-current">
          <span className="bo-label" data-testid="special-schedule-current-label">Hoy</span>
          {status ? (
            <StatusBadge variant={STATES[status.state].variant} data-testid="special-schedule-current-badge">{STATES[status.state].label}</StatusBadge>
          ) : (
            <StatusBadge data-testid="special-schedule-current-badge">Sin fechas: el menú funciona como siempre</StatusBadge>
          )}
        </div>
        {status ? (
          <p className="bo-mutedText" data-testid="special-schedule-next">
            {!published
              ? "El menú o su página están desactivados: se aplica lo elegido para fuera de las fechas de la página."
              : status.next ? `Próximo cambio: ${longDate(status.next.from)} · ${STATES[status.next.state].label}` : "Sin más cambios previstos."}
          </p>
        ) : null}
        {status && status.phases.length > 1 ? (
          <ol className="m-0 flex list-none flex-col gap-1 p-0" data-testid="special-schedule-timeline">
            {status.phases.map((phase) => (
              <li key={phase.from || "start"} className="bo-mutedText" aria-current={phase.current ? "step" : undefined} data-testid={`special-schedule-phase-${phase.from || "start"}`}>
                {phase.first ? `Antes del ${longDate(status.phases[1].from)}` : `Desde el ${longDate(phase.from)}`}: {STATES[phase.state].label}{phase.current ? " (ahora)" : ""}
              </li>
            ))}
          </ol>
        ) : null}
      </div>

      {RANGES.map((range) => (
        <fieldset key={range.id} className="m-0 min-w-0 border-0 p-0" data-testid={`special-schedule-range-${range.id}`}>
          <legend className="bo-label p-0" data-testid={`special-schedule-range-${range.id}-title`}>{range.title}</legend>
          <p className="bo-mutedText mb-2 mt-1" data-testid={`special-schedule-range-${range.id}-help`}>{range.help}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid={`special-schedule-range-${range.id}-dates`}>
            {range.dates.map((date) => (
              <div key={date.key} className="flex min-w-0 items-center gap-2" data-testid={`special-schedule-date-${date.key}`}>
                <DatePicker className="min-w-0 flex-1" value={draft[date.key]} onChange={(iso) => patch({ [date.key]: iso })} placeholder={date.empty} ariaLabel={`${date.label}: ${draft[date.key] ? longDate(draft[date.key]) : date.empty}`} disabled={busy} data-testid={`special-schedule-date-${date.key}-btn`} />
                {draft[date.key] ? (
                  <button type="button" className="bo-btn bo-btn--ghost bo-inlineFieldIconBtn" aria-label={`Quitar fecha: ${date.label}`} disabled={busy} onClick={() => patch({ [date.key]: "" })} data-testid={`special-schedule-date-${date.key}-clear`}>
                    <X size={14} data-testid={`special-schedule-date-${date.key}-clear-icon`} />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="bo-mutedText m-0" data-testid="special-schedule-dates-help">Los dos días están incluidos y el cambio es a medianoche, hora de Madrid. La web cambia sola: no hace falta desplegar.</p>

      <div className="bo-field bo-field--full" data-testid="special-schedule-menu-off">
        <div className="bo-label" data-testid="special-schedule-menu-off-label">Cuando el menú termina</div>
        <Select className="bo-menuSettingSelect" value={draft.menu_off} options={MENU_OFF_OPTIONS} onChange={(value) => patch({ menu_off: value as SpecialMenuScheduleConfig["menu_off"] })} size="sm" ariaLabel="Qué mostrar cuando el menú termina" disabled={busy} data-testid="special-schedule-menu-off-select" />
        <p className="bo-mutedText mb-0 mt-1" data-testid="special-schedule-menu-off-help">
          {draft.menu_off === "full"
            ? "Antes de que empiece no sale COMPLETO: se ve el contenido alternativo si tiene título y texto; si no, redirige a los menús."
            : "También se aplica antes de que empiece el menú."}
        </p>
      </div>
      <div className="bo-field bo-field--full" data-testid="special-schedule-page-off">
        <div className="bo-label" data-testid="special-schedule-page-off-label">Fuera de las fechas de la página</div>
        <Select className="bo-menuSettingSelect" value={draft.page_off} options={PAGE_OFF_OPTIONS} onChange={(value) => patch({ page_off: value as SpecialMenuScheduleConfig["page_off"] })} size="sm" ariaLabel="Qué mostrar fuera de las fechas de la página" disabled={busy} data-testid="special-schedule-page-off-select" />
        {!draft.page_from && !draft.page_until ? (
          <p className="bo-mutedText mb-0 mt-1" data-testid="special-schedule-page-off-unused">La página no tiene fechas: está siempre activa y esta opción solo se usa si desactivas el menú o su página.</p>
        ) : null}
        <p className="bo-mutedText mb-0 mt-1" data-testid="special-schedule-seo-help">Para conservar la posición en Google conviene el contenido alternativo. Retirar elimina la página del buscador.</p>
      </div>

      {usesAlternative ? (
        <div className="flex flex-col gap-3" data-testid="special-schedule-alternative">
          {!needsAlternative ? <p className="bo-mutedText m-0" data-testid="special-schedule-alternative-help">Contenido alternativo para antes de que empiece el menú (opcional).</p> : null}
          {TEXTS.map((field) => (
            <div key={field.key} className="bo-field bo-field--full" data-testid={`special-schedule-field-${field.key}`}>
              <label className="bo-label" htmlFor={`special-schedule-${field.key}`} data-testid={`special-schedule-label-${field.key}`}>{field.label}</label>
              <AutosaveInput id={`special-schedule-${field.key}`} className={field.multiline ? "bo-input bo-textarea" : "bo-input"} multiline={field.multiline} rows={field.multiline ? 5 : undefined} value={draft[field.key]} onChange={(event) => patch({ [field.key]: event.target.value })} disabled={busy} data-testid={`special-schedule-input-${field.key}`} />
            </div>
          ))}
          <div className="bo-field bo-field--full" data-testid="special-schedule-image">
            <div className="bo-label" data-testid="special-schedule-image-label">Imagen alternativa (opcional)</div>
            {draft.alt_image_url ? (
              <div className="flex items-start gap-3" data-testid="special-schedule-image-current">
                <img src={draft.alt_image_url} alt="Imagen alternativa" className="max-h-40 max-w-full rounded-lg object-contain" data-testid="special-schedule-image-preview" />
                <button type="button" className="bo-btn bo-btn--ghost bo-btn--sm" disabled={busy} onClick={() => patch({ alt_image_url: "" })} data-testid="special-schedule-image-remove">Quitar</button>
              </div>
            ) : (
              <ImageDropInput ariaLabel="Subir imagen alternativa" disabled={busy} onSelectFile={upload}>
                <span className="bo-btn bo-btn--ghost bo-btn--sm" data-testid="special-schedule-image-upload"><ImagePlus size={14} data-testid="special-schedule-image-upload-icon" /> Subir imagen</span>
              </ImageDropInput>
            )}
          </div>
        </div>
      ) : null}

      {failure || error ? <InlineAlert kind="error" title={failure || error} testId="special-schedule-error" /> : null}
      <div className="bo-menuWizardActions" data-testid="special-schedule-actions">
        <button type="button" className="bo-btn bo-btn--primary" disabled={busy || !dirty || Boolean(error)} onClick={() => void save()} data-testid="special-schedule-save">
          <CalendarRange size={15} data-testid="special-schedule-save-icon" /> {busy ? "Guardando…" : "Guardar fechas"}
        </button>
        <span role="status" data-testid="special-schedule-dirty">
          {dirty ? <StatusBadge variant="warning" data-testid="special-schedule-dirty-badge">Cambios sin guardar</StatusBadge> : null}
        </span>
      </div>
    </div>
  );
}
