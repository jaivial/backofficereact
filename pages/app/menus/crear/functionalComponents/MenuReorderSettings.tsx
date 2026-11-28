import React, { useCallback, useEffect, useMemo, useState } from "react";

import { createClient } from "../../../../../api/client";
import type { MenuReorderSettings as MenuReorderSettingsValue } from "../../../../../api/types";
import { useToasts } from "../../../../../ui/feedback/useToasts";
import { SwitchField } from "../../../../../ui/inputs/SwitchField";

// Coordination id: menu_reorder_settings_v1
// Per (restaurant, menu) switches: can dish sections be moved (arrows + drag)
// and can dishes inside a section be dragged. Both default to true; each
// toggle saves on its own (PUT /admin/group-menus-v2/{id}/reorder-settings).

export const DEFAULT_MENU_REORDER_SETTINGS: MenuReorderSettingsValue = {
  sections_reorder_enabled: true,
  dishes_reorder_enabled: true,
};

export function useMenuReorderSettings(
  menuId: number | null,
  initial?: MenuReorderSettingsValue | null,
  /** menu_config_save_toast_v1: drives the editor AutosaveToast. */
  onSaveState?: (state: "saving" | "saved" | "error") => void,
) {
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const { pushToast } = useToasts();
  const [settings, setSettings] = useState<MenuReorderSettingsValue>({ ...DEFAULT_MENU_REORDER_SETTINGS, ...(initial || {}) });
  const [busyKey, setBusyKey] = useState<keyof MenuReorderSettingsValue | null>(null);

  useEffect(() => {
    setSettings({ ...DEFAULT_MENU_REORDER_SETTINGS, ...(initial || {}) });
  }, [initial?.sections_reorder_enabled, initial?.dishes_reorder_enabled]);

  const update = useCallback(
    async (key: keyof MenuReorderSettingsValue, value: boolean) => {
      if (!menuId) return;
      const previous = settings;
      setSettings((cur) => ({ ...cur, [key]: value }));
      setBusyKey(key);
      onSaveState?.("saving");
      try {
        const res = await api.menus.gruposV2.putReorderSettings(menuId, { [key]: value });
        if (!res.success) {
          setSettings(previous);
          onSaveState?.("error");
          pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo guardar el ajuste" });
          return;
        }
        setSettings(res.reorder_settings);
        onSaveState?.("saved");
      } catch {
        setSettings(previous);
        onSaveState?.("error");
        pushToast({ kind: "error", title: "Error", message: "Error de conexión" });
      } finally {
        setBusyKey(null);
      }
    },
    [api, menuId, onSaveState, pushToast, settings],
  );

  return { settings, update, busyKey };
}

export function MenuReorderSettings({
  menuId,
  settings,
  busyKey,
  onChange,
}: {
  menuId: number | null;
  settings: MenuReorderSettingsValue;
  busyKey: keyof MenuReorderSettingsValue | null;
  onChange: (key: keyof MenuReorderSettingsValue, value: boolean) => void;
}) {
  if (!menuId) return null;
  return (
    <section className="bo-menuConfigSection" data-testid="menu-reorder-settings-panel" data-coordination-id="menu_reorder_settings_v1">
      <div className="bo-menuConfigSectionHead" data-testid="menu-reorder-settings-head">
        <div data-testid="menu-reorder-settings-head-copy">
          <h2 className="bo-panelTitle" data-testid="menu-reorder-settings-title">Ordenar contenido</h2>
          <p className="bo-panelMeta" data-testid="menu-reorder-settings-help">Elige si en el editor se puede cambiar el orden de las secciones y de los platos.</p>
        </div>
      </div>
      <div className="bo-menuConfigSectionBody bo-form" data-testid="menu-reorder-settings-body">
        <SwitchField
          checked={settings.sections_reorder_enabled}
          onChange={(v) => onChange("sections_reorder_enabled", v)}
          disabled={busyKey === "sections_reorder_enabled"}
          label="Secciones de platos"
          description="Permite mover las secciones con las flechas y arrastrándolas."
          data-testid="menu-reorder-settings-sections-switch"
        />
        <SwitchField
          checked={settings.dishes_reorder_enabled}
          onChange={(v) => onChange("dishes_reorder_enabled", v)}
          disabled={busyKey === "dishes_reorder_enabled"}
          label="Platos dentro de secciones"
          description="Permite reordenar los platos de cada sección arrastrándolos."
          data-testid="menu-reorder-settings-dishes-switch"
        />
      </div>
    </section>
  );
}

