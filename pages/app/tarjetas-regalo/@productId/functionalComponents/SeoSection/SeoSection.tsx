import React, { useMemo } from "react";
import { AlertTriangle, CircleCheck } from "lucide-react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { TextField } from "../../../../../../ui/inputs/TextField";
import { ToggleRow } from "../../../../../../ui/inputs/ToggleRow";
import { CharCounter } from "../../../../../../ui/feedback/CharCounter";
import { ImageUploadBunny } from "../../../../../../ui/inputs/ImageUploadBunny";
import { SerpPreview } from "../../../../../../ui/widgets/SerpPreview";
import { seoChecklist } from "../../lib/productForm";

type Props = Pick<ProductEditor, "form" | "update" | "errors" | "uploadOgImage"> & { restaurantName: string };

/** B2b · pestaña SEO: metadatos + OG + indexación | SERP + checklist. */
export function SeoSection({ form, update, errors, restaurantName, uploadOgImage }: Props) {
  const checks = useMemo(() => seoChecklist(form), [form]);
  const title = form.seoTitle || `Tarjeta regalo: ${form.name} | ${restaurantName}`;
  const url = form.canonicalUrl || `https://${restaurantName.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com/tarjetas-regalo/${form.slug}`;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-ui="seo-section" data-testid="editor-seo">
      <div className="flex flex-col gap-4" data-slot="seo-left">
        <SectionCard title="Metadatos" subtitle="Se renderizan en <head> de /tarjetas-regalo/{slug}.">
          <div className="flex flex-col gap-3" data-slot="seo-fields">
            <div data-slot="seo-title-field">
              <TextField label="Meta title" value={form.seoTitle} onValueChange={(v) => update("seoTitle", v)} placeholder={title} />
              <CharCounter className="mt-1.5" value={form.seoTitle} min={30} max={60} />
            </div>
            <div data-slot="seo-desc-field">
              <TextField
                label="Meta description"
                value={form.seoDescription}
                onValueChange={(v) => update("seoDescription", v)}
                hint={`Recomendado 70–160 caracteres (ahora ${form.seoDescription.length}).`}
              />
              <CharCounter className="mt-1.5" value={form.seoDescription} min={70} max={160} />
            </div>
            <TextField label="H1 de la página" value={form.seoH1} onValueChange={(v) => update("seoH1", v)} />
            <div className="grid gap-3 md:grid-cols-2" data-slot="seo-url-grid">
              <TextField label="Slug" value={form.slug} onValueChange={(v) => update("slug", v.toLowerCase())} error={errors.slug} />
              <TextField label="URL canónica" type="url" value={form.canonicalUrl} onValueChange={(v) => update("canonicalUrl", v)} placeholder="https://…" />
            </div>
          </div>
        </SectionCard>
        <SectionCard title="Compartir (Open Graph)">
          <ImageUploadBunny value={form.ogImageUrl} onChange={(v) => update("ogImageUrl", v)} onUpload={uploadOgImage} />
        </SectionCard>
        <SectionCard title="Indexación">
          <div className="flex flex-col gap-2" data-slot="seo-index">
            <ToggleRow label="No indexar (noindex)" description="Útil para tarjetas temporales o privadas. Se excluye del sitemap.xml." checked={form.noindex} onChange={(v) => update("noindex", v)} />
            <ToggleRow
              label="Datos estructurados (JSON-LD)"
              description="Product + Offer + BreadcrumbList. Precio y disponibilidad automáticos."
              checked={form.jsonldEnabled}
              onChange={(v) => update("jsonldEnabled", v)}
            />
          </div>
        </SectionCard>
      </div>
      <div className="flex flex-col gap-4" data-slot="seo-right">
        <SectionCard title="Vista previa en Google">
          <SerpPreview siteName={restaurantName} url={url} title={title} description={form.seoDescription || form.description} />
          {title.length > 60 ? (
            <p className="m-0 mt-2 flex items-center gap-1.5 text-[11px] text-bo-warning" data-slot="seo-truncated">
              <AlertTriangle size={12} aria-hidden="true" /> Título demasiado largo ({title.length}/60): Google lo truncará.
            </p>
          ) : null}
        </SectionCard>
        <SectionCard title="Checklist SEO">
          <ul className="m-0 flex list-none flex-col gap-2 p-0" data-slot="seo-checklist">
            {checks.map((c) => (
              <li key={c.key} className="flex items-center gap-2 text-[13px] text-bo-fg" data-slot="seo-check" data-ok={c.ok}>
                {c.ok ? <CircleCheck size={15} className="text-bo-success" aria-hidden="true" /> : <AlertTriangle size={15} className="text-bo-warning" aria-hidden="true" />}
                {c.label}
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
