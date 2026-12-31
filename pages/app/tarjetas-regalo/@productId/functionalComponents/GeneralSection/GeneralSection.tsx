import React, { useCallback, useMemo } from "react";
import { plural } from "../../../../../../lib/gift-cards/format";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { TextField } from "../../../../../../ui/inputs/TextField";
import { ImageUploadBunny } from "../../../../../../ui/inputs/ImageUploadBunny";

type Props = Pick<ProductEditor, "form" | "update" | "errors" | "uploadProductImage">;

export function GeneralSection({ form, update, errors, uploadProductImage }: Props) {
  const people = Number(form.peoplePerCard) || 0;
  const hint = useMemo(() => `${plural(form.maxPerOrder, "tarjeta")} × ${people} = ${plural(form.maxPerOrder * people, "comensal", "comensales")}`, [form.maxPerOrder, people]);
  const num = useCallback((k: "peoplePerCard" | "validityMonths" | "maxPerOrder") => (v: string) => update(k, Math.max(0, Math.floor(Number(v) || 0))), [update]);
  return (
    <SectionCard id="general" title="General" testId="editor-general">
      <div className="grid gap-3 md:grid-cols-2" data-slot="general-grid">
        <TextField label="Nombre" value={form.name} onValueChange={(v) => update("name", v)} error={errors.name} data-testid="field-name" />
        <TextField
          label="Slug (URL)"
          value={form.slug}
          onValueChange={(v) => update("slug", v.toLowerCase())}
          error={errors.slug}
          hint={`/tarjetas-regalo/${form.slug || "…"}`}
        />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3" data-slot="general-grid-2">
        <TextField label="Precio (IVA incl.)" inputMode="decimal" value={form.price} onValueChange={(v) => update("price", v)} error={errors.price} placeholder="90,00 €" data-testid="field-price" />
        <TextField label="Personas por tarjeta" type="number" min={1} value={String(form.peoplePerCard)} onValueChange={num("peoplePerCard")} error={errors.peoplePerCard} hint={hint} />
        <TextField label="Validez (meses)" type="number" min={1} value={String(form.validityMonths)} onValueChange={num("validityMonths")} error={errors.validityMonths} />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2" data-slot="general-grid-3">
        <TextField label="Máx. tarjetas por compra" type="number" min={1} value={String(form.maxPerOrder)} onValueChange={num("maxPerOrder")} error={errors.maxPerOrder} />
        <TextField label="Stock (opcional)" type="number" min={0} value={form.stock} onValueChange={(v) => update("stock", v)} error={errors.stock} placeholder="Ilimitado" />
      </div>
      <div className="mt-3" data-slot="general-description">
        <label htmlFor="gc-desc" className="mb-1.5 block text-xs text-bo-muted" data-slot="general-description-label">
          Descripción corta
        </label>
        <textarea
          id="gc-desc"
          rows={2}
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          className="w-full resize-y rounded-[10px] font-[inherit] border border-solid border-bo-border-2 bg-bo-surface-3 p-3 text-sm text-bo-fg focus:outline-none focus:ring-2 focus:ring-bo-accent"
          data-slot="general-description-input"
        />
      </div>
      <ImageUploadBunny className="mt-3" value={form.imageUrl} onChange={(v) => update("imageUrl", v)} onUpload={uploadProductImage} />
    </SectionCard>
  );
}
