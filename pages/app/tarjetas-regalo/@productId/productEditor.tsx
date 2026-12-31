import React, { useCallback, useMemo, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useGiftCardsContext } from "../../../../lib/gift-cards/useGiftCardsContext";
import { PillTabs } from "../../../../ui/nav/PillTabs";
import { useProductEditor } from "./hooks/useProductEditor";
import { EDITOR_TABS, type EditorTab } from "./constants/tabs";
import { GeneralSection } from "./functionalComponents/GeneralSection/GeneralSection";
import { ConditionsSection } from "./functionalComponents/ConditionsSection/ConditionsSection";
import { BookingSection } from "./functionalComponents/BookingSection/BookingSection";
import { MenusSection } from "./functionalComponents/MenusSection/MenusSection";
import { SeoSection } from "./functionalComponents/SeoSection/SeoSection";
import { PreviewAside } from "./functionalComponents/PreviewAside/PreviewAside";

/** B2/B2b · /app/tarjetas-regalo/{id|nueva} */
export default function ProductEditorPage() {
  const { api, basePath, routeParams, restaurantName } = useGiftCardsContext();
  const raw = routeParams.productId ?? "";
  const productId = /^\d+$/.test(raw) ? Number(raw) : null;
  const ed = useProductEditor(api, productId, basePath);
  const [tab, setTab] = useState<EditorTab>("general");
  const tabs = useMemo(() => EDITOR_TABS.map((t) => ({ key: t.key, label: t.label })), []);

  const onTab = useCallback((k: EditorTab) => {
    setTab(k);
    const anchor = k === "seo" ? "product-editor-top" : EDITOR_TABS.find((t) => t.key === k)?.anchor;
    requestAnimationFrame(() => document.getElementById(anchor ?? "")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  if (ed.loading) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-bo-muted" data-ui="editor-loading">
        <Loader2 className="animate-spin" size={22} aria-label="Cargando" />
      </div>
    );
  }

  const isSeo = tab === "seo";
  return (
    <div id="product-editor-top" className="mx-auto flex w-full max-w-[1320px] flex-col gap-4 p-4 md:p-6" data-ui="product-editor" data-testid="product-editor">
      <div className="flex flex-col gap-1" data-slot="editor-head">
        <a href={`${basePath}/tarjetas-regalo`} className="inline-flex items-center gap-1 text-xs text-bo-muted no-underline" data-slot="editor-back">
          <ChevronLeft size={14} aria-hidden="true" /> Tarjetas regalo / {productId ? "Editar" : "Nueva"}
          {isSeo ? " / SEO" : ""}
        </a>
        <h1 className="m-0 text-xl font-bold text-bo-fg md:text-2xl" data-slot="editor-title">
          {ed.form.name || "Nueva tarjeta"}
        </h1>
      </div>
      <PillTabs tabs={tabs} value={tab} onChange={onTab} ariaLabel="Secciones del editor" className="sticky top-0 z-10 -mx-1 bg-bo-bg px-1 py-1" />
      {isSeo ? (
        <>
          <SeoSection form={ed.form} update={ed.update} errors={ed.errors} restaurantName={restaurantName} uploadOgImage={ed.uploadOgImage} />
          <div className="max-w-sm" data-slot="editor-seo-save">
            <PreviewAside {...ed} isNew={!productId} showPreview={false} />
          </div>
        </>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]" data-slot="editor-grid">
          <div className="flex min-w-0 flex-col gap-4" data-slot="editor-main">
            <GeneralSection form={ed.form} update={ed.update} errors={ed.errors} uploadProductImage={ed.uploadProductImage} />
            <ConditionsSection form={ed.form} update={ed.update} />
            <BookingSection form={ed.form} update={ed.update} holidays={ed.holidays} />
            <MenusSection form={ed.form} update={ed.update} menus={ed.menus} menusLoaded={ed.menusLoaded} />
          </div>
          <div data-slot="editor-aside">
            <PreviewAside {...ed} isNew={!productId} />
          </div>
        </div>
      )}
    </div>
  );
}
