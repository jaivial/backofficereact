import React, { useMemo } from "react";
import { Archive, Check, Loader2 } from "lucide-react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { cn } from "../../../../../../ui/shadcn/utils";
import { BTN } from "../../../../../../ui/lib/toneClasses";
import { ToggleRow } from "../../../../../../ui/inputs/ToggleRow";
import { GiftVoucherPreview } from "../../../../../../ui/widgets/GiftVoucherPreview";
import { formatDate } from "../../../../../../lib/gift-cards/format";

type Props = Pick<ProductEditor, "form" | "update" | "menus" | "saving" | "save" | "archive" | "error" | "notice" | "dirty"> & {
  isNew: boolean;
  showPreview?: boolean;
};

export function PreviewAside({ form, update, menus, saving, save, archive, error, notice, dirty, isNew, showPreview = true }: Props) {
  const menuNames = useMemo(() => menus.filter((m) => form.menuIds.includes(m.id)).map((m) => m.name), [menus, form.menuIds]);
  const expires = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + (form.validityMonths || 12));
    return formatDate(d.toISOString());
  }, [form.validityMonths]);
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-4" data-ui="preview-aside">
      {showPreview ? (
        <section className="rounded-[18px] border border-solid border-bo-border bg-bo-surface p-4" data-slot="preview-card">
          <h2 className="m-0 mb-3 text-sm font-semibold text-bo-fg" data-slot="preview-title">
            Vista previa
          </h2>
          <GiftVoucherPreview title={form.name} people={form.peoplePerCard} menus={menuNames} expires={expires} code="VC-XXXX-XXXX" index="1/1" />
        </section>
      ) : null}
      <section className="flex flex-col gap-3 rounded-[18px] border border-solid border-bo-border bg-bo-surface p-4" data-slot="publish-card">
        <ToggleRow
          label="Publicada"
          description="Visible en /tarjetas-regalo. Requiere Stripe activo."
          checked={form.isActive}
          onChange={(v) => update("isActive", v)}
          testId="toggle-published"
        />
        {error ? (
          <p role="alert" className="m-0 text-xs text-bo-danger" data-slot="publish-error">
            {error}
          </p>
        ) : null}
        {notice && !dirty ? (
          <p role="status" className="m-0 text-xs text-bo-success" data-slot="publish-notice">
            {notice}
          </p>
        ) : null}
        <button type="button" className={cn(BTN.base, BTN.primary, "w-full")} onClick={save} disabled={saving} data-slot="publish-save" data-testid="editor-save">
          {saving ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
          {isNew ? "Crear tarjeta" : "Guardar cambios"}
        </button>
        {!isNew ? (
          <button type="button" className={cn(BTN.base, BTN.ghost, "w-full")} onClick={archive} disabled={saving} data-slot="publish-archive">
            <Archive size={14} aria-hidden="true" /> Archivar
          </button>
        ) : null}
      </section>
    </aside>
  );
}
