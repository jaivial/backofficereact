import { AutosaveInput } from "../../../../../../ui/inputs/AutosaveInput";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff, GripVertical, IceCreamCone, Library, MessageSquareText, Plus, Search, Settings2, Trash2, X } from "lucide-react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import type { EditorSection } from "../../types/menuEditor.types";
import type { DishCatalogItem } from "../../../../../../api/types";
import { LoadingSpinner } from "../../../../../../ui/feedback/LoadingSpinner";
import { Switch } from "../../../../../../ui/shadcn/Switch";
import { MenuItemEditor } from "../MenuItemEditor/MenuItemEditor";
import { DishLibraryModal } from "../DishLibraryModal/DishLibraryModal";
// Coordination id: dessert_section_source_v1
import { Select } from "../../../../../../ui/inputs/Select";
import {
  DESSERT_SOURCE_CUSTOM,
  DESSERT_SOURCE_GENERAL,
  DESSERT_SOURCE_OPTIONS,
  isGeneralDessertSection,
  normalizeDessertSource,
  type DessertSource,
} from "../../../../../../ui/widgets/menus/sectionPresentation";
import { useDragControls } from "motion/react";

export type SectionDishTab = "active" | "inactive" | "annotations" | "settings";

export type MenuSectionEditorProps = {
  sec: EditorSection;
  secIdx: number;
  sectionsCount: number;
  isALaCarte: boolean;
  showDishImages: boolean;
  showSectionTabs: boolean;
  reorderTransition: any;
  reorderWhileDrag: any;
  chevronHover: any;
  chevronTapUp: any;
  chevronTapDown: any;
  moveSection: (from: number, to: number) => void;
  handleSectionToggle: (clientId: string, willExpand: boolean) => void;
  updateSection: (clientId: string, patch: Partial<EditorSection>) => void;
  reorderDishes: (sectionClientId: string, orderedClientIds: string[]) => void;
  setAllergenModal: React.Dispatch<React.SetStateAction<{ open: boolean; sectionClientId: string; dishClientId: string } | null>>;
  requestDishDelete: (sectionClientId: string, dishClientId: string, dishLabel: string) => void;
  updateDish: (sectionClientId: string, dishClientId: string, patch: Partial<EditorSection["dishes"][number]>) => void;
  updateSectionAnnotation: (sectionClientId: string, annotationIdx: number, value: string) => void;
  addSectionAnnotation: (sectionClientId: string) => void;
  removeSectionAnnotation: (sectionClientId: string, annotationIdx: number) => void;
  setSectionDescriptionsEnabled: (sectionClientId: string, enabled: boolean) => void;
  pickDishImage: (sectionClientId: string, dishClientId: string) => void;
  addDish: (sectionClientId: string, fromCatalog?: DishCatalogItem) => void;
  handleSearch: (sectionClientId: string, term: string) => void;
  searchTerm: string;
  searchItems: DishCatalogItem[];
  sectionLoadingState?: "loading" | "error" | null;
  onReorderSectionStartDrag: (sectionClientId: string, event: React.PointerEvent<Element>) => void;
  toggleSameDayBooking: (sectionClientId: string, dishClientId: string, blocked: boolean) => void;
  requestSectionDelete: (sectionClientId: string, sectionLabel: string) => void;
  // Coordination id: dessert_section_source_v1 - flips a postres section between
  // the general desserts carta (read only) and its own editable list.
  setSectionDessertSource: (sectionClientId: string, source: DessertSource) => void | Promise<void>;
  /** Coordination id: menu_reorder_settings_v1 - per-menu switches (default true). */
  sectionsReorderEnabled?: boolean;
  dishesReorderEnabled?: boolean;
};

// Coordination id: menu_section_dish_finder_v1 - accent/case-insensitive match.
function foldText(v: string): string {
  return v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function ReorderSectionContainer({ value, className, transition, whileDrag, children }: {
  value: string;
  className: string;
  transition?: any;
  whileDrag?: any;
  children: React.ReactNode;
}) {
  const dragControls = useDragControls();
  const startDrag = useCallback(
    (event: React.PointerEvent<Element>) => { dragControls.start(event); },
    [dragControls],
  );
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
      transition={transition}
      whileDrag={whileDrag}
    >
      {/* Pass startDrag through a data attribute or context if needed */}
      {children}
    </Reorder.Item>
  );
}

export function MenuSectionEditor({
  sec, secIdx, sectionsCount, isALaCarte, showDishImages, showSectionTabs,
  reorderTransition, reorderWhileDrag, chevronHover, chevronTapUp, chevronTapDown,
  moveSection, handleSectionToggle, updateSection, reorderDishes,
  setAllergenModal, requestDishDelete, updateDish,
  updateSectionAnnotation, addSectionAnnotation, removeSectionAnnotation,
  setSectionDescriptionsEnabled,
  pickDishImage, addDish, handleSearch, searchTerm, searchItems,
  sectionLoadingState, onReorderSectionStartDrag, toggleSameDayBooking, requestSectionDelete,
  setSectionDessertSource,
  sectionsReorderEnabled = true, dishesReorderEnabled = true,
}: MenuSectionEditorProps) {
  // Coordination id: menu_section_dish_finder_v1 - finds dishes of THIS section,
  // active or inactive, so any of them can be edited quickly.
  const [finderTerm, setFinderTerm] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dishTab, setDishTab] = useState<SectionDishTab>("active");
  const sectionLabel = sec.title.trim() || `seccion ${secIdx + 1}`;
  // Coordination id: dessert_section_source_v1 - a dessert section that reads
  // from the general carta shows the carta's dishes. Editing is allowed, but every
  // write is confirmed and applied to the shared general postres carta.
  const isDessertSection = String(sec.kind || "").toLowerCase().trim() === "postres";
  const dessertSource = normalizeDessertSource(sec.kind, sec.dessertSource);
  const isGeneralDessert = isGeneralDessertSection(sec.kind, sec.dessertSource);
  const activeDishCount = useMemo(() => sec.dishes.reduce((total, dish) => total + (dish.active ? 1 : 0), 0), [sec.dishes]);
  const inactiveDishCount = sec.dishes.length - activeDishCount;
  const annotationCount = useMemo(() => {
    if (!Array.isArray(sec.annotations)) return 0;
    return sec.annotations.filter((v) => v.trim().length > 0).length;
  }, [sec.annotations]);
  const finderQuery = foldText(finderTerm);
  const finding = finderQuery.length > 0;
  const visibleDishes = useMemo(
    () => (dishTab === "annotations" || dishTab === "settings"
      ? []
      : finding
        ? sec.dishes.filter((dish) => foldText(dish.title).includes(finderQuery))
        : sec.dishes.filter((dish) => (dishTab === "active" ? dish.active : !dish.active))),
    [dishTab, finderQuery, finding, sec.dishes],
  );
  const dishDragEnabled = dishesReorderEnabled && !finding;
  const activeTabId = `bo-section-dishes-active-${sec.clientId}`;
  const inactiveTabId = `bo-section-dishes-inactive-${sec.clientId}`;
  const annotationsTabId = `bo-section-dishes-annotations-${sec.clientId}`;
  const settingsTabId = `bo-section-dishes-settings-${sec.clientId}`;
  const dishPanelId = `bo-section-dishes-panel-${sec.clientId}`;
  // Coordination id: menu-section-description-enabled-v1. The section switch means
  // "descriptions are allowed in this section", not "show every description". It reads
  // on when a single dish description is on, or when the operator armed it without
  // having opted any dish in yet, so turning one dish on never disturbs the others.
  const [descriptionsArmed, setDescriptionsArmed] = useState(false);
  const anyDescriptionEnabled = sec.dishes.some((dish) => dish.description_enabled);
  const descriptionsEnabled = anyDescriptionEnabled || descriptionsArmed;

  // Turning the last dish description off disarms the section, so the switch and the
  // dishes never disagree once the section holds no visible description at all.
  useEffect(() => {
    if (anyDescriptionEnabled) setDescriptionsArmed(false);
  }, [anyDescriptionEnabled]);

  useEffect(() => {
    if (dishTab === "annotations" || dishTab === "settings") return;
    if (dishTab === "active" && activeDishCount > 0) return;
    if (dishTab === "inactive" && inactiveDishCount > 0) return;
    if (activeDishCount > 0) { setDishTab("active"); return; }
    if (inactiveDishCount > 0) setDishTab("inactive");
  }, [activeDishCount, dishTab, inactiveDishCount]);

  const handleDishTabChange = useCallback((nextTab: SectionDishTab) => setDishTab(nextTab), []);
  const handleAddDish = useCallback(() => { setFinderTerm(""); setDishTab("active"); addDish(sec.clientId); }, [addDish, sec.clientId]);
  const handleAddDishFromLibrary = useCallback((item: DishCatalogItem) => {
    setLibraryOpen(false);
    setFinderTerm("");
    setDishTab("active");
    addDish(sec.clientId, item);
  }, [addDish, sec.clientId]);

  // Coordination id: dessert_section_source_v1 - reordering a general-carta
  // mirror is confirmed and applied to the shared carta like any other edit.
  const handleReorderVisibleDishes = useCallback(
    (orderedVisibleClientIds: string[]) => {
      if (orderedVisibleClientIds.length !== visibleDishes.length) return;
      let visibleCursor = 0;
      const nextOrder = sec.dishes.map((dish) => {
        const matchesTab = dishTab === "active" ? dish.active : !dish.active;
        if (!matchesTab) return dish.clientId;
        const nextClientId = orderedVisibleClientIds[visibleCursor];
        visibleCursor += 1;
        return nextClientId ?? dish.clientId;
      });
      reorderDishes(sec.clientId, nextOrder);
    },
    [dishTab, reorderDishes, sec.clientId, sec.dishes, visibleDishes.length],
  );

  return (
    <div className="bo-panel bo-accordionSection bo-reorderItem" data-section-editor={sec.clientId} data-testid={`menu-section-editor-${sec.clientId}`}>
      <div className="bo-accordionHeadRow" data-slot="menuSectionEditor-accordionHeadRow">
        {sectionsReorderEnabled ? (
        <div className="bo-sectionReorder bo-sectionReorder--accordion" data-slot="menuSectionEditor-sectionReorder--accordion">
          <div className="bo-sectionMoveControls" data-slot="menuSectionEditor-sectionMoveControls">
            <motion.button
              className="bo-sectionMoveBtn"
              type="button"
              aria-label={`Subir seccion ${sec.title || secIdx + 1}`}
              disabled={secIdx === 0}
              whileHover={chevronHover}
              whileTap={chevronTapUp}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => moveSection(secIdx, secIdx - 1)}
              data-testid={`menu-section-editor-move-up-${secIdx}`}
            >
              <ChevronUp size={14} />
            </motion.button>
            <motion.button
              className="bo-sectionMoveBtn"
              type="button"
              aria-label={`Bajar seccion ${sec.title || secIdx + 1}`}
              disabled={secIdx === sectionsCount - 1}
              whileHover={chevronHover}
              whileTap={chevronTapDown}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => moveSection(secIdx, secIdx + 1)}
              data-testid={`menu-section-editor-move-down-${secIdx}`}
            >
              <ChevronDown size={14} />
            </motion.button>
          </div>
          <button
            className="bo-sectionDrag"
            type="button"
            aria-label={`Arrastrar seccion ${sec.title || secIdx + 1}`}
            onPointerDown={(event) => {
              event.preventDefault();
              onReorderSectionStartDrag(sec.clientId, event);
            }}
            data-testid={`menu-section-editor-drag-${secIdx}`}
          >
            <GripVertical size={18} />
          </button>
        </div>
        ) : null}
        <button
          className="bo-accordionHead"
          type="button"
          onClick={() => handleSectionToggle(sec.clientId, !sec.expanded)}
          aria-expanded={sec.expanded}
          data-testid={`menu-section-editor-toggle-${secIdx}`}
        >
          <span className="bo-accordionHeadLeft" data-slot="menuSectionEditor-accordionHeadLeft">
            <span
              className="bo-label"
              data-slot="menuSectionEditor-titleLabel"
              data-testid={`menu-section-editor-title-label-${secIdx}`}
            >
              Titulo
            </span>
            <AutosaveInput
              className="bo-input"
              value={sec.title}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => updateSection(sec.clientId, { title: e.target.value })}
              aria-label={`Titulo de la seccion ${secIdx + 1}`}
              data-testid={`menu-section-editor-title-${secIdx}`}
            />
          </span>
          <span className="bo-accordionHeadRight" data-slot="menuSectionEditor-accordionHeadRight">
            <span className="bo-accordionBadge" data-slot="menuSectionEditor-accordionBadge">{sec.dishes.length}</span>
            <motion.span
              animate={{ rotate: sec.expanded ? 180 : 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              data-testid={`menu-section-editor-chevron-${sec.clientId}`}
            >
              <ChevronDown size={14} data-testid={`menu-section-editor-chevron-icon-${sec.clientId}`} />
            </motion.span>
          </span>
        </button>
      </div>

      <AnimatePresence initial={false}>
      {sec.expanded ? (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          style={{ overflow: "hidden" }}
          className="bo-accordionBody"
          data-slot="menuSectionEditor-accordionBody"
          data-testid={`menu-section-editor-body-${sec.clientId}`}
        >
          <div className="bo-sectionDishTabs" role="tablist" aria-label="Filtro de platos" data-testid={`menu-section-editor-tabs-${sec.clientId}`}>
            <button
              id={activeTabId}
              className={`bo-sectionDishTab ${dishTab === "active" && !finding ? "is-active" : ""}`}
              type="button"
              role="tab"
              aria-label="Platos activos"
              aria-selected={dishTab === "active"}
              aria-controls={dishPanelId}
              tabIndex={dishTab === "active" ? 0 : -1}
              onClick={() => handleDishTabChange("active")}
              data-testid={`menu-section-editor-tab-active-${sec.clientId}`}
            >
              <span className="bo-sectionDishTabLabel" data-slot="menuSectionEditor-sectionDishTabLabel">Activos</span>
              <span className="bo-sectionDishTabIcon" data-slot="menuSectionEditor-sectionDishTabIcon" data-testid={`menu-section-editor-tab-active-icon-${sec.clientId}`}><Eye size={14} /></span>
              <span className="bo-sectionDishTabCount" data-slot="menuSectionEditor-sectionDishTabCount">{activeDishCount}</span>
            </button>
            <button
              id={inactiveTabId}
              className={`bo-sectionDishTab ${dishTab === "inactive" && !finding ? "is-active" : ""}`}
              type="button"
              role="tab"
              aria-label="Platos inactivos"
              aria-selected={dishTab === "inactive"}
              aria-controls={dishPanelId}
              tabIndex={dishTab === "inactive" ? 0 : -1}
              onClick={() => handleDishTabChange("inactive")}
              data-testid={`menu-section-editor-tab-inactive-${sec.clientId}`}
            >
              <span className="bo-sectionDishTabLabel" data-slot="menuSectionEditor-sectionDishTabLabel">Inactivos</span>
              <span className="bo-sectionDishTabIcon" data-slot="menuSectionEditor-sectionDishTabIcon" data-testid={`menu-section-editor-tab-inactive-icon-${sec.clientId}`}><EyeOff size={14} /></span>
              <span className="bo-sectionDishTabCount" data-slot="menuSectionEditor-sectionDishTabCount">{inactiveDishCount}</span>
            </button>
            <button
              id={annotationsTabId}
              className={`bo-sectionDishTab ${dishTab === "annotations" ? "is-active" : ""}`}
              type="button"
              role="tab"
              aria-label="Anotaciones"
              aria-selected={dishTab === "annotations"}
              aria-controls={dishPanelId}
              tabIndex={dishTab === "annotations" ? 0 : -1}
              onClick={() => handleDishTabChange("annotations")}
              data-testid={`menu-section-editor-tab-annotations-${sec.clientId}`}
            >
              <span className="bo-sectionDishTabLabel" data-slot="menuSectionEditor-sectionDishTabLabel">Anotaciones</span>
              <span className="bo-sectionDishTabIcon" data-slot="menuSectionEditor-sectionDishTabIcon"><MessageSquareText size={14} /></span>
              <span className="bo-sectionDishTabCount" data-slot="menuSectionEditor-sectionDishTabCount">{annotationCount}</span>
            </button>
            <button
              id={settingsTabId}
              className={`bo-sectionDishTab ${dishTab === "settings" ? "is-active" : ""}`}
              type="button"
              role="tab"
              aria-label="Ajustes de platos"
              aria-selected={dishTab === "settings"}
              aria-controls={dishPanelId}
              tabIndex={dishTab === "settings" ? 0 : -1}
              onClick={() => handleDishTabChange("settings")}
              data-testid={`menu-section-editor-tab-settings-${sec.clientId}`}
            >
              <span className="bo-sectionDishTabLabel" data-testid={`menu-section-editor-tab-settings-label-${sec.clientId}`}>Ajustes</span>
              <span className="bo-sectionDishTabIcon" data-testid={`menu-section-editor-tab-settings-icon-${sec.clientId}`}><Settings2 size={14} /></span>
            </button>
          </div>

          <div
            id={dishPanelId}
            className="bo-sectionDishTabPanel"
            data-slot="menu-section-dish-panel"
            role="tabpanel"
            aria-labelledby={
              dishTab === "active"
                ? activeTabId
                : dishTab === "inactive"
                  ? inactiveTabId
                  : dishTab === "annotations"
                    ? annotationsTabId
                    : settingsTabId
            }
          >
            {dishTab === "active" || dishTab === "inactive" ? (
              <div className="bo-dishFinderRow" data-slot="menuSectionEditor-dishFinderRow" data-testid={`menu-section-editor-finder-row-${sec.clientId}`}>
                <div className="bo-dishSearchWrap" data-slot="menuSectionEditor-dishSearchWrap">
                  <Search size={14} aria-hidden="true" />
                  <input
                    className="bo-input bo-dishSearch"
                    type="search"
                    value={finderTerm}
                    onChange={(e) => setFinderTerm(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Escape") setFinderTerm(""); }}
                    placeholder="Buscar plato en esta sección..."
                    aria-label={`Buscar plato en ${sectionLabel}`}
                    data-testid={`menu-section-editor-dish-search-${sec.clientId}`}
                  />
                  {finding ? (
                    <button type="button" className="bo-dishFinderClear" aria-label="Limpiar búsqueda" onClick={() => setFinderTerm("")} data-testid={`menu-section-editor-dish-search-clear-${sec.clientId}`}>
                      <X size={14} />
                    </button>
                  ) : null}
                </div>
                {finding ? (
                  <div className="bo-mutedText bo-dishFinderMeta" role="status" aria-live="polite" data-testid={`menu-section-editor-dish-search-meta-${sec.clientId}`}>
                    {visibleDishes.length === 1 ? "1 plato encontrado" : `${visibleDishes.length} platos encontrados`} (activos e inactivos)
                  </div>
                ) : null}
              </div>
            ) : null}

            {dishTab === "annotations" ? (
              <div className="bo-field bo-field--full" data-slot="menuSectionEditor-field--full">
                <div className="bo-stackFields" data-slot="menuSectionEditor-stackFields">
                  {sec.annotations.map((line, idx) => (
                    <div key={`${sec.clientId}-annotation-${idx}`} className="bo-inlineField" data-slot="menuSectionEditor-inlineField">
                      <AutosaveInput multiline
                        className="bo-input bo-textarea"
                        value={line}
                        onChange={(e) => updateSectionAnnotation(sec.clientId, idx, e.target.value)}
                        placeholder="Anotacion"
                        rows={2}
                        style={{ minHeight: "2.8em", fontSize: "16px", resize: "vertical" }}
                        data-testid={`menu-section-editor-annotation-textarea-${sec.clientId}-${idx}`}
                      />
                      <button
                        className="bo-btn bo-btn--ghost"
                        type="button"
                        aria-label={`Eliminar anotacion ${idx + 1} de ${sectionLabel}`}
                        disabled={sec.annotations.length <= 1}
                        onClick={() => removeSectionAnnotation(sec.clientId, idx)}
                        data-testid={`menu-section-editor-annotation-delete-${sec.clientId}-${idx}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <button
                    className="bo-btn bo-btn--ghost bo-commentAddBtn"
                    type="button"
                    onClick={() => addSectionAnnotation(sec.clientId)}
                    data-testid={`menu-section-editor-annotation-add-${sec.clientId}`}
                  >
                    <Plus size={14} /> Añadir anotacion
                  </button>
                </div>
              </div>
            ) : dishTab === "settings" ? (
              <div className="bo-stackFields" data-testid={`menu-section-editor-settings-${sec.clientId}`} data-coordination-id="menu-section-settings-v1">
                <div className="bo-field bo-field--full" data-slot="menuSectionEditor-settings-displayTitleField">
                  <label
                    className="bo-label"
                    htmlFor={`menu-section-editor-settings-display-title-${sec.clientId}`}
                    data-slot="menuSectionEditor-settings-displayTitleLabel"
                  >
                    Titulo a mostrar
                  </label>
                  <AutosaveInput
                    id={`menu-section-editor-settings-display-title-${sec.clientId}`}
                    className="bo-input"
                    value={sec.displayTitle}
                    onChange={(e) => updateSection(sec.clientId, { displayTitle: e.target.value })}
                    placeholder="Titulo visible en la web"
                    data-testid={`menu-section-editor-settings-display-title-${sec.clientId}`}
                    data-coordination-id="menu-section-display-title-v1"
                  />
                </div>

                <div className="bo-field bo-field--full" data-slot="menuSectionEditor-settings-subtitleField">
                  <label
                    className="bo-label"
                    htmlFor={`menu-section-editor-settings-subtitle-${sec.clientId}`}
                    data-slot="menuSectionEditor-settings-subtitleLabel"
                  >
                    Subtitulo
                  </label>
                  <AutosaveInput multiline
                    id={`menu-section-editor-settings-subtitle-${sec.clientId}`}
                    className="bo-input bo-textarea"
                    value={sec.subtitle}
                    onChange={(e) => updateSection(sec.clientId, { subtitle: e.target.value })}
                    placeholder="Descripción breve que aparece debajo del titulo en cursiva"
                    rows={2}
                    style={{ minHeight: "3em", fontSize: "16px", resize: "vertical" }}
                    data-testid={`menu-section-editor-settings-subtitle-${sec.clientId}`}
                    data-coordination-id="menu-section-subtitle-v1"
                  />
                </div>

                {showSectionTabs ? (
                  <div className="bo-field bo-field--full" data-slot="menuSectionEditor-settings-tabLabelField">
                    <label
                      className="bo-label"
                      htmlFor={`menu-section-editor-settings-tab-label-${sec.clientId}`}
                      data-slot="menuSectionEditor-settings-tabLabelLabel"
                    >
                      Texto de la pestana
                    </label>
                    <AutosaveInput
                      id={`menu-section-editor-settings-tab-label-${sec.clientId}`}
                      className="bo-input"
                      value={sec.tabLabel}
                      onChange={(e) => updateSection(sec.clientId, { tabLabel: e.target.value })}
                      placeholder="Etiqueta de la pestana"
                      data-testid={`menu-section-editor-settings-tab-label-${sec.clientId}`}
                      data-coordination-id="menu-section-tab-label-v1"
                    />
                  </div>
                ) : null}

                <div className="bo-field bo-field--inline" data-slot="menuSectionEditor-settings-descriptionField">
                  <div data-testid={`menu-section-editor-settings-description-copy-${sec.clientId}`}>
                    <div className="bo-label" data-testid={`menu-section-editor-settings-description-title-${sec.clientId}`}>Descripciones</div>
                    <div className="bo-mutedText" data-testid={`menu-section-editor-settings-description-state-${sec.clientId}`}>
                      {descriptionsEnabled ? "Descripciones activadas por plato" : "No mostrar descripciones"}
                    </div>
                  </div>
                  <Switch
                    checked={descriptionsEnabled}
                    onCheckedChange={(enabled) => {
                      setDescriptionsArmed(enabled);
                      setSectionDescriptionsEnabled(sec.clientId, enabled);
                    }}
                    aria-label={descriptionsEnabled ? "No mostrar descripciones" : "Permitir descripciones"}
                    data-testid={`menu-section-editor-settings-description-switch-${sec.clientId}`}
                    data-coordination-id="menu-section-description-enabled-v1"
                  />
                </div>

                {isDessertSection ? (
                  <div className="bo-field bo-field--full" data-slot="menuSectionEditor-settings-dessertSourceField">
                    <label
                      className="bo-label"
                      htmlFor={`menu-section-editor-settings-dessert-source-${sec.clientId}`}
                      data-slot="menuSectionEditor-settings-dessertSourceLabel"
                    >
                      Carta de postres
                    </label>
                    <Select
                      value={dessertSource}
                      onChange={(next) => { void setSectionDessertSource(sec.clientId, next as DessertSource); }}
                      options={DESSERT_SOURCE_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                      ariaLabel="Origen de la carta de postres"
                      data-testid={`menu-section-editor-settings-dessert-source-${sec.clientId}`}
                    />
                    <div
                      className="bo-mutedText"
                      data-testid={`menu-section-editor-settings-dessert-source-hint-${sec.clientId}`}
                      data-coordination-id="dessert_section_source_v1"
                    >
                      {dessertSource === DESSERT_SOURCE_GENERAL
                        ? "Sincronizada con la carta general de postres: al editar aquí se pedirá confirmación y los cambios se aplicarán también a la carta general."
                        : "Personalizada: esta sección tiene su propia lista de postres, totalmente editable aquí."}
                    </div>
                  </div>
                ) : null}

                <button
                  type="button"
                  className="bo-btn bo-btn--danger bo-btn--block"
                  onClick={() => requestSectionDelete(sec.clientId, sec.title)}
                  data-testid={`menu-section-editor-settings-delete-${sec.clientId}`}
                  data-coordination-id="menu-section-delete-v1"
                >
                  <Trash2 size={14} /> Eliminar sección
                </button>
              </div>
            ) : visibleDishes.length > 0 ? (
              <Reorder.Group
                axis="y"
                values={visibleDishes.map((dish) => dish.clientId)}
                onReorder={dishDragEnabled ? handleReorderVisibleDishes : () => {}}
                className="bo-dishesStack bo-reorderGroup"
              >
                {visibleDishes.map((dish, dishIdx) => (
                  <MenuItemEditor
                    key={dish.clientId}
                    sectionClientId={sec.clientId}
                    dish={dish}
                    dishIdx={dishIdx}
                    isALaCarte={isALaCarte}
                    showDishImages={showDishImages}
                    mediaLoading={dish.ai_generating}
                    startDishDrag={() => {}}
                    pickDishImage={pickDishImage}
                    setAllergenModal={setAllergenModal}
                    requestDishDelete={requestDishDelete}
                    updateDish={updateDish}
                    toggleSameDayBooking={toggleSameDayBooking}
                    reorderTransition={reorderTransition}
                    reorderWhileDrag={reorderWhileDrag}
                    dragEnabled={dishDragEnabled}
                  />
                ))}
              </Reorder.Group>
            ) : sectionLoadingState === "loading" ? (
              <LoadingSpinner centered size="sm" label="Cargando platos..." />
            ) : (
              <div className="bo-dishesEmpty" role="status" aria-live="polite" data-slot="menuSectionEditor-dishesEmpty">
                {finding
                  ? `Ningún plato de esta sección coincide con «${finderTerm.trim()}».`
                  : dishTab === "active"
                    ? "No hay platos activos en esta sección."
                    : "No hay platos inactivos en esta sección."}
              </div>
            )}

            {dishTab === "active" || dishTab === "inactive" ? (
              <div className="bo-dishAddActions" data-slot="menuSectionEditor-dishAddActions" data-testid={`menu-section-editor-add-actions-${sec.clientId}`}>
                <button className="bo-btn bo-btn--ghost bo-btn--block" type="button" onClick={handleAddDish} aria-label={`Añadir plato a ${sectionLabel}`} data-testid={`menu-section-editor-add-dish-${sec.clientId}`}>
                  <Plus size={14} /> Añadir plato
                </button>
                <button className="bo-btn bo-btn--ghost bo-btn--block" type="button" onClick={() => setLibraryOpen(true)} aria-label={`Añadir desde biblioteca a ${sectionLabel}`} data-testid={`menu-section-editor-add-library-${sec.clientId}`}>
                  <Library size={14} /> Añadir desde biblioteca
                </button>
              </div>
            ) : null}
          </div>

          {(dishTab === "active" || dishTab === "inactive") && isGeneralDessert ? (
            <div
              className="bo-sectionReadOnlyNotice"
              role="status"
              data-testid={`menu-section-editor-dessert-readonly-${sec.clientId}`}
              data-coordination-id="dessert_section_source_v1"
            >
              <IceCreamCone size={16} aria-hidden="true" />
              <span data-slot="menuSectionEditor-dessertReadOnlyText">
                Estos postres estan sincronizados con la carta general de postres: cualquier cambio que hagas aqui se aplicara tambien a la carta general y pedira confirmacion.
                Tambien puedes gestionarlos en <a className="bo-link" href="/app/comida/postres" data-testid={`menu-section-editor-dessert-readonly-link-${sec.clientId}`}>/app/comida/postres</a>,
                o pasar la seccion a personalizada en la pestana Ajustes.
              </span>
            </div>
          ) : null}

        </motion.div>
      ) : null}
      </AnimatePresence>
      <DishLibraryModal
        open={libraryOpen}
        sectionLabel={sectionLabel}
        sectionClientId={sec.clientId}
        onClose={() => setLibraryOpen(false)}
        onPick={handleAddDishFromLibrary}
      />
    </div>
  );
}
