import React from "react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { MenuMultiSelect } from "../../../../../../ui/inputs/MenuMultiSelect";

type Props = Pick<ProductEditor, "form" | "update" | "menus">;

export function MenusSection({ form, update, menus }: Props) {
  return (
    <SectionCard id="menus" title="Menús" testId="editor-menus">
      <span className="mb-1.5 block text-xs text-bo-muted" data-slot="menus-label">
        Menús en los que se puede canjear
      </span>
      <MenuMultiSelect options={menus} value={form.menuIds} onChange={(v) => update("menuIds", v)} />
      <span className="mt-1.5 block text-[11px] text-bo-faint" data-slot="menus-hint">
        Vacío = válida en cualquier menú del restaurante.
      </span>
    </SectionCard>
  );
}
