import { AutosaveInput } from "../../../../ui/inputs/AutosaveInput";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Beer,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  CupSoda,
  Droplets,
  Eye,
  GripVertical,
  Martini,
  Plus,
  Settings2,
  Trash2,
  Upload,
  Wine,
} from "lucide-react";
import { motion } from "motion/react";
import { Reorder } from "motion/react";
import { useDragControls } from "motion/react";
import { usePageContext } from "vike-react/usePageContext";

import { createClient } from "../../../../api/client";
import { useToasts } from "../../../../ui/feedback/useToasts";
import { MenuPublicSEOSettings } from "./functionalComponents/MenuPublicSEOSettings";
import { SpecialMenuScheduleSettings } from "./functionalComponents/SpecialMenuScheduleSettings";
import { MenuSectionCtaSettings } from "./functionalComponents/MenuSectionCtaSettings";
// Coordination id: menu_reorder_settings_v1
import { MenuReorderSettings, useMenuReorderSettings } from "./functionalComponents/MenuReorderSettings";
import { useErrorToast } from "../../../../ui/feedback/useErrorToast";
import { LoadingSpinner } from "../../../../ui/feedback/LoadingSpinner";
import { Select } from "../../../../ui/inputs/Select";
import { Switch } from "../../../../ui/shadcn/Switch";
import { Modal } from "../../../../ui/overlays/Modal";
import { ModalHeader } from "../../../../ui/overlays/ModalHeader";
import { Panel } from "../../../../ui/shell/Panel";
import { PlusMinusCounter } from "../../../../ui/widgets/PlusMinusCounter";
import { Tabs } from "../../../../ui/nav/Tabs";
import { Breadcrumbs } from "../../../../ui/nav/Breadcrumbs";
import { ConfirmDialog } from "../../../../ui/overlays/ConfirmDialog";
// Coordination id: menu_section_kind_presets_v1 + dessert_section_source_v1
import { AddSectionModal } from "../../../../ui/widgets/menus/AddSectionModal";
import { MenuImageSectionCard } from "../../../../ui/widgets/menus/MenuImageSectionCard";
import { MenuVisibilityPanel } from "../../../../ui/widgets/menus/MenuVisibilityPanel";
import { SpecialMenuCtaSettings } from "../../../../ui/widgets/menus/SpecialMenuCtaSettings";
import { FadeSeparator } from "../../../../ui/layout/FadeSeparator";
import { SpecialMenuGroupBookingSettings } from "../../../../ui/widgets/menus/SpecialMenuGroupBookingSettings";
import { SpecialMenuPrincipalesSettings } from "../../../../ui/widgets/menus/SpecialMenuPrincipalesSettings";
import { FoodItemModal } from "../../comida/_components/FoodItemModal";
import { normalizeWebPlacement } from "../../../../ui/widgets/menus/webPlacement";
import WeekdayGrid, { WEEKDAYS } from "../../../../ui/widgets/WeekdayGrid/WeekdayGrid";
import type { AddSectionSelection } from "../../../../ui/widgets/menus/AddSectionModal";

import { useMenuEditor } from "./hooks/useMenuEditor";
import { MenuPreview } from "./functionalComponents/MenuPreview/MenuPreview";
import { MenuPublishPanel } from "./functionalComponents/MenuPublishPanel/MenuPublishPanel";
import { MenuSliderPanel, deriveSliderPreview } from "./functionalComponents/MenuSliderPanel/MenuSliderPanel";
import type { SliderPreviewState } from "./functionalComponents/MenuSliderPanel/MenuSliderPanel";
import { MenuPricing } from "./functionalComponents/MenuPricing/MenuPricing";
import { MenuSectionEditor } from "./functionalComponents/MenuSectionEditor/MenuSectionEditor";
import { DishImageAdvisorModalComponent } from "./functionalComponents/DishImageAdvisorModal/DishImageAdvisorModal";
import { ALLERGENS, beverageTypeOptions, dishVisibilityOptions, menuPreviewVisibilityOptions, menuTypeOptions, MENU_TYPES } from "./constants/menuEditor.constants";
import { menuTypeFullLabel, menuTypeQuerySlug } from "../../../../ui/widgets/menus/menuPresentation";
// Coordination id: menu_type_codes_v1 - the wizard works with numeric codes.
import { normalizeMenuType } from "../../../../ui/widgets/menus/menuTypeCodes";
import { AutosaveToast } from "../../../../ui/feedback/AutosaveToast";
import type { DishImageCropConfirm } from "./types/menuEditor.types";

function DishImageCropModalComponent({
  open,
  imageUrl,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  imageUrl: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (payload: DishImageCropConfirm) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 1, height: 1 });
  const [viewportSize, setViewportSize] = useState(0);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pointerDragRef = useRef<{ pointerId: number; startX: number; startY: number; originX: number; originY: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ width: 1, height: 1 });
    pointerDragRef.current = null;
  }, [imageUrl, open]);

  useEffect(() => {
    if (!open) return;
    const node = viewportRef.current;
    if (!node) return;
    const update = () => { setViewportSize(Math.max(1, Math.round(node.clientWidth || 0))); };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, [open]);

  const baseScale = useMemo(() => {
    if (viewportSize <= 0) return 1;
    return Math.max(viewportSize / naturalSize.width, viewportSize / naturalSize.height);
  }, [naturalSize.height, naturalSize.width, viewportSize]);

  const getOffsetBounds = useCallback((nextZoom: number) => {
    const renderedWidth = naturalSize.width * baseScale * nextZoom;
    const renderedHeight = naturalSize.height * baseScale * nextZoom;
    return { x: Math.max(0, (renderedWidth - viewportSize) / 2), y: Math.max(0, (renderedHeight - viewportSize) / 2) };
  }, [baseScale, naturalSize.height, naturalSize.width, viewportSize]);

  const clampOffset = useCallback((x: number, y: number, nextZoom = zoom) => {
    const bounds = getOffsetBounds(nextZoom);
    return { x: Math.min(bounds.x, Math.max(-bounds.x, x)), y: Math.min(bounds.y, Math.max(-bounds.y, y)) };
  }, [getOffsetBounds, zoom]);

  const applyZoom = useCallback((nextRawZoom: number) => {
    const nextZoom = Math.min(4, Math.max(1, nextRawZoom));
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  }, [clampOffset]);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (busy || event.pointerType === "touch") return;
    if (event.button !== 0) return;
    event.preventDefault();
    pointerDragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: offset.x, originY: offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }, [busy, offset.x, offset.y]);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy));
  }, [clampOffset]);

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    pointerDragRef.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
  }, []);

  const onWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (busy) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.08 : -0.08;
    applyZoom(zoom + delta);
  }, [applyZoom, busy, zoom]);

  return (
    <Modal open={open} title="Recortar imagen" onClose={busy ? () => undefined : onClose} widthPx={620} hideClose>
      <ModalHeader title="Recorte 1:1" onClose={busy ? () => undefined : onClose} />
      <div className="bo-modalBody bo-dishCropBody" data-slot="crear-dishCropBody">
        <div className="bo-dishCropViewportWrap" data-slot="crear-dishCropViewportWrap">
          <div
            ref={viewportRef}
            className="bo-dishCropViewport"
            data-slot="crear-dishCropViewport"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
          >
            <img
              src={imageUrl}
              alt="Previsualizacion del recorte"
              className="bo-dishCropImage"
              draggable={false}
              style={{ transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})` }}
              onLoad={(event) => {
                const img = event.currentTarget;
                setNaturalSize({ width: Math.max(1, img.naturalWidth || img.width || 1), height: Math.max(1, img.naturalHeight || img.height || 1) });
              }}
            />
            <div className="bo-dishCropFrame" aria-hidden="true" data-slot="crear-dishCropFrame" />
          </div>
        </div>
        <div className="bo-dishCropControls" data-slot="crear-dishCropControls">
          <button className="bo-btn bo-btn--ghost bo-btn--sm" type="button" onClick={() => applyZoom(zoom - 0.1)} disabled={busy} data-testid="menu-crear-zoom-out">-</button>
          <AutosaveInput className="bo-dishCropRange" type="range" min={1} max={4} step={0.01} value={zoom} onChange={(event) => applyZoom(Number(event.target.value))} disabled={busy} aria-label="Control de zoom" data-testid="menu-crear-zoom-slider" />
          <button className="bo-btn bo-btn--ghost bo-btn--sm" type="button" onClick={() => applyZoom(zoom + 0.1)} disabled={busy} data-testid="menu-crear-zoom-in">+</button>
          <button className="bo-btn bo-btn--ghost bo-btn--sm" type="button" onClick={() => { setOffset({ x: 0, y: 0 }); setZoom(1); }} disabled={busy} data-testid="menu-crear-zoom-reset">Reset</button>
        </div>
      </div>
      <div className="bo-modalActions" data-slot="crear-modalActions">
        <button className="bo-btn bo-btn--ghost" type="button" onClick={onClose} disabled={busy} data-testid="menu-crear-cancel-crop">Cancelar</button>
        <button className="bo-btn bo-btn--primary" type="button" onClick={() => onConfirm({ zoom, offsetX: offset.x, offsetY: offset.y, viewportSize })} disabled={busy || viewportSize <= 0} data-testid="menu-crear-save-crop">
          {busy ? "Procesando..." : "Guardar imagen"}
        </button>
      </div>
    </Modal>
  );
}

function ReorderSectionDragWrapper({ value, className, children }: { value: string; className: string; children: (startDrag: (event: React.PointerEvent<Element>) => void) => React.ReactNode }) {
  const dragControls = useDragControls();
  const startDrag = useMemo(() => (event: React.PointerEvent<Element>) => { dragControls.start(event); }, [dragControls]);
  return (
    <Reorder.Item
      as="div"
      value={value}
      className={className}
      layout="position"
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0.04}
    >
      {children(startDrag)}
    </Reorder.Item>
  );
}

export function CrearPage({ onClose, embedded = false }: { onClose?: () => void; embedded?: boolean } = {}) {
  const H = useMenuEditor({ embedded });
  useErrorToast(H.error);
  const reorderPageContext = usePageContext();
  const reorder = useMenuReorderSettings(
    H.menuId,
    (reorderPageContext.data as { menu?: { id?: number; reorder_settings?: import("../../../../api/types").MenuReorderSettings } | null } | undefined)?.menu?.reorder_settings ?? null,
    H.reportSaveState,
  );

  const {
    error, initialSlider, menuId, isDraft, step, menuType, title, price, subtitles, active, showDishImages, showSectionTabs,
    showMenuPreviewImage, sections, includedCoffee, beverageType, beveragePrice, beverageHasSupplement,
    beverageOptions, menuWeekdays, menuWeekdayBusy, beverageModalOpen, beverageDeleteTarget,
    beverageSupplementPrice, minPartySize, mainLimit, mainLimitNum, comments, importantInfo,
    menuPreviewImageBusy, saveState, busy, hydrated, mobileTab, desktopPreviewOpen,
    desktopPreviewDocked, previewThemeConfig, previewThemeLoading, allergenModal, searchTerms, searchResults,
    sectionLoadingState, menuAITracker, dishImageTarget, dishImageAdvisorDraft, dishImageAdvisorBusy,
    dishImageCropDraft, dishImageBusy, menuPreviewImageAdvisorDraft, menuPreviewImageAdvisorBusy,
    menuPreviewImageCropDraft, menuPreviewImageCropBusy,
    isALaCarte, isSpecial, hasSecondaryBasicsField,
    shouldReduceMotion, sectionOrder,
    dishImageAdvisorPreviewKB, menuPreviewImageAdvisorPreviewKB,
    previewThemeId, previewThemeLabel, previewNeedsUpgrade, previewMenuPayload, previewUrl,
    previewFrameRef, dishImageInputRef, menuPreviewImageInputRef,
    setStep, setMenuType, setTitle, setPrice, setSubtitles, setActive,
    setShowDishImages, setShowSectionTabs, setShowMenuPreviewImage, setSections, setIncludedCoffee, setBeverageType,
    refreshBeverageOptions, setBeverageOptionSelected, setMenuWeekday, createBeverageOption,
    requestBeverageOptionDelete, confirmBeverageOptionDelete, cancelBeverageOptionDelete, closeBeverageModal,
    setBeveragePrice, setBeverageHasSupplement, setBeverageSupplementPrice, setMinPartySize,
    setMainLimit, setMainLimitNum, setComments, setImportantInfo, setSaveState, setBusy,
    setHydrated, setMobileTab, setDesktopPreviewOpen,
    setAllergenModal, setMenuAITracker, setDishImageTarget, setDishImageAdvisorDraft,
    setDishImageAdvisorBusy, setDishImageCropDraft, setDishImageBusy,
    setMenuPreviewImageAdvisorDraft, setMenuPreviewImageAdvisorBusy,
    setMenuPreviewImageCropDraft, setMenuPreviewImageCropBusy, setSearchTerms, setSearchResults,
    setSectionLoadingState, setMenuPreviewImageBusy,
    patchBasics, syncSectionsAndDishes, createDraftAndContinue, addSection, setSectionDessertSource, removeSection,
    updateSection, handleSectionToggle, updateSectionAnnotation, addSectionAnnotation,
    removeSectionAnnotation, setSectionDescriptionsEnabled, moveSection, reorderSections, addDish, updateDish, removeDish,
    reorderDishes, handleSearch, pickDishImage, onDishImageFileSelected, onDishImageAdvisorImprove,
    onDishImageCropConfirm, onPublish,
    openMenuPreviewImagePicker, onMenuPreviewImageFileSelected, onMenuPreviewImageAdvisorImprove,
    onMenuPreviewImageCropConfirm, resolvePersistedDishTarget, moveDishImageAdvisorToCrop,
    moveMenuPreviewImageAdvisorToCrop, closeDishImageAdvisor, closeDishImageCropper,
    closeMenuPreviewImageAdvisor, closeMenuPreviewImageCropper, renderMenuPreviewUploadArea,
    basicsFingerprint, basicsPayload, sectionsFingerprint,
    menuAIDishesById, loadingSectionTitles, toggleSameDayBooking,
    dessertSyncConfirm, confirmDessertSync, cancelDessertSync,
    // Coordination id: special_menu_sections_v1 + special_menu_visibility_v1
    specialMenuSections, specialMenuSectionBusy,
    // Coordination id: special_menu_cta_v1
    specialCta, specialCtaBusy, updateSpecialCta, ctaMenuOptions,
    // Coordination id: special_menu_principales_v1
    specialPrincipalesEnabled, specialPrincipalesBusy, specialPrincipalesSearchTerms, specialPrincipalesSearchResults,
    setSpecialPrincipalesEnabled, searchSpecialPrincipal, addSpecialPrincipal, removeSpecialPrincipal,
    // Coordination id: special_menu_group_booking_v1
    specialGroupMenuEnabled, specialPrincipalesRequired, specialGroupBookingBusy, setSpecialGroupBooking,
    addSpecialMenuSection, updateSpecialMenuSectionTitle, deleteSpecialMenuSection,
    reorderSpecialMenuSections, uploadSpecialMenuSectionImage, clearSpecialMenuSectionImage,
    // Coordination id: special_menu_price_date_v1
    updateSpecialMenuSectionPrice, menuSpecialDate, setMenuSpecialDate, specialDateOptions,
    menuWebPlacement, menuPublicActive, menuVisibilityBusy,
    setMenuWebPlacement, setMenuPublicActive,
  } = H;

  const { pushToast } = useToasts();
  const pageContext = usePageContext();
  const initialEditorTab: "platos" | "configuracion" =
    pageContext.urlParsed?.search?.tab === "configuracion" ? "configuracion" : "platos";
  const [editorTab, setEditorTab] = useState<"platos" | "configuracion">(initialEditorTab);
  const [pendingDishDelete, setPendingDishDelete] = useState<{ sectionClientId: string; dishClientId: string; dishLabel: string } | null>(null);

  const requestDishDelete = useCallback((sectionClientId: string, dishClientId: string, dishLabel: string) => {
    setPendingDishDelete({ sectionClientId, dishClientId, dishLabel });
  }, []);

  // Informacion importante: dynamic per-menu lines edited from the Configuracion
  // tab and rendered by the public templates. Coordination id: menu_important_info_v1
  const addImportantInfoLine = useCallback(() => {
    setImportantInfo((prev) => [...prev, ""]);
  }, [setImportantInfo]);
  const updateImportantInfoLine = useCallback((idx: number, value: string) => {
    setImportantInfo((prev) => prev.map((line, i) => (i === idx ? value : line)));
  }, [setImportantInfo]);
  const removeImportantInfoLine = useCallback((idx: number) => {
    setImportantInfo((prev) => prev.filter((_, i) => i !== idx));
  }, [setImportantInfo]);

  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const [pendingSectionDelete, setPendingSectionDelete] = useState<{ sectionClientId: string; sectionLabel: string } | null>(null);

  // Coordination id: menu_section_kind_presets_v1 - "Añadir seccion" always asks
  // the section type first on conventional closed menus and conventional a la
  // carte menus; special menus keep the old one-click behaviour.
  const [addSectionModalOpen, setAddSectionModalOpen] = useState(false);
  const usesAddSectionModal = !isSpecial;

  const requestAddSection = useCallback(() => {
    if (!usesAddSectionModal) { addSection(); return; }
    console.log("[checkpoint] add_section_modal_opened", `menu_type=${menuType}`);
    setAddSectionModalOpen(true);
  }, [addSection, menuType, usesAddSectionModal]);

  const confirmAddSection = useCallback((selection: AddSectionSelection) => {
    setAddSectionModalOpen(false);
    addSection(selection);
  }, [addSection]);

  // Coordination id: menu_section_delete_v1 (backoffice modal -> DELETE -> DB -> public snapshot)
  const requestSectionDelete = useCallback((sectionClientId: string, sectionLabel: string) => {
    console.log("[checkpoint] section_delete_requested", `section=${sectionClientId}`);
    setPendingSectionDelete({ sectionClientId, sectionLabel });
  }, []);

  const confirmSectionDelete = useCallback(async () => {
    if (!pendingSectionDelete) return;
    const target = sections.find((sec) => sec.clientId === pendingSectionDelete.sectionClientId);
    setPendingSectionDelete(null);
    console.log("[checkpoint] section_delete_confirmed", `section=${target?.id ?? "unsaved"}`);
    if (menuId && target?.id) {
      try {
        const res = await api.menus.gruposV2.deleteSection(menuId, target.id);
        if (!("success" in res) || !res.success) throw new Error("delete failed");
      } catch (err) {
        pushToast({ kind: "error", title: "Error", message: "No se pudo eliminar la sección" });
        console.log("[checkpoint] section_delete_failed", `section=${target.id}`);
        return;
      }
    }
    removeSection(pendingSectionDelete.sectionClientId);
    console.log("[checkpoint] section_delete_persisted", `section=${target?.id ?? "unsaved"}`);
    pushToast({ kind: "success", title: "Seccion eliminada" });
  }, [api, menuId, pendingSectionDelete, pushToast, removeSection, sections]);

  // Coordination id: special_menu_principales_v1 - section waiting for the
  // regular create-dish modal; the new dish is linked to it on save.
  const [principalCreateSectionId, setPrincipalCreateSectionId] = useState<number | null>(null);

  const [sliderPreview, setSliderPreview] = useState<SliderPreviewState>(() => deriveSliderPreview(initialSlider));
  const sliderPreviewMenuPayload = useMemo(
    () => ({ ...previewMenuPayload, slider_mode: sliderPreview.mode, slider_images: sliderPreview.images }),
    [previewMenuPayload, sliderPreview],
  );

  useEffect(() => {
    const win = previewFrameRef.current?.contentWindow;
    if (!win || previewThemeLoading || previewNeedsUpgrade) return;
    win.postMessage({ type: "vc_preview:update", theme_id: previewThemeId, menu_type: normalizeMenuType(menuType), menu: sliderPreviewMenuPayload }, "*");
  }, [menuType, previewFrameRef, previewNeedsUpgrade, previewThemeId, previewThemeLoading, sliderPreviewMenuPayload]);

  const paneLayoutTransition = useMemo(
    () => shouldReduceMotion
      ? { duration: 0 }
      : { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
    [shouldReduceMotion],
  );
  const reorderTransition = useMemo(
    () => shouldReduceMotion
      ? { duration: 0 }
      : { duration: 0.18, ease: [0.2, 0, 0, 1] as const },
    [shouldReduceMotion],
  );
  const reorderWhileDrag = useMemo(
    () => shouldReduceMotion
      ? undefined
      : { borderColor: "rgba(185, 168, 255, 0.56)", boxShadow: "0 16px 34px rgba(8, 10, 20, 0.5)" },
    [shouldReduceMotion],
  );
  const chevronHover = shouldReduceMotion ? undefined : { scale: 1.05 };
  const chevronTapUp = shouldReduceMotion ? undefined : { scale: 0.9, y: -2 };
  const chevronTapDown = shouldReduceMotion ? undefined : { scale: 0.9, y: 2 };

  const sectionOrderDragRefs = useRef<Record<string, (event: React.PointerEvent<Element>) => void>>({});

  const handleReorderSectionStartDrag = (sectionClientId: string, event: React.PointerEvent<Element>) => {
    // The Reorder.Group handles drag via children, so this is a no-op here
    // The actual drag is triggered by the grip button inside MenuSectionEditor
  };

  const menuPreviewUploadDisabled = !menuId || menuPreviewImageBusy || menuPreviewImageAdvisorBusy || menuPreviewImageCropBusy || H.menuPreviewAIGenerating;

  // Coordination id: special_menu_sections_v1 - a "menu especial" is only its
  // image sections: the cards render directly under the panel title, with no
  // extra container, titles or subtitles. Shared by the wizard step and the
  // final editor.
  // Coordination id: special_menu_sections_order_v1 - drag & drop of the image
  // sections. The drop applies the new order to local state first (optimistic,
  // so the HTML preview repaints immediately) and persists it to
  // special_menu_sections.position through reorderSpecialMenuSections, which is
  // the order preactvillacarmen reads back (ORDER BY position).
  const [draggingSectionId, setDraggingSectionId] = useState<number | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<number | null>(null);

  const endSectionDrag = useCallback(() => {
    setDraggingSectionId(null);
    setDragOverSectionId(null);
  }, []);

  const moveSpecialMenuSection = useCallback(
    (fromId: number, toId: number) => {
      if (!fromId || !toId || fromId === toId) return;
      const ids = specialMenuSections.map((section) => section.id);
      const from = ids.indexOf(fromId);
      const to = ids.indexOf(toId);
      if (from < 0 || to < 0) return;
      ids.splice(to, 0, ids.splice(from, 1)[0]);
      console.log(`[checkpoint] special_section_reorder menu_id=${menuId ?? 0} from=${fromId} to=${toId}`);
      void reorderSpecialMenuSections(ids);
    },
    [specialMenuSections, reorderSpecialMenuSections, menuId],
  );

  const specialMenuSectionsBlock = (
    <div className="bo-menuImageSectionsList" data-slot="crear-menuImageSectionsList" data-coordination-id="special_menu_sections_v1" data-testid="menu-crear-special-sections-list">
      {specialMenuSections.map((section) => (
        <MenuImageSectionCard
          key={section.id}
          sectionId={section.id}
          title={section.title}
          imageUrl={section.image_url}
          imageState={section.image_state ?? "empty"}
          busy={!!specialMenuSectionBusy[section.id]}
          dragging={draggingSectionId === section.id}
          dragOver={dragOverSectionId === section.id && draggingSectionId !== section.id}
          rootProps={{
            onDragOver: (event) => {
              if (draggingSectionId == null) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (dragOverSectionId !== section.id) setDragOverSectionId(section.id);
            },
            onDragLeave: () => {
              setDragOverSectionId((current) => (current === section.id ? null : current));
            },
            onDrop: (event) => {
              event.preventDefault();
              if (draggingSectionId != null) moveSpecialMenuSection(draggingSectionId, section.id);
              endSectionDrag();
            },
          }}
          dragHandleProps={{
            draggable: true,
            onDragStart: (event) => {
              setDraggingSectionId(section.id);
              event.dataTransfer.effectAllowed = "move";
              try {
                event.dataTransfer.setData("text/plain", String(section.id));
              } catch {
                /* ignore */
              }
              console.log(`[checkpoint] special_section_drag_started section=${section.id}`);
            },
            onDragEnd: endSectionDrag,
          }}
          onTitleChange={(value) => void updateSpecialMenuSectionTitle(section.id, value)}
          price={section.price ?? null}
          onPriceCommit={(raw) => void updateSpecialMenuSectionPrice(section.id, raw)}
          onPickImage={(file) => void uploadSpecialMenuSectionImage(section.id, file)}
          onClearImage={() => void clearSpecialMenuSectionImage(section.id)}
          onDelete={() => void deleteSpecialMenuSection(section.id)}
        />
      ))}
      <button
        type="button"
        className="bo-btn bo-btn--ghost bo-btn--sm bo-menuImageSectionsAdd"
        onClick={() => void addSpecialMenuSection()}
        disabled={!menuId}
        data-testid="menu-crear-add-special-section"
        data-slot="crear-menuImageSectionsAdd"
      >
        <Plus size={14} /> Añadir sección
      </button>
    </div>
  );

  return (
    <section className={`bo-menuWizardPage${embedded ? " bo-menuWizardPage--embedded" : ""}`} aria-label="Editor de menu" data-testid="menu-crear-page">
      {/* Coordination id: menu_add_modal_chrome_v1 - inside the add-menu modal
          the wizard carries no breadcrumb and no step tracker. */}
      {!embedded ? (
        <Breadcrumbs
          items={[
            { label: "Menus", href: `/app/comida/menus?menutype=${encodeURIComponent(menuTypeQuerySlug(menuType))}` },
            { label: menuTypeFullLabel(menuType), href: `/app/comida/menus?menutype=${encodeURIComponent(menuTypeQuerySlug(menuType))}` },
            { label: title.trim() || "Nuevo menu" },
          ]}
          className="bo-menuWizardBreadcrumbs"
        />
      ) : null}
      <AutosaveToast state={saveState} />

      {!embedded && (step !== 3 || isDraft) ? (
        <div className="bo-stepBars" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1} data-testid="menu-crear-step-progress">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className={`bo-stepBar ${idx === step ? "is-active" : ""} ${idx < step ? "is-done" : ""}`} data-testid={`menu-crear-step-bar-${idx}`} />
          ))}
        </div>
      ) : null}

      {/* Step 0: Menu Type Selection */}
      {step === 0 ? (
        <div className="bo-menuWizardPanel" data-slot="crear-menuWizardPanel">
          <h2 className="bo-sectionTitle" data-slot="menu-crear-tipo-menu">Tipo de menu</h2>
          <p className="bo-typeIntro" data-slot="crear-typeIntro">Elige una base para empezar. Luego podras editar todos los detalles del menu.</p>
          <div className="bo-typeGrid" data-slot="crear-typeGrid">
            {H.isSpecial !== undefined && menuTypeOptions.map((opt) => {
              const optData = MENU_TYPES.find((p) => String(p.value) === opt.value) ?? MENU_TYPES[0];
              const Icon = optData.icon || Settings2;
              const isSelected = menuType === normalizeMenuType(opt.value);
              return (
                <button
                  key={opt.value}
                  className={`bo-panel bo-typeCard ${isSelected ? "is-selected" : ""}`}
                  type="button"
                  disabled={!optData.enabled || busy}
                  onClick={() => setMenuType(normalizeMenuType(opt.value))}
                  aria-pressed={isSelected}
                  data-testid={`menu-crear-type-card-${opt.value}`}
                >
                  <div className="bo-typeCardTop" data-slot="crear-typeCardTop">
                    <div className="bo-typeIconWrap" aria-hidden="true" data-slot="crear-typeIconWrap"><Icon size={18} /></div>
                    <div className={`bo-typeState ${isSelected ? "is-selected" : ""}`} data-slot="crear-div">
                      {isSelected ? <Check size={13} /> : null}
                      {isSelected ? "Seleccionado" : "Plantilla"}
                    </div>
                  </div>
                  <div className="bo-typeTitle" data-slot="crear-typeTitle">{opt.label}</div>
                  <div className="bo-typeDesc" data-slot="crear-typeDesc">{optData.description}</div>
                </button>
              );
            })}
          </div>
          <div className="bo-menuWizardActions bo-menuWizardActions--right" data-slot="crear-menuWizardActions--right">
            <button className="bo-btn bo-btn--primary" type="button" disabled={busy} onClick={() => void createDraftAndContinue()} data-testid="menu-crear-continue-type">
              Continuar
            </button>
          </div>
        </div>
      ) : null}

      {/* Step 1: Basic Data */}
      {step === 1 ? (
        <div className="bo-menuWizardPanel" data-slot="crear-menuWizardPanel">
          <h2 className="bo-sectionTitle" data-slot="menu-crear-datos-basicos">Datos basicos</h2>
          <div className="bo-form bo-form--menuWizard bo-form--menuWizardBasics" data-slot="crear-form--menuWizardBasics">
            <div className={`bo-menuBasicsMainRow ${hasSecondaryBasicsField ? "" : "is-single"}`} data-slot="crear-div">
              <div className="bo-field bo-menuBasicsField bo-menuBasicsField--title" data-slot="crear-menuBasicsField--title">
                <div className="bo-label" data-slot="crear-label">Titulo</div>
                <AutosaveInput className="bo-input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="menu-crear-title-input" />
              </div>
              {!isALaCarte && !isSpecial ? (
                <div className="bo-field bo-menuBasicsField bo-menuBasicsField--price" data-slot="crear-menuBasicsField--price">
                  <div className="bo-label" data-slot="crear-label">Precio</div>
                  <AutosaveInput className="bo-input" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" data-testid="menu-crear-price-input" />
                </div>
              ) : null}
            </div>

            {!isSpecial ? (
              <div className="bo-field bo-field--full" data-slot="crear-field--full">
                <div className="bo-label" data-slot="crear-label">Subtitulos</div>
                <div className="bo-stackFields" data-slot="crear-stackFields">
                  {subtitles.map((line, idx) => (
                    <div key={`subtitle-${idx}`} className="bo-inlineField" data-slot="crear-inlineField">
                      <AutosaveInput className="bo-input" value={line} onChange={(e) => { const next = [...subtitles]; next[idx] = e.target.value; setSubtitles(next); }} data-testid={`menu-crear-subtitle-input-${idx}`} />
                      <button className="bo-btn bo-btn--ghost bo-inlineFieldIconBtn" type="button" aria-label={`Eliminar subtitulo ${idx + 1}`} disabled={subtitles.length <= 1} onClick={() => setSubtitles((prev) => prev.filter((_, i) => i !== idx))} data-testid={`menu-crear-subtitle-delete-${idx}`}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <button className="bo-btn bo-btn--ghost bo-btn--sm bo-subtitleAddBtn" type="button" onClick={() => setSubtitles((prev) => [...prev, ""])} data-testid="menu-crear-subtitle-add">
                    <Plus size={14} /> Añadir subtitulo
                  </button>
                </div>
              </div>
            ) : null}

            {!isSpecial ? (
              <div className="bo-field" data-slot="crear-field">
                <div className="bo-label" data-slot="crear-label">Cambiar tipo de menu</div>
                <Select className="bo-menuSettingSelect" value={String(menuType)} onChange={(value) => setMenuType(normalizeMenuType(value))} options={menuTypeOptions} size="sm" ariaLabel="Seleccionar tipo de menu" />
              </div>
            ) : null}

            <div className="bo-menuBasicsSwitchRow" data-slot="crear-menuBasicsSwitchRow">
              <div className="bo-field" data-slot="crear-field">
                <div className="bo-label" data-slot="crear-label">Añadir foto preview</div>
                <Select className="bo-menuSettingSelect" value={showMenuPreviewImage ? "with_preview" : "without_preview"} onChange={(value) => setShowMenuPreviewImage(value === "with_preview")} options={menuPreviewVisibilityOptions} size="sm" ariaLabel="Visibilidad de foto preview" />
              </div>
            </div>

            {renderMenuPreviewUploadArea()}

            <div className="bo-menuBasicsSwitchRow" data-slot="crear-menuBasicsSwitchRow">
              <label className="bo-menuBasicsActiveToggle" data-slot="menu-crear-activo-label">
                <span className="bo-label" data-slot="crear-label">Activo</span>
                <Switch checked={active} onCheckedChange={setActive} />
                <span className="bo-mutedText" data-slot="crear-mutedText">{active ? "Activo" : "No activo"}</span>
              </label>
            </div>
          </div>

          <div className="bo-menuWizardActions bo-menuWizardActions--centered" data-slot="crear-menuWizardActions">
            <button className="bo-btn bo-btn--ghost bo-menuWizardActionsBack" type="button" onClick={() => setStep(0)} data-testid="menu-crear-step1-back">Volver</button>
            <button
              className="bo-btn bo-btn--primary" type="button"
              onClick={() => {
                if (!title.trim()) { pushToast({ kind: "error", title: "Titulo", message: "El titulo es obligatorio" }); return; }
                if (isSpecial) setStep(4);
                else setStep(2);
              }}
              data-testid="menu-crear-step1-continue"
            >
              Continuar
            </button>
          </div>
        </div>
      ) : null}

      {/* Step 2: Sections */}
      {step === 2 ? (
        <div className="bo-menuWizardPanel" data-slot="crear-menuWizardPanel">
          <h2 className="bo-sectionTitle" data-slot="menu-crear-secciones-menu">Secciones del menu</h2>
          <Reorder.Group axis="y" values={sectionOrder} onReorder={reorderSections} className="bo-sectionsBoard bo-reorderGroup">
            {sections.map((sec, idx) => (
              <ReorderSectionDragWrapper key={sec.clientId} value={sec.clientId} className="bo-sectionCard bo-reorderItem">
                {(startDrag) => (
                  <div className="bo-sectionCardHead" data-slot="crear-sectionCardHead">
                    <div className="bo-sectionReorder" data-slot="crear-sectionReorder">
                      <div className="bo-sectionMoveControls" data-slot="crear-sectionMoveControls">
                        <motion.button className="bo-sectionMoveBtn" type="button" aria-label={`Subir seccion ${sec.title || idx + 1}`} disabled={idx === 0} whileHover={chevronHover} whileTap={chevronTapUp} onPointerDown={(event) => event.stopPropagation()} onClick={() => moveSection(idx, idx - 1)} data-testid={`menu-crear-section-move-up-${idx}`}>
                          <ChevronUp size={14} />
                        </motion.button>
                        <motion.button className="bo-sectionMoveBtn" type="button" aria-label={`Bajar seccion ${sec.title || idx + 1}`} disabled={idx === sections.length - 1} whileHover={chevronHover} whileTap={chevronTapDown} onPointerDown={(event) => event.stopPropagation()} onClick={() => moveSection(idx, idx + 1)} data-testid={`menu-crear-section-move-down-${idx}`}>
                          <ChevronDown size={14} />
                        </motion.button>
                      </div>
                      <button className="bo-sectionDrag" type="button" aria-label={`Arrastrar seccion ${sec.title || idx + 1}`} onPointerDown={(event) => { event.preventDefault(); startDrag(event); }} data-testid={`menu-crear-section-drag-${idx}`}>
                        <GripVertical size={18} />
                      </button>
                    </div>
                    <AutosaveInput className="bo-input" value={sec.title} onChange={(e) => updateSection(sec.clientId, { title: e.target.value })} data-testid={`menu-crear-section-title-input-${idx}`} />
                    <button className="bo-btn bo-btn--ghost" type="button" aria-label={`Eliminar sección ${sec.title || idx + 1}`} disabled={sections.length <= 1} onClick={() => removeSection(sec.clientId)} data-testid={`menu-crear-section-delete-${idx}`}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </ReorderSectionDragWrapper>
            ))}
          </Reorder.Group>

          <div className="bo-menuWizardActions" data-slot="crear-menuWizardActions">
            <button className="bo-btn bo-btn--ghost" type="button" onClick={requestAddSection} data-testid="menu-crear-add-section">
              <Plus size={14} /> Añadir sección
            </button>
            <div className="bo-menuWizardActionsRight" data-slot="crear-menuWizardActionsRight">
              <button className="bo-btn bo-btn--ghost" type="button" onClick={() => setStep(1)} data-testid="menu-crear-step2-back">Volver</button>
              <button className="bo-btn bo-btn--primary" type="button" onClick={() => setStep(3)} data-testid="menu-crear-step2-continue">Continuar</button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Step 3: Final Editor */}
      {step === 3 ? (
        <div
          className={[
            "bo-menuWizardFinal",
            editorTab === "configuracion" ? "is-configActive" : "is-platosActive",
            desktopPreviewOpen ? "is-previewOpen" : "is-previewHidden",
            desktopPreviewDocked ? "" : "is-previewUndocked",
          ].filter(Boolean).join(" ")}
          data-slot="menu-crear-final-editor-wrapper"
        >
          <div className="bo-menuEditorTabs" data-testid="menu-crear-editor-tabs">
            <Tabs
              tabs={[
                { id: "platos", label: "Platos", href: "#" },
                { id: "configuracion", label: "Configuración", href: "#" },
              ]}
              activeId={editorTab}
              ariaLabel="Secciones del editor"
              mode="button"
              onNavigate={(_href, id) => {
                const next: "platos" | "configuracion" = id === "configuracion" ? "configuracion" : "platos";
                setEditorTab(next);
                const url = new URL(window.location.href);
                url.searchParams.set("tab", next);
                window.history.replaceState({}, "", url.pathname + url.search);
              }}
            />
          </div>

          <div className="bo-previewDesktopSwitch" data-testid="menu-crear-preview-toggle">
            <span className="bo-previewDesktopSwitchLabel" data-slot="crear-previewDesktopSwitchLabel"><Eye size={14} aria-hidden="true" /> Preview web</span>
            <Switch
              checked={desktopPreviewOpen}
              onCheckedChange={setDesktopPreviewOpen}
              aria-label={desktopPreviewOpen ? "Ocultar preview web" : "Mostrar preview web"}
              data-testid="menu-crear-preview-switch"
              data-coordination-id="menu-editor-preview-open-v1"
            />
          </div>

          <motion.div layout transition={paneLayoutTransition} className={`bo-editorPane bo-editorPane--platos ${mobileTab === "editor" ? "is-mobileActive" : ""}`} data-testid="menu-crear-editor-pane">
            {isSpecial ? (
              <Panel className="bo-accordionSection bo-sectionsEditor" data-slot="crear-sectionsEditor" title="Contenido del menu especial">
                {specialMenuSectionsBlock}
              </Panel>
            ) : !hydrated ? (
              <div className="bo-sectionsEditor" aria-live="polite" aria-busy="true" data-slot="crear-sectionsEditor">
                {loadingSectionTitles.map((sectionTitle, idx) => (
                  <Panel key={`section-loading-${idx}`} className="bo-accordionSection" data-slot="crear-accordionSection" title={sectionTitle}>
                    <LoadingSpinner centered size="sm" label="Cargando platos..." />
                  </Panel>
                ))}
              </div>
            ) : (
              <>
                <Reorder.Group axis="y" values={sectionOrder} onReorder={reorderSections} className="bo-sectionsEditor bo-reorderGroup">
                {sections.map((sec, secIdx) => (
                  <MenuSectionEditor
                    key={sec.clientId}
                    sec={sec}
                    secIdx={secIdx}
                    sectionsCount={sections.length}
                    isALaCarte={isALaCarte}
                    showDishImages={showDishImages}
                    showSectionTabs={showSectionTabs}
                    reorderTransition={reorderTransition}
                    reorderWhileDrag={reorderWhileDrag}
                    chevronHover={chevronHover}
                    chevronTapUp={chevronTapUp}
                    chevronTapDown={chevronTapDown}
                    moveSection={moveSection}
                    handleSectionToggle={handleSectionToggle}
                    updateSection={updateSection}
                    reorderDishes={reorderDishes}
                    setAllergenModal={setAllergenModal}
                    requestDishDelete={requestDishDelete}
                    requestSectionDelete={requestSectionDelete}
                    setSectionDessertSource={setSectionDessertSource}
                    updateDish={updateDish}
                    updateSectionAnnotation={updateSectionAnnotation}
                    addSectionAnnotation={addSectionAnnotation}
                    removeSectionAnnotation={removeSectionAnnotation}
                    setSectionDescriptionsEnabled={setSectionDescriptionsEnabled}
                    pickDishImage={pickDishImage}
                    addDish={addDish}
                    handleSearch={handleSearch}
                    searchTerm={searchTerms[sec.clientId] || ""}
                    searchItems={searchResults[sec.clientId] ?? []}
                    sectionLoadingState={sectionLoadingState[sec.clientId]}
                    onReorderSectionStartDrag={handleReorderSectionStartDrag}
                    toggleSameDayBooking={toggleSameDayBooking}
                    sectionsReorderEnabled={reorder.settings.sections_reorder_enabled}
                    dishesReorderEnabled={reorder.settings.dishes_reorder_enabled}
                  />
                ))}                </Reorder.Group>
                <div className="bo-menuWizardActions bo-menuWizardActions--platosAddSection" data-testid="menu-crear-platos-add-section-row">
                  <button className="bo-btn bo-btn--ghost" type="button" onClick={requestAddSection} data-testid="menu-crear-platos-add-section">
                    <Plus size={14} /> Añadir sección
                  </button>
                </div>
              </>
            )}

            {isDraft ? (
              <div className="bo-menuWizardActions bo-menuWizardActions--publishDraft" data-testid="menu-crear-publish-panel">
                <button className="bo-btn bo-btn--primary" type="button" disabled={busy} onClick={() => void onPublish()} data-testid="menu-crear-publish-btn">
                  {busy ? "Publicando..." : "Publicar borrador"}
                </button>
              </div>
            ) : null}
          </motion.div>

          <motion.div layout transition={paneLayoutTransition} className={`bo-editorPane bo-editorPane--config ${editorTab === "configuracion" ? "is-mobileActive" : ""}`} data-testid="menu-crear-editor-pane-config">
              <motion.div layout transition={paneLayoutTransition} className="bo-panel bo-menuEditorHead" data-testid="menu-crear-editor-panel">
                <div className="bo-panelHead" data-slot="crear-panelHead">
                  <div data-slot="crear-div">
                    <div className="bo-panelTitle" data-slot="crear-panelTitle">Editor de menu</div>
                    <div className="bo-panelMeta" data-slot="crear-panelMeta">Titulo, subtitulos, precio y estado siguen editables</div>
                  </div>
                </div>
                <div className="bo-panelBody bo-form bo-form--menuWizard bo-form--menuWizardBasics" data-slot="crear-form--menuWizardBasics">
                  <div className={`bo-menuBasicsMainRow ${hasSecondaryBasicsField ? "" : "is-single"}`} data-slot="crear-div">
                    <div className="bo-field bo-menuBasicsField bo-menuBasicsField--title" data-slot="crear-menuBasicsField--title">
                      <div className="bo-label" data-slot="crear-label">Titulo</div>
                      <AutosaveInput className="bo-input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="menu-crear-final-title-input" />
                    </div>
                    {!isALaCarte && !isSpecial ? (
                      <div className="bo-field bo-menuBasicsField bo-menuBasicsField--price" data-slot="crear-menuBasicsField--price">
                        <div className="bo-label" data-slot="crear-label">Precio</div>
                        <AutosaveInput className="bo-input" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" data-testid="menu-crear-final-price-input" />
                      </div>
                    ) : null}
                  </div>
                  <MenuPublicSEOSettings menuId={menuId} title={title} onSaveState={H.reportSaveState} />
                  <FadeSeparator testId={isSpecial ? "menu-crear-config-sep-title-preview" : "menu-crear-config-sep-seo"} />
                  {!isSpecial ? (
                    <div className="bo-field bo-field--full" data-slot="crear-field--full">
                      <div className="bo-label" data-slot="crear-label">Subtitulos</div>
                      <div className="bo-stackFields" data-slot="crear-stackFields">
                        {subtitles.map((line, idx) => (
                          <div key={`subtitle-final-${idx}`} className="bo-inlineField" data-slot="crear-inlineField">
                            <AutosaveInput className="bo-input" value={line} onChange={(e) => { const next = [...subtitles]; next[idx] = e.target.value; setSubtitles(next); }} data-testid={`menu-crear-final-subtitle-input-${idx}`} />
                            <button className="bo-btn bo-btn--ghost bo-inlineFieldIconBtn" type="button" aria-label={`Eliminar subtitulo ${idx + 1}`} disabled={subtitles.length <= 1} onClick={() => setSubtitles((prev) => prev.filter((_, i) => i !== idx))} data-testid={`menu-crear-final-subtitle-delete-${idx}`}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                        <button className="bo-btn bo-btn--ghost bo-btn--sm bo-subtitleAddBtn" type="button" onClick={() => setSubtitles((prev) => [...prev, ""])} data-testid="menu-crear-final-subtitle-add">
                          <Plus size={14} /> Añadir subtitulo
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-subtitles-dishes" /> : null}
                  {!isSpecial ? (
                    <div className="bo-field" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Visibilidad de platos</div>
                      <Select className="bo-menuSettingSelect" value={showDishImages ? "with_image" : "without_image"} onChange={(value) => setShowDishImages(value === "with_image")} options={dishVisibilityOptions} size="sm" ariaLabel="Visibilidad de platos en preview" />
                    </div>
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-dishes-tabs" /> : null}
                  {!isSpecial ? (
                    <div className="bo-field bo-field--inline" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Visibilidad con pestañas</div>
                      <Switch checked={showSectionTabs} onCheckedChange={setShowSectionTabs} data-testid="menu-crear-section-tabs-switch" />
                    </div>
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-tabs-reorder" /> : null}
                  {!isSpecial ? (
                    <MenuReorderSettings menuId={menuId} settings={reorder.settings} busyKey={reorder.busyKey} onChange={(k, v) => void reorder.update(k, v)} />
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-tabs-cta" /> : null}
                  {/* Coordination id: menu_section_cta_v1 */}
                  {!isSpecial ? (
                    <MenuSectionCtaSettings
                      menuId={menuId}
                      sections={sections}
                      onSaveState={H.reportSaveState}
                      onSectionCtaSaved={(sectionId, cta) => setSections((prev) => prev.map((row) => (row.id === sectionId ? { ...row, cta } : row)))}
                    />
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-tabs-slider" /> : null}
                  {!isSpecial ? <MenuSliderPanel menuId={menuId} initialSlider={initialSlider} onSliderChange={setSliderPreview} onSaveState={H.reportSaveState} /> : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-display-preview" /> : null}
                  <div className="bo-field" data-slot="crear-field">
                    <div className="bo-label" data-slot="crear-label">Añadir foto preview</div>
                    <Select className="bo-menuSettingSelect" value={showMenuPreviewImage ? "with_preview" : "without_preview"} onChange={(value) => setShowMenuPreviewImage(value === "with_preview")} options={menuPreviewVisibilityOptions} size="sm" ariaLabel="Visibilidad de foto preview en editor final" />
                  </div>
                  {renderMenuPreviewUploadArea()}
                  {isSpecial ? <FadeSeparator testId="menu-crear-config-sep-preview-date" /> : null}
                  {isSpecial ? (
                    <div className="bo-field" data-slot="crear-field" data-coordination-id="special_menu_price_date_v1">
                      <div className="bo-label" data-slot="crear-label">Fecha especial</div>
                      <Select
                        className="bo-menuSettingSelect"
                        value={String(menuSpecialDate?.id ?? 0)}
                        onChange={(value) => void setMenuSpecialDate(Number(value))}
                        options={[
                          { value: "0", label: "Sin fecha especial" },
                          ...specialDateOptions.map((entry) => ({ value: String(entry.id), label: `${entry.date}${entry.title ? ` · ${entry.title}` : ""}${entry.prereserva_enabled ? " · prereserva" : ""}` })),
                        ]}
                        size="sm"
                        ariaLabel="Fecha especial del menu"
                        data-testid="menu-crear-special-date-select"
                      />
                      {menuSpecialDate?.prereserva_enabled ? <p className="bo-menuSpecialDateHint" data-testid="menu-crear-special-date-prereserva">Esta fecha requiere prereserva.</p> : null}
                    </div>
                  ) : null}
                  {isSpecial ? <FadeSeparator testId="menu-crear-config-sep-date-cta" /> : null}
                  {isSpecial ? (
                    <SpecialMenuCtaSettings
                      config={specialCta}
                      busy={specialCtaBusy}
                      menuOptions={ctaMenuOptions.map((m) => ({ value: String(m.id), label: m.menu_title || `Menu ${m.id}` }))}
                      specialDateOptions={specialDateOptions.map((entry) => ({ value: String(entry.id), label: `${entry.date}${entry.title ? ` · ${entry.title}` : ""}` }))}
                      onChange={updateSpecialCta}
                    />
                  ) : null}
                  {isSpecial ? <FadeSeparator testId="menu-crear-config-sep-group-booking" /> : null}
                  {isSpecial ? (
                    <SpecialMenuGroupBookingSettings
                      groupMenuEnabled={specialGroupMenuEnabled}
                      principalesRequired={specialPrincipalesRequired}
                      principalesAvailable={specialPrincipalesEnabled && specialMenuSections.some((sec) => (sec.principales ?? []).length > 0)}
                      busy={specialGroupBookingBusy || !menuId}
                      onChangeGroupMenuEnabled={(enabled) => void setSpecialGroupBooking({ groupMenuEnabled: enabled, principalesRequired: enabled ? specialPrincipalesRequired : false })}
                      onChangePrincipalesRequired={(required) => void setSpecialGroupBooking({ groupMenuEnabled: specialGroupMenuEnabled, principalesRequired: required })}
                    />
                  ) : null}
                  {isSpecial ? <FadeSeparator testId="menu-crear-config-sep-cta-principales" /> : null}
                  {isSpecial ? (
                    <SpecialMenuPrincipalesSettings
                      enabled={specialPrincipalesEnabled}
                      busy={specialPrincipalesBusy || !menuId}
                      sections={specialMenuSections.map((sec) => ({ id: sec.id, title: sec.title, principales: sec.principales ?? [] }))}
                      searchTerms={specialPrincipalesSearchTerms}
                      searchResults={specialPrincipalesSearchResults}
                      onToggle={(enabled) => void setSpecialPrincipalesEnabled(enabled)}
                      onSearch={searchSpecialPrincipal}
                      onPick={(sectionId, item) => void addSpecialPrincipal(sectionId, item.id)}
                      onRemove={(sectionId, dishId) => void removeSpecialPrincipal(sectionId, dishId)}
                      onCreateDish={setPrincipalCreateSectionId}
                    />
                  ) : null}
                  {isSpecial ? <FadeSeparator testId="menu-crear-config-sep-cta-active" /> : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-settings-type" /> : null}
                  {!isSpecial ? (
                    <div className="bo-field" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Cambiar tipo de menu</div>
                      <Select className="bo-menuSettingSelect" value={String(menuType)} onChange={(value) => setMenuType(normalizeMenuType(value))} options={menuTypeOptions} size="sm" ariaLabel="Seleccionar tipo de menu en editor final" />
                    </div>
                  ) : null}
                  {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-type-active" /> : null}
                  <div className="bo-menuBasicsSwitchRow" data-slot="crear-menuBasicsSwitchRow">
                    <label className="bo-menuBasicsActiveToggle" data-slot="menu-crear-activo-label">
                      <span className="bo-label" data-slot="crear-label">Activo</span>
                      <Switch checked={active} onCheckedChange={setActive} />
                      <span className="bo-mutedText" data-slot="crear-mutedText">{active ? "Activo" : "No activo"}</span>
                    </label>
                  </div>
                </div>
              </motion.div>

              <FadeSeparator testId="menu-crear-config-sep-editor-weekday" />

              {/* Coordination id: menu_weekday_availability_v1 - weekly calendar
                  available for every menu type, saved over the group-menus-v2
                  socket. */}
              <motion.div layout transition={paneLayoutTransition} className="bo-panel bo-settingsPanel" data-testid="menu-crear-weekday-panel">
                <div className="bo-panelHead" data-slot="crear-weekdayPanelHead">
                  <div className="bo-panelTitle" data-slot="crear-weekdayPanelTitle"><CalendarDays size={15} /> Calendario semanal</div>
                  <div className="bo-panelMeta" data-slot="crear-weekdayPanelMeta">Días en que se sirve este menú</div>
                </div>
                <div className="bo-panelBody bo-configWeekdayGrid" data-slot="crear-weekdayGrid" data-coordination-id="menu_weekday_availability_v1">
                  <WeekdayGrid
                    days={WEEKDAYS}
                    selected={menuWeekdays}
                    onToggle={(weekday) => setMenuWeekday(weekday, !menuWeekdays[weekday])}
                    busy={menuWeekdayBusy}
                    disabled={!menuId}
                    testIdPrefix="menu-crear-weekday"
                    slotPrefix="menu-crear-weekday"
                  />
                </div>
              </motion.div>

              <FadeSeparator testId="menu-crear-config-sep-weekday-visibility" />

              {/* Coordination id: special_menu_schedule_v1 */}
              {isSpecial ? (
                <>
                  <motion.div layout transition={paneLayoutTransition} className="bo-panel bo-settingsPanel" data-testid="menu-crear-schedule-panel">
                    <div className="bo-panelHead" data-testid="menu-crear-schedule-head">
                      <div className="bo-panelTitle" data-testid="menu-crear-schedule-title"><CalendarDays size={15} data-testid="menu-crear-schedule-icon" /> Fechas del menú y de su página</div>
                      <div className="bo-panelMeta" data-testid="menu-crear-schedule-meta">La misma ruta sirve para todos los años</div>
                    </div>
                    <div className="bo-panelBody" data-testid="menu-crear-schedule-body">
                      <SpecialMenuScheduleSettings menuId={menuId} published={active && menuPublicActive && !isDraft} onSaveState={H.reportSaveState} />
                    </div>
                  </motion.div>
                  <FadeSeparator testId="menu-crear-config-sep-schedule-visibility" />
                </>
              ) : null}

              {/* Coordination id: special_menu_visibility_v1 - the visibility
                  dropdown lives in the configuracion tab so it sits next to
                  the rest of the menu settings, and it is rendered for every
                  menu type so the backoffice can keep behaviour consistent
                  across closed / carta / special menus. */}
              <motion.div layout transition={paneLayoutTransition} className="bo-panel bo-settingsPanel" data-testid="menu-crear-visibility-panel">
                <div className="bo-panelHead" data-slot="crear-panelHead">
                  <div className="bo-panelTitle" data-slot="crear-panelTitle"><Eye size={15} /> Visibilidad publica</div>
                  <div className="bo-panelMeta" data-slot="crear-panelMeta">Activa el menu y elige donde aparece en la web</div>
                </div>
                <div className="bo-panelBody" data-slot="crear-visibilityPanelBody">
                  <MenuVisibilityPanel
                    menuId={menuId}
                    placement={menuWebPlacement}
                    active={menuPublicActive}
                    busy={menuVisibilityBusy}
                    onChangePlacement={(value) => void setMenuWebPlacement(value)}
                    onChangeActive={(checked) => void setMenuPublicActive(checked)}
                  />
                </div>
              </motion.div>

              {!isSpecial ? <FadeSeparator testId="menu-crear-config-sep-visibility-settings" /> : null}
              {!isSpecial ? (
                <motion.div layout transition={paneLayoutTransition} className="bo-panel bo-settingsPanel">
                  <div className="bo-panelHead" data-slot="crear-panelHead">
                    <div className="bo-panelTitle" data-slot="crear-panelTitle"><Settings2 size={15} /> Configuración</div>
                  </div>
                  <div className="bo-panelBody bo-form bo-form--menuWizard" data-slot="crear-form--menuWizard">
                    <div className="bo-field" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Bebida</div>
                      <Select className="bo-menuSettingSelect" value={beverageType} onChange={setBeverageType} options={beverageTypeOptions} size="sm" ariaLabel="Tipo de bebida" />
                    </div>
                    {beverageType === "opcion" || beverageType === "ilimitada" ? (
                      <div className="bo-field" data-slot="crear-field">
                        <div className="bo-label" data-slot="crear-label">Bebidas incluidas</div>
                        <div className="bo-beverageIconRow" data-testid="menu-crear-beverage-icon-row">
                          {beverageOptions.filter((option) => option.selected).map((option) => {
                            const Icon = beverageIconForSlug(option.slug);
                            return (
                              <span
                                key={option.id}
                                className="bo-beverageIconChip is-selected"
                                title={option.name}
                                data-testid={`menu-crear-beverage-icon-${option.slug}`}
                              >
                                <Icon size={16} />
                              </span>
                            );
                          })}
                          <button
                            type="button"
                            className="bo-btn bo-btn--ghost bo-btn--sm bo-beverageAddBtn"
                            onClick={refreshBeverageOptions}
                            data-testid="menu-crear-beverage-add-plus"
                            aria-label="Gestionar bebidas incluidas"
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>
                    ) : null}
                    {beverageType !== "no_incluida" ? (
                      <div className="bo-field" data-slot="crear-field">
                        <div className="bo-label" data-slot="crear-label">Precio por persona</div>
                        <AutosaveInput className="bo-input" value={beveragePrice} onChange={(e) => setBeveragePrice(e.target.value)} inputMode="decimal" data-testid="menu-crear-beverage-price-input" />
                      </div>
                    ) : null}
                    {beverageType === "ilimitada" ? (
                      <>
                        <div className="bo-field" data-slot="crear-field">
                          <div className="bo-label" data-slot="crear-label">Tiene suplemento</div>
                          <Switch checked={beverageHasSupplement} onCheckedChange={setBeverageHasSupplement} />
                        </div>
                        {beverageHasSupplement ? (
                          <div className="bo-field" data-slot="crear-field">
                            <div className="bo-label" data-slot="crear-label">Valor suplemento</div>
                            <AutosaveInput className="bo-input" value={beverageSupplementPrice} onChange={(e) => setBeverageSupplementPrice(e.target.value)} inputMode="decimal" data-testid="menu-crear-beverage-supplement-price-input" />
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    <div className="bo-field" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Minimo personas para reservar</div>
                      <AutosaveInput className="bo-input" value={minPartySize} onChange={(e) => setMinPartySize(e.target.value)} inputMode="numeric" data-testid="menu-crear-min-party-size-input" />
                    </div>
                    <div className="bo-field bo-mainLimitGroup" data-slot="crear-field-main-limit-group">
                      <div className="bo-field bo-field--inline" data-slot="crear-field--inline">
                        <div className="bo-label" style={{ marginRight: "auto" }} data-slot="crear-label">Limite maximo de principales por mesa</div>
                        <Switch checked={mainLimit} onCheckedChange={setMainLimit} data-testid="menu-crear-main-limit-switch" />
                      </div>
                      {mainLimit ? (
                        <div className="bo-field bo-mainLimitCounterField" data-slot="crear-field-main-limit-number">
                          <PlusMinusCounter
                            label="Número maximo de principales por mesa"
                            value={Math.max(1, Number.parseInt(mainLimitNum || "1", 10) || 1)}
                            onDecrease={() => setMainLimitNum(String(Math.max(1, (Number.parseInt(mainLimitNum || "1", 10) || 1) - 1)))}
                            onIncrease={() => setMainLimitNum(String(Math.max(1, (Number.parseInt(mainLimitNum || "1", 10) || 1) + 1)))}
                            canDecrease={(Number.parseInt(mainLimitNum || "1", 10) || 1) > 1}
                            decrementAriaLabel="Reducir número máximo de principales por mesa"
                            incrementAriaLabel="Aumentar número máximo de principales por mesa"
                          />
                        </div>
                      ) : null}
                    </div>
                    <div className="bo-field bo-field--inline bo-coffeeField" data-slot="crear-field">
                      <div className="bo-label" data-slot="crear-label">Cafe incluido</div>
                      <Switch checked={includedCoffee} onCheckedChange={setIncludedCoffee} data-testid="menu-crear-coffee-switch" />
                    </div>
                    <div className="bo-field bo-field--full" data-slot="crear-field--full">
                      <div className="bo-label" data-slot="crear-label">Comentarios</div>
                      <AutosaveInput multiline className="bo-input bo-textarea" value={comments.join("\n")} onChange={(e) => setComments(e.target.value.split("\n"))} placeholder="Añade comentarios..." rows={2} style={{ minHeight: "60px", resize: "vertical" }} data-testid="menu-crear-comments-textarea" />
                    </div>
                    <div className="bo-field bo-field--full" data-slot="crear-importantInfoField" data-coordination-id="menu_important_info_v1">
                      <div className="bo-label" data-slot="crear-importantInfoLabel">Información importante</div>
                      <div className="bo-stackFields" data-slot="crear-importantInfoStackFields">
                        {importantInfo.map((line, idx) => (
                          <div key={`important-info-${idx}`} className="bo-inlineField" data-slot="crear-importantInfoInlineField">
                            <AutosaveInput multiline
                              className="bo-input bo-textarea"
                              value={line}
                              onChange={(e) => updateImportantInfoLine(idx, e.target.value)}
                              placeholder="Información importante"
                              rows={2}
                              style={{ minHeight: "2.8em", fontSize: "16px", resize: "vertical" }}
                              data-testid={`menu-crear-important-info-textarea-${idx}`}
                            />
                            <button
                              className="bo-btn bo-btn--ghost bo-inlineFieldIconBtn"
                              type="button"
                              aria-label={`Eliminar informacion importante ${idx + 1}`}
                              disabled={importantInfo.length <= 1}
                              onClick={() => removeImportantInfoLine(idx)}
                              data-testid={`menu-crear-important-info-delete-${idx}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                        <button
                          className="bo-btn bo-btn--ghost bo-btn--sm bo-commentAddBtn"
                          type="button"
                          onClick={addImportantInfoLine}
                          data-testid="menu-crear-important-info-add"
                        >
                          <Plus size={14} /> Añadir información importante
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </motion.div>

          <MenuPreview
            previewThemeLoading={previewThemeLoading}
            previewNeedsUpgrade={previewNeedsUpgrade}
            previewThemeLabel={previewThemeLabel}
            previewThemeId={previewThemeId}
            menuType={menuType}
            previewMenuPayload={sliderPreviewMenuPayload}
            previewUrl={previewUrl}
            mobileTab={mobileTab}
            onMobileTabChange={setMobileTab}
            previewFrameRef={previewFrameRef}
          />
        </div>
      ) : null}

      {/* Step 4: Special Menu Image Sections */}
      {step === 4 && isSpecial ? (
        <div className="bo-menuWizardPanel" data-slot="crear-menuWizardPanel">
          <h2 className="bo-sectionTitle" data-slot="menu-crear-contenido-menu-especial">Contenido del menu especial</h2>
          {specialMenuSectionsBlock}

          <div className="bo-menuWizardActions" data-slot="crear-menuWizardActions">
            <button className="bo-btn bo-btn--ghost" type="button" onClick={() => setStep(1)} data-testid="menu-crear-step4-back">Volver</button>
            <button className="bo-btn bo-btn--primary" type="button" onClick={() => setStep(3)} data-testid="menu-crear-step4-continue">Continuar al editor</button>
          </div>
        </div>
      ) : null}

      {/* Hidden file inputs */}
      <AutosaveInput ref={dishImageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="bo-hiddenFileInput" onChange={onDishImageFileSelected} data-testid="menu-crear-dish-image-input" />
      <AutosaveInput ref={menuPreviewImageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="bo-hiddenFileInput" onChange={onMenuPreviewImageFileSelected} data-testid="menu-crear-preview-image-input" />

      {/* Dish image advisor modal */}
      <DishImageAdvisorModalComponent
        open={!!dishImageAdvisorDraft}
        imageUrl={dishImageAdvisorDraft?.objectUrl || ""}
        imageKB={dishImageAdvisorPreviewKB}
        busy={dishImageAdvisorBusy}
        subjectLabel="plato"
        onClose={() => closeDishImageAdvisor()}
        onContinueWithoutAI={moveDishImageAdvisorToCrop}
        onImproveWithAI={() => void onDishImageAdvisorImprove()}
      />

      {/* Dish image crop modal */}
      <DishImageCropModalComponent
        open={!!dishImageCropDraft}
        imageUrl={dishImageCropDraft?.objectUrl || ""}
        busy={dishImageBusy}
        onClose={() => closeDishImageCropper()}
        onConfirm={(payload) => void onDishImageCropConfirm(payload)}
      />

      {/* Menu preview image advisor modal */}
      <DishImageAdvisorModalComponent
        open={!!menuPreviewImageAdvisorDraft}
        imageUrl={menuPreviewImageAdvisorDraft?.objectUrl || ""}
        imageKB={menuPreviewImageAdvisorPreviewKB}
        busy={menuPreviewImageAdvisorBusy}
        subjectLabel="la portada del menu"
        onClose={closeMenuPreviewImageAdvisor}
        onContinueWithoutAI={moveMenuPreviewImageAdvisorToCrop}
        onImproveWithAI={() => void onMenuPreviewImageAdvisorImprove()}
      />

      {/* Menu preview image crop modal */}
      <DishImageCropModalComponent
        open={!!menuPreviewImageCropDraft}
        imageUrl={menuPreviewImageCropDraft?.objectUrl || ""}
        busy={menuPreviewImageCropBusy}
        onClose={closeMenuPreviewImageCropper}
        onConfirm={(payload) => void onMenuPreviewImageCropConfirm(payload)}
      />

      {/* Beverage options modal (WS-only mutations) */}
      <Modal open={beverageModalOpen} title="Bebidas" onClose={closeBeverageModal} widthPx={620} hideClose>
        <ModalHeader title="Selecciona bebidas" onClose={closeBeverageModal} />
        <div className="bo-modalBody" data-slot="crear-beverageModalBody">
          <div className="bo-allergenGrid" data-testid="menu-crear-beverage-grid">
            {beverageOptions.map((option) => {
              const Icon = beverageIconForSlug(option.slug);
              return (
                <div key={option.id} className="bo-beverageOptionCell" data-testid={`menu-crear-beverage-option-${option.slug}`}>
                  <button
                    type="button"
                    className={`bo-allergenCircle ${option.selected ? "is-selected" : ""}`}
                    onClick={() => setBeverageOptionSelected(option.id, !option.selected)}
                    data-testid={`menu-crear-beverage-toggle-${option.slug}`}
                  >
                    <span className="bo-allergenCircleIcon" data-slot="crear-beverageCircleIcon"><Icon size={16} /></span>
                    <span className="bo-allergenCircleLabel" data-slot="crear-beverageCircleLabel">{option.name}</span>
                  </button>
                  {option.is_custom ? (
                    <button
                      type="button"
                      className="bo-beverageDeleteBtn"
                      aria-label={`Eliminar ${option.name}`}
                      onClick={() => requestBeverageOptionDelete({ id: option.id, name: option.name })}
                      data-testid={`menu-crear-beverage-delete-${option.slug}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  ) : null}
                </div>
              );
            })}
            <BeverageCustomAdd onAdd={createBeverageOption} />
          </div>
        </div>
      </Modal>

      {/* Beverage custom-delete confirmation (over the beverage modal) */}
      <ConfirmDialog
        title="Eliminar bebida"
        message={beverageDeleteTarget
          ? `¿Eliminar "${beverageDeleteTarget.name}"? Se quitará para este restaurante en todos los menús. Esta acción no se puede deshacer.`
          : ""}
        confirmText="Eliminar"
        cancelText="Cancelar"
        danger
        open={!!beverageDeleteTarget}
        onCancel={cancelBeverageOptionDelete}
        onClose={cancelBeverageOptionDelete}
        onConfirm={confirmBeverageOptionDelete}
      />

      {/* Allergen modal */}
      <Modal open={!!allergenModal?.open} title="Alergenos" onClose={() => setAllergenModal(null)} widthPx={620} hideClose>
        <ModalHeader title="Selecciona alérgenos" onClose={() => setAllergenModal(null)} />
        <div className="bo-modalBody" data-slot="crear-modalBody">
          <div className="bo-allergenGrid" data-testid="menu-crear-allergen-grid">
            {ALLERGENS.map((item) => {
              const open = allergenModal;
              if (!open) return null;
              const sec = sections.find((s) => s.clientId === open.sectionClientId);
              const dish = sec?.dishes.find((d) => d.clientId === open.dishClientId);
              const selected = !!dish?.allergens.includes(item.key);
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`bo-allergenCircle ${selected ? "is-selected" : ""}`}
                  onClick={() => {
                    if (!dish) return;
                    const set = new Set(dish.allergens);
                    if (set.has(item.key)) set.delete(item.key);
                    else set.add(item.key);
                    updateDish(open.sectionClientId, open.dishClientId, { allergens: Array.from(set) });
                  }}
                  data-testid={`menu-crear-allergen-${item.key}`}
                >
                  <span className="bo-allergenCircleIcon" data-slot="crear-allergenCircleIcon"><Icon size={16} /></span>
                  <span className="bo-allergenCircleLabel" data-slot="crear-allergenCircleLabel">{item.key}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Add-section type modal (step 1: kind, step 2: dessert carta source).
          Coordination id: menu_section_kind_presets_v1 + dessert_section_source_v1 */}
      <AddSectionModal
        open={addSectionModalOpen}
        onClose={() => setAddSectionModalOpen(false)}
        onConfirm={confirmAddSection}
      />

      {/* Section delete confirmation modal */}
      <ConfirmDialog
        title="Eliminar sección"
        message={pendingSectionDelete
          ? `¿Eliminar la seccion "${pendingSectionDelete.sectionLabel}" y todos sus platos? Esta accion no se puede deshacer.`
          : ""}
        confirmText="Eliminar"
        cancelText="Cancelar"
        danger
        open={!!pendingSectionDelete}
        onCancel={() => setPendingSectionDelete(null)}
        onClose={() => setPendingSectionDelete(null)}
        onConfirm={() => { void confirmSectionDelete(); }}
      />

      {/* General desserts carta sync confirmation (coordination id: dessert_section_source_v1) */}
      <ConfirmDialog
        title="Actualizar carta general de postres"
        className="bo-modal--dessertConfirm"
        message={dessertSyncConfirm ? (
          <div className="bo-dessertConfirmBody" data-slot="dessert-confirm-body" data-coordination-id="dessert_section_source_v1">
            <p className="bo-dessertConfirmLead">
              Vas a actualizar la carta general de postres.
            </p>
            <p>
              Los cambios que has hecho en la seccion «{dessertSyncConfirm.sectionLabel}» se aplicaran a la carta
              general y afectaran a todas las cartas y paginas web que la usan.
            </p>
            <p>
              Hasta que pulses «Aplicar cambios», los cambios solo estan en este editor y no se han guardado en la
              carta general.
            </p>
            <p className="bo-dessertConfirmQuestion">
              ¿Quieres aplicar los cambios ahora?
            </p>
          </div>
        ) : null}
        confirmText="Aplicar cambios"
        cancelText="Cancelar"
        open={!!dessertSyncConfirm}
        onCancel={cancelDessertSync}
        onClose={cancelDessertSync}
        onConfirm={confirmDessertSync}
      />

      {/* Dish delete confirmation modal */}
      <ConfirmDialog
        title="Eliminar plato"
        message={pendingDishDelete
          ? `¿Eliminar el plato "${pendingDishDelete.dishLabel}" de esta sección? Esta acción no se puede deshacer.`
          : ""}
        confirmText="Eliminar"
        cancelText="Cancelar"
        danger
        open={!!pendingDishDelete}
        onCancel={() => setPendingDishDelete(null)}
        onClose={() => setPendingDishDelete(null)}
        onConfirm={() => {
          if (!pendingDishDelete) return;
          removeDish(pendingDishDelete.sectionClientId, pendingDishDelete.dishClientId);
          setPendingDishDelete(null);
        }}
      />
      {/* Coordination id: special_menu_principales_v1 - regular create-dish
          flow; the saved dish is attached to the section that opened it. */}
      {principalCreateSectionId != null ? (
        <FoodItemModal
          open
          item={null}
          foodType="platos"
          onClose={() => setPrincipalCreateSectionId(null)}
          onSave={(saved) => {
            const sectionId = principalCreateSectionId;
            setPrincipalCreateSectionId(null);
            if (saved.num > 0) void addSpecialPrincipal(sectionId, saved.num);
          }}
        />
      ) : null}
    </section>
  );
}

function beverageIconForSlug(slug: string) {
  switch (slug) {
    case "agua":
      return Droplets;
    case "refrescos":
      return CupSoda;
    case "vino":
      return Wine;
    case "cerveza-de-barril":
    case "cerveza-de-tercio":
      return Beer;
    case "sangria":
      return Wine;
    case "martini":
      return Martini;
    default:
      return CupSoda;
  }
}

function BeverageCustomAdd({ onAdd }: { onAdd: (name: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <div className="bo-beverageCustomAdd" data-testid="menu-crear-beverage-custom-add">
      <AutosaveInput
        className="bo-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Añadir bebida personalizada"
        data-testid="menu-crear-beverage-custom-input"
      />
      <button
        type="button"
        className="bo-btn bo-btn--ghost bo-btn--sm"
        onClick={() => {
          if (!value.trim()) return;
          onAdd(value.trim());
          setValue("");
        }}
        disabled={!value.trim()}
        data-testid="menu-crear-beverage-custom-confirm"
      >
        <Plus size={14} /> Añadir
      </button>
    </div>
  );
}
