import React from "react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { MenuMultiSelect } from "../../../../../../ui/inputs/MenuMultiSelect";

type Props = Pick<ProductEditor, "form" | "update" | "menus" | "menusLoaded">;

export function MenusSection({ form, update, menus, menusLoaded }: Props) {
  return (
    <SectionCard id="menus" title="Menús" testId="editor-menus">
      <span className="mb-1.5 block text-xs text-bo-muted" data-slot="menus-label">
        Menús en los que se puede canjear
      </span>
      <MenuMultiSelect options={menus} value={form.menuIds} onChange={(v) => update("menuIds", v)} />
      <span className="mt-1.5 block text-[11px] text-bo-faint" data-slot="menus-hint">
        Vacío = válida en cualquier menú del restaurante.
      </span>
      {!menusLoaded ? (
        <span role="status" className="mt-1 block text-[11px] text-bo-warning" data-slot="menus-unavailable">
          No se pudo cargar la lista de menús del restaurante; solo se muestran los ya asignados.
        </span>
      ) : null}
    </SectionCard>
  );
}
