import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, Trash2, Upload } from "lucide-react";
import { usePageContext } from "vike-react/usePageContext";
import { useReducedMotion } from "motion/react";

import { createClient } from "../../../../../api/client";
import type {
  DishCatalogItem,
  GroupMenuV2,
  GroupMenuV2Section,
  MenuSlider,
  SpecialMenuSection,
  MenuSpecialDate,
  SpecialDateListEntry,
  SpecialMenuCta,
  SpecialMenuCtaConfig,
  GroupMenuV2Summary,
} from "../../../../../api/types";
import { cropSquareImageToWebp, isSupportedDishImageFile, MAX_DISH_IMAGE_INPUT_BYTES } from "../../../../../lib/dishImageCrop";
import { arrayBufferToBase64, imageUnderBytes } from "../../../../../ui/lib/imageFile";
import { useToasts } from "../../../../../ui/feedback/useToasts";
import { normalizeWebPlacement } from "../../../../../ui/widgets/menus/webPlacement";
// Coordination id: menu_type_codes_v1 - menu_type is a numeric code; every
// incoming value goes through the single tolerant normaliser.
import { DEFAULT_MENU_TYPE, isALaCarteMenuType, isSpecialMenuType, normalizeMenuType } from "../../../../../ui/widgets/menus/menuTypeCodes";
import type { MenuTypeCode } from "../../../../../ui/widgets/menus/menuTypeCodes";
import { WEEKDAYS, type WeekdayKey } from "../../../../../ui/widgets/WeekdayGrid/WeekdayGrid";

import {
  buildBasicsPayload,
  buildMenuAITracker,
  clampDishCropValue,
  getDishPatchFingerprint,
  getSectionsDishFingerprintMap,
  getSectionDishesFingerprint,
  getSectionsDishSyncStateMap,
  getSectionsFingerprint,
  getSectionsStructureFingerprint,
  getSectionsAnnotationsFingerprintMap,
  mapApiDish,
  mapApiMenu,
  mapApiSection,
  mirrorShouldAdoptServerDishes,
  mergeDishFromServer,
  mergeMenuAIDishes,
  normalizeMenuPreviewPatch,
  normalizeSectionAnnotations,
  parseLooseBool,
  reconcileServerSections,
  preprocessDishImageToWebp,
  resolveMenuPreviewState,
  toNumOrNull,
  trackerFromWSPayload,
  trackerMenuPreviewFromWSPayload,
  uid,
  updateMenuAITrackerDish,
  withDishPositions,
  withSectionPositions,
  orderByClientId,
  logMenuAITrace,
  buildGroupMenuAIWSURL,
} from "../helpers/menuEditor.helpers";
import { DEFAULT_BEVERAGE, DISH_IMAGE_AI_MAX_KB } from "../constants/menuEditor.constants";
// Coordination id: menu_section_kind_presets_v1 + dessert_section_source_v1
import { DESSERT_SOURCE_CUSTOM, isGeneralDessertSection, normalizeDessertSource } from "../../../../../ui/widgets/menus/sectionPresentation";
import type { DessertSource } from "../../../../../ui/widgets/menus/sectionPresentation";
import type { AddSectionSelection } from "../../../../../ui/widgets/menus/AddSectionModal";
import type { BeverageOption, BeverageDeleteTarget } from "../types/menuEditor.types";
import { extractBeverageOptionsFromPayload } from "./extractBeverageOptionsFromPayload";
import { buildPreviewMenuPayload } from "./buildPreviewMenuPayload";
import {
  BasicsDraft,
  BasicsPayload,
  DishImageCropConfirm,
  DishImageCropDraft,
  EditorDish,
  EditorSection,
  MenuAIDishTracker,
  MenuPreviewImageDraft,
  MenuPreviewTrackerPatch,
  MenuAITrackerState,
  MenuPreviewResolvedState,
  PersistedEditorDish,
  PersistedEditorSection,
  PreviewThemeConfig,
  SaveState,
  SectionDishSyncState,
} from "../types/menuEditor.types";

// Coordination id: dessert_section_source_v1 - patches produced by the image
// pipeline already hit the owning section directly; they must not open the
// general-carta confirmation on their own.
const IMAGE_ONLY_DISH_PATCH_KEYS = new Set(["foto_url", "ai_requested", "ai_generating", "ai_generated_img"]);

// Coordination id: menu_weekday_availability_v1
// The 7 canonical weekday keys default to "not served"; the WS hello / DB
// payload flips them on.
export function defaultMenuWeekdays(): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const day of WEEKDAYS) out[day.key] = false;
  return out;
}

// Coordination id: special_menu_cta_v1 - a menu without a stored config starts
// disabled, labelled "RESERVAR" and pointing at the reservas page.
function withSpecialCtaDefaults(raw: SpecialMenuCta | null | undefined): SpecialMenuCta {
  return {
    enabled: false, label: "RESERVAR", action: "reservas", menu_id: 0, whatsapp_phone: "", whatsapp_message: "", special_date_id: 0,
    href: "", opens_new_tab: false, website_base_url: "", default_whatsapp_phone: "",
    ...(raw ?? {}),
  };
}

function normalizeMenuWeekdayValue(raw: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "number") return raw !== 0;
  if (typeof raw === "string") {
    const v = raw.trim().toLowerCase();
    return v === "true" || v === "1" || v === "yes" || v === "on";
  }
  return false;
}

/**
 * Reads the weekday map from any backend frame that carries it
 * (`hello`, `snapshot`, `menu_weekdays`, `weekday_saved`, ...). Returns null
 * when the payload has no weekday information.
 */
export function extractMenuWeekdaysFromPayload(payload: Record<string, unknown> | null | undefined): Record<string, boolean> | null {
  if (!payload) return null;
  const raw = (payload.menu_weekdays ?? payload.weekdays) as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== "object") return null;
  const out: Record<string, boolean> = {};
  let sawKey = false;
  for (const day of WEEKDAYS) {
    if (Object.prototype.hasOwnProperty.call(raw, day.key)) {
      out[day.key] = normalizeMenuWeekdayValue(raw[day.key]);
      sawKey = true;
    }
  }
  return sawKey ? out : null;
}

export type UseMenuEditorReturn = {
  // State
  error: string | null;
  initialSlider: MenuSlider | null;
  menuId: number | null;
  isDraft: boolean;
  step: number;
  menuType: MenuTypeCode;
  title: string;
  price: string;
  subtitles: string[];
  active: boolean;
  showDishImages: boolean;
  showSectionTabs: boolean;
  showMenuPreviewImage: boolean;
  menuPreviewImageUrl: string;
  menuPreviewAIRequested: boolean;
  menuPreviewAIGenerating: boolean;
  sections: EditorSection[];
  includedCoffee: boolean;
  beverageType: string;
  beverageOptions: BeverageOption[];
  // Coordination id: menu_weekday_availability_v1 (WS hello/DB -> grid -> socket save)
  menuWeekdays: Record<string, boolean>;
  menuWeekdayBusy: boolean;
  beverageModalOpen: boolean;
  beverageDeleteTarget: BeverageDeleteTarget | null;
  beveragePrice: string;
  beverageHasSupplement: boolean;
  beverageSupplementPrice: string;
  minPartySize: string;
  mainLimit: boolean;
  mainLimitNum: string;
  comments: string[];
  importantInfo: string[];
  menuPreviewImageBusy: boolean;
  saveState: SaveState;
  /** Coordination id: menu_config_save_toast_v1 - any config-tab writer reports here. */
  reportSaveState: (state: SaveState) => void;
  busy: boolean;
  hydrated: boolean;
  mobileTab: "editor" | "preview";
  desktopPreviewOpen: boolean;
  desktopPreviewDocked: boolean;
  previewThemeConfig: PreviewThemeConfig | null;
  previewThemeLoading: boolean;
  allergenModal: { open: boolean; sectionClientId: string; dishClientId: string } | null;
  searchTerms: Record<string, string>;
  searchResults: Record<string, DishCatalogItem[]>;
  sectionLoadingState: Record<string, "loading" | "error" | null>;
  menuAITracker: MenuAITrackerState;
  dishImageTarget: { sectionClientId: string; dishClientId: string } | null;
  dishImageAdvisorDraft: DishImageCropDraft | null;
  dishImageAdvisorBusy: boolean;
  dishImageCropDraft: DishImageCropDraft | null;
  dishImageBusy: boolean;
  menuPreviewImageAdvisorDraft: MenuPreviewImageDraft | null;
  menuPreviewImageAdvisorBusy: boolean;
  menuPreviewImageCropDraft: MenuPreviewImageDraft | null;
  menuPreviewImageCropBusy: boolean;

  // Derived
  isALaCarte: boolean;
  isSpecial: boolean;
  hasSecondaryBasicsField: boolean;
  basicsDraft: BasicsDraft;
  basicsPayload: BasicsPayload;
  basicsFingerprint: string;
  sectionsFingerprint: string;
  shouldReduceMotion: boolean;
  sectionOrder: string[];
  menuAIDishesById: Map<number, MenuAIDishTracker>;
  dishImageAdvisorPreviewKB: number;
  menuPreviewImageAdvisorPreviewKB: number;
  loadingSectionTitles: string[];
  previewThemeId: string;
  previewThemeLabel: string;
  previewNeedsUpgrade: boolean;
  previewMenuPayload: Record<string, unknown>;
  previewUrl: string;

  // Refs
  previewFrameRef: React.MutableRefObject<HTMLIFrameElement | null>;
  dishImageInputRef: React.MutableRefObject<HTMLInputElement | null>;
  menuPreviewImageInputRef: React.MutableRefObject<HTMLInputElement | null>;

  // Setters
  setMenuId: (id: number | null) => void;
  setIsDraft: (v: boolean) => void;
  setStep: (step: number) => void;
  setMenuType: (type: MenuTypeCode) => void;
  setTitle: (title: string) => void;
  setPrice: (price: string) => void;
  setSubtitles: React.Dispatch<React.SetStateAction<string[]>>;
  setActive: (active: boolean) => void;
  setShowDishImages: (show: boolean) => void;
  setShowSectionTabs: (show: boolean) => void;
  setShowMenuPreviewImage: (show: boolean) => void;
  setMenuPreviewImageUrl: (url: string) => void;
  setMenuPreviewAIRequested: (v: boolean) => void;
  setMenuPreviewAIGenerating: (v: boolean) => void;
  setSections: React.Dispatch<React.SetStateAction<EditorSection[]>>;
  setIncludedCoffee: (v: boolean) => void;
  setBeverageType: (type: string) => void;
  setBeveragePrice: (price: string) => void;
  refreshBeverageOptions: () => void;
  setBeverageOptionSelected: (optionId: number, selected: boolean) => void;
  setMenuWeekday: (weekday: WeekdayKey | string, available: boolean) => void;
  createBeverageOption: (name: string) => void;
  requestBeverageOptionDelete: (option: BeverageDeleteTarget) => void;
  confirmBeverageOptionDelete: () => void;
  cancelBeverageOptionDelete: () => void;
  closeBeverageModal: () => void;
  setBeverageHasSupplement: (v: boolean) => void;
  setBeverageSupplementPrice: (price: string) => void;
  setMinPartySize: (size: string) => void;
  setMainLimit: (v: boolean) => void;
  setMainLimitNum: (num: string) => void;
  setComments: (comments: string[]) => void;
  setImportantInfo: React.Dispatch<React.SetStateAction<string[]>>;
  // Coordination id: special_menu_sections_v1 - one special menu can hold
  // several image sections. The editor mirrors the persisted list in state
  // and exposes the CRUD/reorder actions the UI needs.
  specialMenuSections: SpecialMenuSection[];
  specialMenuSectionBusy: Record<number, boolean>;
  addSpecialMenuSection: () => Promise<void>;
  updateSpecialMenuSectionTitle: (sectionId: number, title: string) => Promise<void>;
  deleteSpecialMenuSection: (sectionId: number) => Promise<void>;
  reorderSpecialMenuSections: (ids: number[]) => Promise<void>;
  uploadSpecialMenuSectionImage: (sectionId: number, file: File) => Promise<void>;
  clearSpecialMenuSectionImage: (sectionId: number) => Promise<void>;
  // Coordination id: special_menu_visibility_v1 - same dropdown the
  // food-type settings use, but scoped per menu so a single special menu
  // can be hidden or pushed into a standalone nav entry.
  menuWebPlacement: string;
  menuPublicActive: boolean;
  menuVisibilityBusy: boolean;
  setMenuWebPlacement: (value: string) => Promise<void>;
  setMenuPublicActive: (value: boolean) => Promise<void>;
  // Coordination id: special_menu_price_date_v1
  updateSpecialMenuSectionPrice: (sectionId: number, raw: string) => Promise<void>;
  menuSpecialDate: MenuSpecialDate | null;
  setMenuSpecialDate: (specialDateId: number) => Promise<void>;
  specialDateOptions: SpecialDateListEntry[];
  // Coordination id: special_menu_cta_v1
  specialCta: SpecialMenuCta;
  // Coordination id: special_menu_principales_v1
  specialPrincipalesEnabled: boolean;
  specialPrincipalesBusy: boolean;
  specialPrincipalesSearchTerms: Record<number, string>;
  specialPrincipalesSearchResults: Record<number, DishCatalogItem[]>;
  setSpecialPrincipalesEnabled: (enabled: boolean) => Promise<void>;
  // Coordination id: special_menu_group_booking_v1
  specialGroupMenuEnabled: boolean;
  specialPrincipalesRequired: boolean;
  specialGroupBookingBusy: boolean;
  setSpecialGroupBooking: (patch: { groupMenuEnabled: boolean; principalesRequired: boolean }) => Promise<void>;
  searchSpecialPrincipal: (sectionId: number, term: string) => void;
  addSpecialPrincipal: (sectionId: number, dishId: number) => Promise<void>;
  removeSpecialPrincipal: (sectionId: number, dishId: number) => Promise<void>;
  specialCtaBusy: boolean;
  updateSpecialCta: (patch: Partial<SpecialMenuCtaConfig>) => void;
  ctaMenuOptions: GroupMenuV2Summary[];
  setSaveState: React.Dispatch<React.SetStateAction<SaveState>>;
  setBusy: (v: boolean) => void;
  setHydrated: (v: boolean) => void;
  setMobileTab: (tab: "editor" | "preview") => void;
  setDesktopPreviewOpen: (v: boolean) => void;
  setDesktopPreviewDocked: (v: boolean) => void;
  setAllergenModal: React.Dispatch<React.SetStateAction<{ open: boolean; sectionClientId: string; dishClientId: string } | null>>;
  setMenuAITracker: React.Dispatch<React.SetStateAction<MenuAITrackerState>>;
  setDishImageTarget: React.Dispatch<React.SetStateAction<{ sectionClientId: string; dishClientId: string } | null>>;
  setDishImageAdvisorDraft: React.Dispatch<React.SetStateAction<DishImageCropDraft | null>>;
  setDishImageAdvisorBusy: React.Dispatch<React.SetStateAction<boolean>>;
  setDishImageCropDraft: React.Dispatch<React.SetStateAction<DishImageCropDraft | null>>;
  setDishImageBusy: React.Dispatch<React.SetStateAction<boolean>>;
  setMenuPreviewImageAdvisorDraft: React.Dispatch<React.SetStateAction<MenuPreviewImageDraft | null>>;
  setMenuPreviewImageAdvisorBusy: React.Dispatch<React.SetStateAction<boolean>>;
  setMenuPreviewImageCropDraft: React.Dispatch<React.SetStateAction<MenuPreviewImageDraft | null>>;
  setMenuPreviewImageCropBusy: React.Dispatch<React.SetStateAction<boolean>>;
  setSearchTerms: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setSearchResults: React.Dispatch<React.SetStateAction<Record<string, DishCatalogItem[]>>>;
  setSectionLoadingState: React.Dispatch<React.SetStateAction<Record<string, "loading" | "error" | null>>>;
  setSectionLoadedDishes: React.Dispatch<React.SetStateAction<Set<string>>>;
  setMenuPreviewImageBusy: React.Dispatch<React.SetStateAction<boolean>>;

  // Actions
  patchBasics: (opts: { payload: BasicsPayload; fingerprint: string; force?: boolean }) => Promise<void>;
  syncSectionsAndDishes: (opts: { sectionsSnapshot: EditorSection[]; fingerprint: string; force?: boolean }) => Promise<EditorSection[]>;
  applyDishAIState: (dishId: number, patch: Partial<MenuAIDishTracker> & { foto_url?: string | null }) => void;
  applyMenuPreviewAIState: (patch: MenuPreviewTrackerPatch) => void;
  applyAITrackerSnapshot: (rows: MenuAIDishTracker[]) => void;
  createDraftAndContinue: () => Promise<void>;
  // Coordination id: menu_section_kind_presets_v1 - the add-section modal hands in
  // the chosen kind/title (and dessert source for postres); no args = blank section.
  addSection: (selection?: AddSectionSelection) => void;
  // Coordination id: dessert_section_source_v1
  setSectionDessertSource: (sectionClientId: string, source: DessertSource) => Promise<void>;
  removeSection: (clientId: string) => void;
  updateSection: (clientId: string, patch: Partial<EditorSection>) => void;
  fetchSectionDishes: (clientId: string) => Promise<void>;
  handleSectionToggle: (clientId: string, willExpand: boolean) => void;
  updateSectionAnnotation: (sectionClientId: string, annotationIdx: number, value: string) => void;
  addSectionAnnotation: (sectionClientId: string) => void;
  removeSectionAnnotation: (sectionClientId: string, annotationIdx: number) => void;
  setSectionDescriptionsEnabled: (sectionClientId: string, enabled: boolean) => void;
  moveSection: (from: number, to: number) => void;
  reorderSections: (orderedClientIds: string[]) => void;
  addDish: (sectionClientId: string, fromCatalog?: DishCatalogItem) => void;
  updateDish: (sectionClientId: string, dishClientId: string, patch: Partial<EditorDish>) => void;
  removeDish: (sectionClientId: string, dishClientId: string) => void;
  reorderDishes: (sectionClientId: string, orderedClientIds: string[]) => void;
  handleSearch: (sectionClientId: string, term: string) => void;
  pickDishImage: (sectionClientId: string, dishClientId: string) => void;
  onDishImageFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onDishImageAdvisorImprove: () => Promise<void>;
  onDishImageCropConfirm: (crop: DishImageCropConfirm) => Promise<void>;
  onPublish: () => Promise<void>;
  openMenuPreviewImagePicker: () => void;
  onMenuPreviewImageFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onMenuPreviewImageAdvisorImprove: () => Promise<void>;
  onMenuPreviewImageCropConfirm: (crop: DishImageCropConfirm) => Promise<void>;
  resolvePersistedDishTarget: (target: { sectionClientId: string; dishClientId: string }) => Promise<{ section: PersistedEditorSection; dish: PersistedEditorDish }>;
  moveDishImageAdvisorToCrop: () => void;
  moveMenuPreviewImageAdvisorToCrop: () => void;
  requestMenuAITrackerSync: () => void;
  closeDishImageAdvisor: (opts?: { keepTarget?: boolean }) => void;
  closeDishImageCropper: (opts?: { keepTarget?: boolean }) => void;
  closeMenuPreviewImageAdvisor: () => void;
  closeMenuPreviewImageCropper: () => void;
  toggleSameDayBooking: (sectionClientId: string, dishClientId: string, blocked: boolean) => Promise<void>;
  // Coordination id: dessert_section_source_v1 - the confirmation raised on the
  // first edit of a general-carta mirror. Nothing is persisted to the carta until
  // the operator confirms.
  dessertSyncConfirm: { sectionLabel: string } | null;
  confirmDessertSync: () => Promise<void>;
  cancelDessertSync: () => void;

  // Render helpers (defined inside the hook for access to state)
  renderMenuPreviewUploadArea: () => React.ReactNode;
};

export function useMenuEditor(options: { embedded?: boolean } = {}): UseMenuEditorReturn {
  const embedded = !!options.embedded;
  const pageContext = usePageContext();
  const data = pageContext.data as { menu: GroupMenuV2 | null; slider?: MenuSlider | null; error: string | null; editorPreviewOpen?: boolean };
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const { pushToast } = useToasts();
  const initialSlider = data.slider ?? null;
  const initialMenuPreviewState = useMemo(() => resolveMenuPreviewState(data.menu), []);

  const [error, setError] = useState<string | null>(data.error);
  const [menuId, setMenuId] = useState<number | null>(data.menu?.id ?? null);
  const [isDraft, setIsDraft] = useState<boolean>(data.menu?.is_draft ?? false);
  const [step, setStepState] = useState<number>(data.menu ? 3 : 0);
  // Coordination id: menu_add_modal_cancel_v1 - a draft created by this wizard
  // is provisional until the operator reaches the editor (step 3); cancelling
  // before that must leave no menu behind.
  const createdDraftRef = useRef<number | null>(null);
  const wizardFinishedRef = useRef(false);
  const setStep = useCallback((next: number) => {
    if (next >= 3) wizardFinishedRef.current = true;
    setStepState(next);
  }, []);
  const [menuType, setMenuType] = useState<MenuTypeCode>(normalizeMenuType(data.menu?.menu_type));
  const [title, setTitle] = useState<string>(data.menu?.menu_title || "");
  const [price, setPrice] = useState<string>(data.menu?.price || "0");
  const [subtitles, setSubtitles] = useState<string[]>(data.menu?.menu_subtitle?.length ? data.menu.menu_subtitle : [""]);
  const [active, setActive] = useState<boolean>(data.menu?.active ?? false);
  const [showDishImages, setShowDishImages] = useState<boolean>(!!data.menu?.show_dish_images);
  // Coordination id: menu_section_tabs_flag (backoffice -> DB -> public API -> preact)
  const [showSectionTabs, setShowSectionTabs] = useState<boolean>(!!data.menu?.show_section_tabs);
  const [showMenuPreviewImage, setShowMenuPreviewImage] = useState<boolean>(initialMenuPreviewState.showMenuPreviewImage);
  const [sections, setSections] = useState<EditorSection[]>([]);
  const [includedCoffee, setIncludedCoffee] = useState<boolean>(false);
  const [beverageType, setBeverageType] = useState<string>(DEFAULT_BEVERAGE.type);
  const [beverageOptions, setBeverageOptions] = useState<BeverageOption[]>([]);
  const [menuWeekdays, setMenuWeekdays] = useState<Record<string, boolean>>(() => defaultMenuWeekdays());
  const [menuWeekdayBusy, setMenuWeekdayBusy] = useState(false);
  const [beverageModalOpen, setBeverageModalOpen] = useState(false);
  const [beverageDeleteTarget, setBeverageDeleteTarget] = useState<BeverageDeleteTarget | null>(null);
  const [beveragePrice, setBeveragePrice] = useState<string>("");
  const [beverageHasSupplement, setBeverageHasSupplement] = useState<boolean>(false);
  const [beverageSupplementPrice, setBeverageSupplementPrice] = useState<string>("");
  const [minPartySize, setMinPartySize] = useState<string>("8");
  const [mainLimit, setMainLimit] = useState<boolean>(false);
  const [mainLimitNum, setMainLimitNum] = useState<string>("1");
  const [comments, setComments] = useState<string[]>([""]);
  const [importantInfo, setImportantInfo] = useState<string[]>([""]);
  // Coordination id: special_menu_sections_v1
  const [specialMenuSections, setSpecialMenuSections] = useState<SpecialMenuSection[]>(() => data.menu?.special_menu_sections ? [...data.menu.special_menu_sections].sort((a, b) => a.position - b.position) : []);
  const [specialMenuSectionBusy, setSpecialMenuSectionBusy] = useState<Record<number, boolean>>({});
  // Coordination id: special_menu_visibility_v1
  const [menuWebPlacement, setMenuWebPlacementState] = useState<string>(normalizeWebPlacement(data.menu?.web_placement));
  const [menuPublicActive, setMenuPublicActiveState] = useState<boolean>(data.menu?.menu_public_active ?? true);
  const [menuVisibilityBusy, setMenuVisibilityBusy] = useState<boolean>(false);
  const [menuSpecialDate, setMenuSpecialDateState] = useState<MenuSpecialDate | null>(data.menu?.special_date ?? null);
  const [specialDateOptions, setSpecialDateOptions] = useState<SpecialDateListEntry[]>([]);
  // Coordination id: special_menu_cta_v1
  const [specialCta, setSpecialCta] = useState<SpecialMenuCta>(() => withSpecialCtaDefaults(data.menu?.special_cta));
  // Coordination id: special_menu_principales_v1
  const [specialPrincipalesEnabled, setSpecialPrincipalesEnabledState] = useState<boolean>(!!data.menu?.special_principales_enabled);
  const [specialPrincipalesBusy, setSpecialPrincipalesBusy] = useState(false);
  // Coordination id: special_menu_group_booking_v1 - Si/No dropdowns that make
  // this special menu bookable as a group menu with mandatory principals.
  const [specialGroupMenuEnabled, setSpecialGroupMenuEnabledState] = useState<boolean>(!!data.menu?.special_group_menu_enabled);
  const [specialPrincipalesRequired, setSpecialPrincipalesRequiredState] = useState<boolean>(!!data.menu?.special_principales_required);
  const [specialGroupBookingBusy, setSpecialGroupBookingBusy] = useState(false);
  const [specialPrincipalesSearchTerms, setSpecialPrincipalesSearchTerms] = useState<Record<number, string>>({});
  const [specialPrincipalesSearchResults, setSpecialPrincipalesSearchResults] = useState<Record<number, DishCatalogItem[]>>({});
  const specialPrincipalesTimerRef = useRef<Record<number, number>>({});
  const [specialCtaBusy, setSpecialCtaBusy] = useState(false);
  const [ctaMenuOptions, setCtaMenuOptions] = useState<GroupMenuV2Summary[]>([]);
  const [menuPreviewImageUrl, setMenuPreviewImageUrl] = useState<string>(initialMenuPreviewState.menuPreviewImageUrl);
  const [menuPreviewAIRequested, setMenuPreviewAIRequested] = useState<boolean>(initialMenuPreviewState.menuPreviewAIRequested);
  const [menuPreviewAIGenerating, setMenuPreviewAIGenerating] = useState<boolean>(initialMenuPreviewState.menuPreviewAIGenerating);
  const [menuPreviewImageBusy, setMenuPreviewImageBusy] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const beverageSavePendingRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");
  // Coordination id: menu_editor_preview_open_v1 - seeded from the per-menu
  // preference the page's initial menu REST carries (user + restaurant + menu
  // id); saved over the socket below.
  const [desktopPreviewOpen, setDesktopPreviewOpenState] = useState(data.editorPreviewOpen ?? true);
  const [desktopPreviewDocked, setDesktopPreviewDocked] = useState(true);
  const [previewThemeConfig, setPreviewThemeConfig] = useState<PreviewThemeConfig | null>(null);
  const [previewThemeLoading, setPreviewThemeLoading] = useState(true);
  const [allergenModal, setAllergenModal] = useState<{ open: boolean; sectionClientId: string; dishClientId: string } | null>(null);
  const [searchTerms, setSearchTerms] = useState<Record<string, string>>({});
  const [searchResults, setSearchResults] = useState<Record<string, DishCatalogItem[]>>({});
  const [sectionLoadingState, setSectionLoadingState] = useState<Record<string, "loading" | "error" | null>>({});
  // Coordination id: dessert_section_source_v1 - mirrors keep their edits local
  // until confirmed; the modal opens on the first edit, and the general carta
  // endpoint only runs on "Aplicar cambios".
  const [dessertSyncConfirm, setDessertSyncConfirm] = useState<{ sectionLabel: string } | null>(null);
  const pendingDessertSectionsRef = useRef<Set<string>>(new Set());
  const generalDessertTargetRef = useRef<{ menuId: number; sectionId: number } | null>(null);
  const [menuAITracker, setMenuAITracker] = useState<MenuAITrackerState>(() => buildMenuAITracker(data.menu));
  const [dishImageTarget, setDishImageTarget] = useState<{ sectionClientId: string; dishClientId: string } | null>(null);
  const [dishImageAdvisorDraft, setDishImageAdvisorDraft] = useState<DishImageCropDraft | null>(null);
  const [dishImageAdvisorBusy, setDishImageAdvisorBusy] = useState(false);
  const [dishImageCropDraft, setDishImageCropDraft] = useState<DishImageCropDraft | null>(null);
  const [dishImageBusy, setDishImageBusy] = useState(false);
  const [menuPreviewImageAdvisorDraft, setMenuPreviewImageAdvisorDraft] = useState<MenuPreviewImageDraft | null>(null);
  const [menuPreviewImageAdvisorBusy, setMenuPreviewImageAdvisorBusy] = useState(false);
  const [menuPreviewImageCropDraft, setMenuPreviewImageCropDraft] = useState<MenuPreviewImageDraft | null>(null);
  const [menuPreviewImageCropBusy, setMenuPreviewImageCropBusy] = useState(false);

  const searchTimerRef = useRef<Record<string, number>>({});
  const dishImageInputRef = useRef<HTMLInputElement | null>(null);
  const menuPreviewImageInputRef = useRef<HTMLInputElement | null>(null);
  const previewDockTimerRef = useRef<number | null>(null);
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  // Coordination id: comida_autosave_order_v1 - debounced section saves are chained,
  // never concurrent: two overlapping syncs can land out of order and the older
  // snapshot would win on the server, resurrecting text the operator already changed.
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const annotationsTimerRef = useRef<number | null>(null);
  const basicsTimerRef = useRef<number | null>(null);
  const menuAIWSRetryRef = useRef<number | null>(null);
  const menuAIWSSocketRef = useRef<WebSocket | null>(null);
  const menuAIWSAttemptsRef = useRef(0);
  const beverageWSMenuIdRef = useRef<number | null>(null);
  const menuAIWSAuthToastShownRef = useRef(false);
  const dishImageAdvisorDraftRef = useRef<DishImageCropDraft | null>(null);
  const dishImageCropDraftRef = useRef<DishImageCropDraft | null>(null);
  const menuPreviewImageAdvisorDraftRef = useRef<MenuPreviewImageDraft | null>(null);
  const menuPreviewImageCropDraftRef = useRef<MenuPreviewImageDraft | null>(null);
  const pushToastRef = useRef(pushToast);
  const menuAITrackerRef = useRef<MenuAITrackerState>(menuAITracker);
  const sectionsRef = useRef<EditorSection[]>([]);
  const renderCountRef = useRef(0);
  const lastSavedBasicsRef = useRef<string>("");
  const inFlightBasicsRef = useRef<string | null>(null);
  const lastSavedSectionsRef = useRef<string>("");
  const lastSavedSectionsStructureRef = useRef<string>("");
  const lastSavedSectionDishesRef = useRef<Record<string, string>>({});
  const lastSavedSectionAnnotationsRef = useRef<Record<string, string>>({});
  const lastSavedSectionDishSyncRef = useRef<Record<string, SectionDishSyncState>>({});
  const inFlightSectionsRef = useRef<string | null>(null);
  const inFlightSectionAnnotationsRef = useRef<Record<string, string>>({});
  const syncRequestSeqRef = useRef(0);
  const sameDayBookingBlockedRef = useRef<Set<number>>(new Set());

  const isALaCarte = isALaCarteMenuType(menuType);
  const isSpecial = isSpecialMenuType(menuType);
  const hasSecondaryBasicsField = !isALaCarte && !isSpecial;

  const basicsDraft = useMemo<BasicsDraft>(
    () => ({
      title,
      price,
      active,
      menuType,
      subtitles,
      showDishImages,
      showSectionTabs,
      showMenuPreviewImage,
      includedCoffee,
      beverageType,
      beveragePrice,
      beverageHasSupplement,
      beverageSupplementPrice,
      comments,
      importantInfo,
      minPartySize,
      mainLimit,
      mainLimitNum,
    }),
    [active, beverageHasSupplement, beveragePrice, beverageSupplementPrice, beverageType, comments, importantInfo, includedCoffee, mainLimit, mainLimitNum, menuType, minPartySize, price, showDishImages, showSectionTabs, showMenuPreviewImage, subtitles, title],
  );
  const basicsPayload = useMemo(() => buildBasicsPayload(basicsDraft), [basicsDraft]);
  const basicsFingerprint = useMemo(() => JSON.stringify(basicsPayload), [basicsPayload]);
  const sectionsFingerprint = useMemo(() => getSectionsFingerprint(sections), [sections]);
  const shouldReduceMotion = useReducedMotion() ?? false;
  const sectionOrder = useMemo(() => sections.map((sec) => sec.clientId), [sections]);
  const menuAIDishesById = useMemo(() => {
    const map = new Map<number, MenuAIDishTracker>();
    for (const row of menuAITracker.dishes) {
      if (!row || !Number.isFinite(row.dish_id) || row.dish_id <= 0) continue;
      map.set(row.dish_id, row);
    }
    return map;
  }, [menuAITracker]);
  const dishImageAdvisorPreviewKB = useMemo(
    () => (dishImageAdvisorDraft?.file?.size ? Math.round(dishImageAdvisorDraft.file.size / 1024) : 0),
    [dishImageAdvisorDraft],
  );
  const menuPreviewImageAdvisorPreviewKB = useMemo(
    () => (menuPreviewImageAdvisorDraft?.file?.size ? Math.round(menuPreviewImageAdvisorDraft.file.size / 1024) : 0),
    [menuPreviewImageAdvisorDraft],
  );
  const loadingSectionTitles = useMemo(() => {
    const fromMenu = Array.isArray(data.menu?.sections) ? data.menu.sections : [];
    if (fromMenu.length > 0) {
      return fromMenu.map((section, idx) => section.title?.trim() || `Seccion ${idx + 1}`);
    }
    return ["Entrantes", "Principales", "Postres"];
  }, [data.menu]);

  // Sync refs
  useEffect(() => { sectionsRef.current = sections; }, [sections]);
  useEffect(() => { dishImageAdvisorDraftRef.current = dishImageAdvisorDraft; }, [dishImageAdvisorDraft]);
  useEffect(() => { dishImageCropDraftRef.current = dishImageCropDraft; }, [dishImageCropDraft]);
  useEffect(() => { menuPreviewImageAdvisorDraftRef.current = menuPreviewImageAdvisorDraft; }, [menuPreviewImageAdvisorDraft]);
  useEffect(() => { menuPreviewImageCropDraftRef.current = menuPreviewImageCropDraft; }, [menuPreviewImageCropDraft]);
  useEffect(() => { pushToastRef.current = pushToast; }, [pushToast]);
  useEffect(() => { menuAITrackerRef.current = menuAITracker; }, [menuAITracker]);

  const [sectionLoadedDishes, setSectionLoadedDishes] = useState<Set<string>>(() => {
    const persisted = new Set<string>();
    if (data.menu?.sections) {
      for (const sec of data.menu.sections) {
        if (sec.id) persisted.add(String(sec.id));
      }
    }
    return persisted;
  });

  // --- dessert general-carta helpers (coordination id: dessert_section_source_v1) ---
  // A "postres" section can mirror the restaurant's general desserts carta. Its
  // dishes live in the carta's own section, so every write is routed there after
  // an explicit confirmation; a custom postres section instead owns an
  // independent copy seeded once from the carta.
  // Opens (or keeps open) the confirmation modal as soon as a mirror dish changes,
  // without hitting any endpoint. Returns true when the section is a mirror.
  const noteDessertChange = useCallback((sectionClientId: string): boolean => {
    const section = sectionsRef.current.find((row) => row.clientId === sectionClientId);
    if (!section || !isGeneralDessertSection(section.kind, section.dessertSource)) return false;
    pendingDessertSectionsRef.current.add(sectionClientId);
    setDessertSyncConfirm((prev) => prev ?? { sectionLabel: section.title.trim() || "Postres" });
    console.log("[checkpoint] dessert_general_section_change_pending", `section=${sectionClientId}`);
    return true;
  }, []);

  const resolveGeneralDessertTarget = useCallback(async (): Promise<{ menuId: number; sectionId: number } | null> => {
    if (generalDessertTargetRef.current) return generalDessertTargetRef.current;
    try {
      const resolved = await api.menus.gruposV2.resolvePostres();
      if (!resolved.success || !resolved.menu_id) return null;
      const menuRes = await api.menus.gruposV2.get(resolved.menu_id);
      if (!menuRes.success || !menuRes.menu) return null;
      const section = (menuRes.menu.sections || []).find(
        (row) => String(row.kind || "").toLowerCase().trim() === "postres",
      );
      if (!section) return null;
      const target = { menuId: resolved.menu_id, sectionId: section.id };
      generalDessertTargetRef.current = target;
      return target;
    } catch {
      return null;
    }
  }, [api]);

  const fetchSectionDishesRaw = useCallback(async (sectionId: number): Promise<EditorDish[]> => {
    if (!menuId) return [];
    const res = await api.menus.gruposV2.getSectionDishes(menuId, sectionId);
    if (!res.success || !res.dishes) return [];
    return res.dishes.map((dish) => mapApiDish(dish));
  }, [api, menuId]);

  const pushGeneralDessertDishes = useCallback(async (dishes: EditorDish[]) => {
    const target = await resolveGeneralDessertTarget();
    if (!target) throw new Error("No se pudo resolver la carta general de postres");
    const payload = dishes
      .map((dish) => ({
        id: dish.id,
        catalog_dish_id: dish.catalog_dish_id ?? null,
        title: dish.title.trim(),
        description: dish.description,
        description_enabled: dish.description_enabled,
        allergens: dish.allergens,
        supplement_enabled: dish.supplement_enabled,
        supplement_price: dish.supplement_price,
        price: dish.price,
        active: dish.active,
      }));
    const res = await api.menus.gruposV2.putSectionDishes(target.menuId, target.sectionId, payload);
    if (!res.success) throw new Error(res.message || "No se pudo actualizar la carta general de postres");
    console.log("[checkpoint] dessert_general_section_pushed", `section=${target.sectionId}`, `dishes=${payload.length}`);
    return { target, res };
  }, [api, resolveGeneralDessertTarget]);

  // A custom postres section starts as an independent copy of the general carta:
  // the rows are re-keyed so they are inserted into (and only owned by) this menu.
  const seedCustomDessertSection = useCallback(async (sectionClientId: string) => {
    const target = await resolveGeneralDessertTarget();
    if (!target) return;
    const res = await api.menus.gruposV2.getSectionDishes(target.menuId, target.sectionId);
    if (!res.success || !res.dishes || res.dishes.length === 0) return;
    const seeded = res.dishes.map((dish) => ({
      ...mapApiDish(dish),
      id: undefined,
      catalog_dish_id: dish.catalog_dish_id ?? null,
      read_only: false,
      clientId: uid("dish"),
    })) as EditorDish[];
    setSections((prev) => prev.map((section) => (
      section.clientId === sectionClientId && section.dishes.length === 0
        ? { ...section, dishes: withDishPositions(seeded) }
        : section
    )));
    console.log("[checkpoint] dessert_custom_section_seeded", `section=${sectionClientId}`, `dishes=${seeded.length}`);
  }, [api, resolveGeneralDessertTarget]);

  // Every dish mutation (edit, image, same-day booking) must target the section
  // that owns the rows: the general carta for a mirror, the section itself otherwise.
  const resolveDishWriteTarget = useCallback(
    async (section: EditorSection): Promise<{ menuId: number; sectionId: number }> => {
      if (isGeneralDessertSection(section.kind, section.dessertSource)) {
        const target = await resolveGeneralDessertTarget();
        if (target) return target;
      }
      if (!menuId || !section.id) throw new Error("Seccion sin guardar");
      return { menuId, sectionId: section.id };
    },
    [menuId, resolveGeneralDessertTarget],
  );

  // Reloads the given mirror sections from the general carta and re-baselines their
  // dish fingerprints, so the editor shows exactly what the carta holds.
  const reloadMirrorSections = useCallback(async (clientIds: string[]) => {
    for (const clientId of clientIds) {
      const section = sectionsRef.current.find((row) => row.clientId === clientId);
      if (!section?.id) continue;
      const fresh = await fetchSectionDishesRaw(section.id);
      const dishes = withDishPositions(fresh);
      setSections((prev) => prev.map((row) => (row.clientId === clientId ? { ...row, dishes } : row)));
      lastSavedSectionDishesRef.current[clientId] = getSectionDishesFingerprint({ ...section, dishes });
    }
  }, [fetchSectionDishesRaw]);

  // "Aplicar cambios": this is the only place that writes a mirror to the general
  // desserts carta. Until here, every edit stayed local.
  const confirmDessertSync = useCallback(async () => {
    const clientIds = Array.from(pendingDessertSectionsRef.current);
    setDessertSyncConfirm(null);
    if (clientIds.length === 0) return;
    let failed = false;
    for (const clientId of clientIds) {
      const section = sectionsRef.current.find((row) => row.clientId === clientId);
      if (!section) continue;
      try {
        await pushGeneralDessertDishes(section.dishes);
      } catch (err) {
        failed = true;
        pushToastRef.current({ kind: "error", title: "Error", message: err instanceof Error ? err.message : "No se pudo actualizar la carta general de postres" });
      }
    }
    pendingDessertSectionsRef.current = new Set();
    await reloadMirrorSections(clientIds);
    if (!failed) {
      pushToastRef.current({ kind: "success", title: "Carta general actualizada", message: "Los cambios se han aplicado a la carta general de postres." });
    }
  }, [pushGeneralDessertDishes, reloadMirrorSections]);

  // "Cancelar": drop the pending edits and show the carta again.
  const cancelDessertSync = useCallback(() => {
    const clientIds = Array.from(pendingDessertSectionsRef.current);
    setDessertSyncConfirm(null);
    pendingDessertSectionsRef.current = new Set();
    void reloadMirrorSections(clientIds);
  }, [reloadMirrorSections]);

  // --- patchBasics ---
  const patchBasics = useCallback(
    async ({ payload, fingerprint, force = false }: { payload: BasicsPayload; fingerprint: string; force?: boolean }) => {
      if (!menuId) return;
      if (!force && (lastSavedBasicsRef.current === fingerprint || inFlightBasicsRef.current === fingerprint)) return;
      inFlightBasicsRef.current = fingerprint;
      setSaveState("saving");
      try {
        const res = await api.menus.gruposV2.patchBasics(menuId, payload);
        if (!res.success) throw new Error(res.message || "No se pudo guardar");
        lastSavedBasicsRef.current = fingerprint;
        setSaveState("saved");
      } catch (e) {
        setSaveState("error");
        pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar" });
      } finally {
        if (inFlightBasicsRef.current === fingerprint) {
          inFlightBasicsRef.current = null;
        }
      }
    },
    [api, menuId, pushToast],
  );

  // --- syncSectionsAndDishes ---
  const syncSectionsAndDishes = useCallback(
    async ({ sectionsSnapshot, fingerprint, force = false }: { sectionsSnapshot: EditorSection[]; fingerprint: string; force?: boolean }) => {
      if (!menuId || sectionsSnapshot.length === 0) return sectionsSnapshot;
      if (!force && (lastSavedSectionsRef.current === fingerprint || inFlightSectionsRef.current === fingerprint)) {
        return sectionsSnapshot;
      }

      const requestSeq = syncRequestSeqRef.current + 1;
      syncRequestSeqRef.current = requestSeq;
      inFlightSectionsRef.current = fingerprint;
      setSaveState("saving");

      try {
        let rebuilt = sectionsSnapshot.map((section, idx) => ({
          ...section,
          position: idx,
          dishes: section.dishes,
        }));
        let needsStateReconcile = false;

        const shouldSyncStructure = force
          || getSectionsStructureFingerprint(sectionsSnapshot) !== lastSavedSectionsStructureRef.current
          || rebuilt.some((section) => !section.id);

        if (shouldSyncStructure) {
          const structure = rebuilt.map((sec, idx) => ({
            id: sec.id,
            title: sec.title.trim(),
            display_title: sec.displayTitle.trim(),
            subtitle: sec.subtitle.trim(),
            tab_label: sec.tabLabel.trim(),
            kind: sec.kind,
            // Coordination id: dessert_section_source_v1
            dessert_source: sec.dessertSource,
            position: idx,
            annotations: normalizeSectionAnnotations(sec.annotations),
          }));
          const resSections = await api.menus.gruposV2.putSections(menuId, structure);
          if (!resSections.success) throw new Error(resSections.message || "No se pudieron guardar las secciones");
          needsStateReconcile = true;
          rebuilt = (resSections.sections || []).map((sec, idx) => {
            const local = rebuilt[idx];
            const mapped = mapApiSection(sec, local);
            // A mirror owns no rows of its own: adopt the carta the server returned
            // when the local copy is empty (e.g. a freshly added section); otherwise
            // keep the local list so unconfirmed edits survive the structure save.
            if (mirrorShouldAdoptServerDishes(mapped, local)) {
              mapped.dishes = withDishPositions(mapped.dishes);
            } else {
              mapped.dishes = withDishPositions(local?.dishes || mapped.dishes);
            }
            return mapped;
          });
        }

        const changedSectionClientIds = force
          ? new Set(rebuilt.map((section) => section.clientId))
          : new Set(rebuilt.filter((section) => getSectionsDishFingerprintMap([section])[section.clientId] !== lastSavedSectionDishesRef.current[section.clientId]).map((section) => section.clientId));

        for (const section of rebuilt) {
          if (!section.id || !changedSectionClientIds.has(section.clientId)) continue;
          // General-carta mirrors write to the shared carta, handled below, never to
          // their own (empty) section rows.
          if (isGeneralDessertSection(section.kind, section.dessertSource)) continue;

          // Coordination id: comida_autosave_v1 — blank titles are persisted, never skipped.

          const previousSectionSyncState = lastSavedSectionDishSyncRef.current[section.clientId];
          const nextSectionSyncState = { order: "", byId: {} }; // placeholder

          const allSectionDishesPersisted = section.dishes.every((dish) => !!dish.id);
          const canSyncBySingleDishPatch = !force && !shouldSyncStructure && !!previousSectionSyncState && allSectionDishesPersisted;

          const sectionSyncState = {
            ids: section.dishes.map((dish) => dish.id || 0),
            byId: {} as Record<string, string>,
          };
          section.dishes.forEach((dish) => {
            if (!dish.id) return;
            sectionSyncState.byId[String(dish.id)] = getDishPatchFingerprint(dish, isALaCarte);
          });
          const order = JSON.stringify(sectionSyncState.ids);
          const currentOrder = previousSectionSyncState ? previousSectionSyncState.order : "";
          const orderChanged = order !== currentOrder;
          if (canSyncBySingleDishPatch && !orderChanged) {
            const changedDishes = section.dishes.filter((dish) => {
              if (!dish.id) return false;
              const dishId = String(dish.id);
              return sectionSyncState.byId[dishId] !== (previousSectionSyncState?.byId[dishId] ?? "");
            });
            if (changedDishes.length > 0) {
              for (const dish of changedDishes) {
                if (!dish.id) continue;
                const trimmedTitle = dish.title.trim();
                const patched = await api.menus.gruposV2.patchSectionDish(menuId, section.id, dish.id, {
                  catalog_dish_id: dish.catalog_dish_id ?? null,
                  title: trimmedTitle,
                  description: dish.description,
                  description_enabled: dish.description_enabled,
                  allergens: dish.allergens,
                  supplement_enabled: dish.supplement_enabled,
                  supplement_price: dish.supplement_price,
                  price: isALaCarte ? dish.price : null,
                  active: dish.active,
                  apply_to_catalog: dish.apply_to_catalog === true,
                });
                if (!patched.success) throw new Error(patched.message || "No se pudo guardar el plato");
              }
            }
          }

          const payloadDishes: Array<{
            id?: number; catalog_dish_id?: number | null; title: string; description: string; description_enabled: boolean; allergens: string[];
            supplement_enabled: boolean; supplement_price: number | null; price: number | null; active: boolean;
            apply_to_catalog?: boolean;
          }> = [];
          const localDishes: EditorDish[] = [];
          let localDishMutated = false;

          for (const dish of section.dishes) {
            const trimmedTitle = dish.title.trim();
            let catalogId = dish.catalog_dish_id ?? null;
            if (!catalogId && !dish.id && trimmedTitle) {
              const upsert = await api.menus.dishesCatalog.upsert({
                id: undefined, title: trimmedTitle, description: dish.description.trim(),
                allergens: dish.allergens, default_supplement_enabled: dish.supplement_enabled,
                default_supplement_price: dish.supplement_price,
              });
              if (upsert.success) catalogId = upsert.dish.id;
            }
            if (catalogId && !dish.catalog_dish_id) {
              localDishMutated = true;
              localDishes.push({ ...dish, catalog_dish_id: catalogId });
            } else {
              localDishes.push(dish);
            }
            payloadDishes.push({
              id: dish.id, catalog_dish_id: catalogId, title: trimmedTitle, description: dish.description,
              description_enabled: dish.description_enabled,
              allergens: dish.allergens, supplement_enabled: dish.supplement_enabled,
              supplement_price: dish.supplement_price, price: isALaCarte ? dish.price : null, active: dish.active,
              apply_to_catalog: dish.apply_to_catalog === true,
            });
          }

          if (localDishMutated) needsStateReconcile = true;
          section.dishes = withDishPositions(localDishes);

          const saved = await api.menus.gruposV2.putSectionDishes(menuId, section.id, payloadDishes);
          if (!saved.success) throw new Error(saved.message || "No se pudieron guardar los platos");

          const prevByID = new Map<number, EditorDish>();
          section.dishes.forEach((dish) => { if (dish.id) prevByID.set(dish.id, dish); });
          // The snapshot in `section.dishes` is the value we SENT; the operator may
          // have typed more while the request was in flight, so merge the echo
          // against the live dish. Match by the stable clientId, which also covers a
          // brand-new dish that only got its server id during this same save
          // (coordination id: autosave_three_way_merge_v1).
          const liveDishes = sectionsRef.current.find((row) => row.clientId === section.clientId)?.dishes;
          const liveByClientId = new Map<string, EditorDish>();
          (liveDishes || []).forEach((dish) => liveByClientId.set(dish.clientId, dish));
          const merged = (saved.dishes || []).map((dish, dishIdx) => {
            const snapshotDish = section.dishes[dishIdx];
            const prev = (dish.id ? prevByID.get(dish.id) : undefined) || snapshotDish;
            const live = snapshotDish
              ? liveByClientId.get(snapshotDish.clientId)
              : (dish.id ? liveDishes?.find((row) => row.id === dish.id) : undefined);
            return mergeDishFromServer(prev, dish, live);
          });
          if (merged.length === section.dishes.length && merged.every((dish, idx) => dish === section.dishes[idx])) {
            // no-op
          } else {
            needsStateReconcile = true;
            section.dishes = merged;
          }
        }

        if (syncRequestSeqRef.current !== requestSeq) return sectionsSnapshot;
        if (needsStateReconcile) {
          // Adopt the persisted rows but keep any text typed after the snapshot,
          // so the debounced save never overwrites what is being written now.
          setSections((liveSections) => reconcileServerSections(sectionsSnapshot, rebuilt, liveSections));
        }
        const savedSource = needsStateReconcile ? rebuilt : sectionsSnapshot;
        lastSavedSectionsRef.current = needsStateReconcile ? getSectionsFingerprint(savedSource) : fingerprint;
        lastSavedSectionsStructureRef.current = getSectionsStructureFingerprint(savedSource);
        lastSavedSectionDishesRef.current = getSectionsDishFingerprintMap(savedSource);
        lastSavedSectionAnnotationsRef.current = getSectionsAnnotationsFingerprintMap(savedSource);
        lastSavedSectionDishSyncRef.current = getSectionsDishSyncStateMap(savedSource, isALaCarte);
        setSaveState("saved");
        return savedSource;
      } finally {
        if (inFlightSectionsRef.current === fingerprint) inFlightSectionsRef.current = null;
      }
    },
    [api, isALaCarte, menuId],
  );

  // --- useEffect: auto-save basics ---
  useEffect(() => {
    if (!hydrated || !menuId || step < 1) return;
    // Coordination id: comida_autosave_blank_v1 - the debounce timer is cancelled
    // BEFORE the "nothing to save" check: when the draft returns to the last saved
    // value (the operator typed and then cleared the field) a pending save of the
    // intermediate text must not land, or the cleared field resurrects on the next
    // reconcile/refetch.
    if (basicsTimerRef.current) window.clearTimeout(basicsTimerRef.current);
    if (lastSavedBasicsRef.current === basicsFingerprint || inFlightBasicsRef.current === basicsFingerprint) return;
    basicsTimerRef.current = window.setTimeout(() => {
      void patchBasics({ payload: basicsPayload, fingerprint: basicsFingerprint });
    }, 500);
    return () => { if (basicsTimerRef.current) window.clearTimeout(basicsTimerRef.current); };
  }, [basicsFingerprint, basicsPayload, hydrated, menuId, patchBasics, step]);

  // --- useEffect: auto-save sections ---
  useEffect(() => {
    if (!hydrated || !menuId || step < 2) return;
    // Coordination id: comida_autosave_blank_v1 - see the basics autosave above.
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    if (lastSavedSectionsRef.current === sectionsFingerprint || inFlightSectionsRef.current === sectionsFingerprint) return;
    const snapshot = sections;
    syncTimerRef.current = window.setTimeout(() => {
      void (async () => {
        try {
          const outcome: { error?: Error } = {};
          syncChainRef.current = syncChainRef.current
            .then(() => syncSectionsAndDishes({ sectionsSnapshot: snapshot, fingerprint: sectionsFingerprint }))
            .then(() => undefined, (e: unknown) => { outcome.error = e instanceof Error ? e : new Error("No se pudo guardar"); });
          await syncChainRef.current;
          if (outcome.error) throw outcome.error;
        } catch (e) {
          setSaveState("error");
          pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar" });
        }
      })();
    }, 700);
    return () => { if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current); };
  }, [hydrated, menuId, pushToast, sections, sectionsFingerprint, step, syncSectionsAndDishes]);

  // --- useEffect: auto-save annotations ---
  useEffect(() => {
    if (!hydrated || !menuId || step < 3) return;
    const changedSections = sections
      .filter((section): section is PersistedEditorSection => !!section.id)
      .map((section) => {
        const annotations = normalizeSectionAnnotations(section.annotations);
        const fingerprint = JSON.stringify(annotations);
        return { id: section.id, clientId: section.clientId, annotations, fingerprint };
      })
      .filter(({ clientId, fingerprint }) => (
        fingerprint !== (lastSavedSectionAnnotationsRef.current[clientId] || "")
        && fingerprint !== (inFlightSectionAnnotationsRef.current[clientId] || "")
      ));

    // Coordination id: comida_autosave_blank_v1 - see the basics autosave above.
    if (annotationsTimerRef.current) window.clearTimeout(annotationsTimerRef.current);
    if (changedSections.length === 0) return;
    annotationsTimerRef.current = window.setTimeout(() => {
      void (async () => {
        setSaveState("saving");
        for (const section of changedSections) {
          inFlightSectionAnnotationsRef.current[section.clientId] = section.fingerprint;
        }
        try {
          // Coordination id: comida_autosave_order_v1 - the structure sync also writes
          // annotations, so both writers share the chain: an annotation PATCH landing
          // after a structure save must never be the older snapshot.
          const outcome: { error?: Error } = {};
          await (syncChainRef.current = syncChainRef.current
            .then(async () => {
              for (const section of changedSections) {
                const res = await api.menus.gruposV2.patchSectionAnnotations(menuId, section.id, section.annotations);
                if (!res.success) throw new Error(res.message || "No se pudieron guardar las anotaciones");
                const persistedFingerprint = JSON.stringify(normalizeSectionAnnotations(res.annotations ?? section.annotations));
                lastSavedSectionAnnotationsRef.current[section.clientId] = persistedFingerprint;
                delete inFlightSectionAnnotationsRef.current[section.clientId];
              }
            })
            .then(() => undefined, (e: unknown) => { outcome.error = e instanceof Error ? e : new Error("No se pudieron guardar las anotaciones"); }));
          if (outcome.error) throw outcome.error;
          setSaveState("saved");
        } catch (e) {
          setSaveState("error");
          pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudieron guardar las anotaciones" });
        } finally {
          for (const section of changedSections) {
            if (inFlightSectionAnnotationsRef.current[section.clientId] === section.fingerprint) {
              delete inFlightSectionAnnotationsRef.current[section.clientId];
            }
          }
        }
      })();
    }, 600);
    return () => { if (annotationsTimerRef.current) window.clearTimeout(annotationsTimerRef.current); };
  }, [api, hydrated, menuId, pushToast, sections, step]);

  // --- applyDishAIState ---
  const applyDishAIState = useCallback(
    (dishId: number, patch: Partial<MenuAIDishTracker> & { foto_url?: string | null }) => {
      if (!Number.isFinite(dishId) || dishId <= 0) return;
      setMenuAITracker((prev) => updateMenuAITrackerDish(prev, dishId, patch));
      setSections((prev) => {
        let changed = false;
        const next = prev.map((section) => {
          let sectionChanged = false;
          const dishes = section.dishes.map((dish) => {
            if (dish.id !== dishId) return dish;
            const nextDish: EditorDish = {
              ...dish,
              ai_requested: patch.ai_requested ?? dish.ai_requested,
              ai_generating: patch.ai_generating ?? dish.ai_generating,
              ai_generated_img: patch.ai_generated_img ?? dish.ai_generated_img ?? null,
              foto_url: patch.foto_url ?? (!patch.ai_generating && patch.ai_generated_img ? patch.ai_generated_img : dish.foto_url),
            };
            if (nextDish.ai_requested === dish.ai_requested && nextDish.ai_generating === dish.ai_generating && nextDish.ai_generated_img === dish.ai_generated_img && nextDish.foto_url === dish.foto_url) return dish;
            sectionChanged = true;
            changed = true;
            return nextDish;
          });
          return sectionChanged ? { ...section, dishes } : section;
        });
        return changed ? next : prev;
      });
    },
    [],
  );

  // --- applyMenuPreviewAIState ---
  const applyMenuPreviewAIState = useCallback((patch: MenuPreviewTrackerPatch) => {
    if (patch.show_menu_preview_image !== undefined) {
      setShowMenuPreviewImage((prev) => (prev === patch.show_menu_preview_image ? prev : patch.show_menu_preview_image!));
    }
    if (patch.ai_requested !== undefined) setMenuPreviewAIRequested((prev) => (prev === patch.ai_requested ? prev : patch.ai_requested!));
    if (patch.ai_generating !== undefined) setMenuPreviewAIGenerating((prev) => (prev === patch.ai_generating ? prev : patch.ai_generating!));
    const nextURLRaw = patch.menu_preview_image_url ?? (typeof patch.ai_generated_img === "string" ? patch.ai_generated_img : undefined);
    if (nextURLRaw !== undefined) {
      const nextURL = String(nextURLRaw || "").trim();
      setMenuPreviewImageUrl((prev) => (prev === nextURL ? prev : nextURL));
      if (nextURL) setShowMenuPreviewImage(true);
    }
    if (patch.show_menu_preview_image === undefined && (patch.ai_requested || patch.ai_generating)) {
      setShowMenuPreviewImage(true);
    }
  }, []);

  // --- applyAITrackerSnapshot ---
  const applyAITrackerSnapshot = useCallback((rows: MenuAIDishTracker[]) => {
    if (!rows.length) return;
    const mergedRows = mergeMenuAIDishes(rows);
    const currentByDish = new Map<number, MenuAIDishTracker>();
    for (const row of menuAITrackerRef.current.dishes) {
      if (!Number.isFinite(row.dish_id) || row.dish_id <= 0) continue;
      currentByDish.set(row.dish_id, row);
    }
    const changedDishIds: number[] = [];
    for (const row of mergedRows) {
      const prev = currentByDish.get(row.dish_id);
      if (!prev || prev.ai_requested !== row.ai_requested || prev.ai_generating !== row.ai_generating || prev.ai_generated_img !== row.ai_generated_img) {
        changedDishIds.push(row.dish_id);
      }
    }
    if (changedDishIds.length === 0) return;
    const byDish = new Map<number, MenuAIDishTracker>();
    for (const row of mergedRows) byDish.set(row.dish_id, row);
    setMenuAITracker((prev) => ({ dishes: mergeMenuAIDishes([...prev.dishes, ...mergedRows]) }));
    setSections((prev) => {
      let changed = false;
      const next = prev.map((section) => {
        let sectionChanged = false;
        const dishes = section.dishes.map((dish) => {
          if (!dish.id) return dish;
          const tracked = byDish.get(dish.id);
          if (!tracked) return dish;
          const nextDish: EditorDish = {
            ...dish,
            ai_requested: tracked.ai_requested,
            ai_generating: tracked.ai_generating,
            ai_generated_img: tracked.ai_generated_img ?? null,
            foto_url: (!tracked.ai_generating && tracked.ai_generated_img) ? (tracked.ai_generated_img || dish.foto_url) : dish.foto_url,
          };
          if (nextDish.ai_requested === dish.ai_requested && nextDish.ai_generating === dish.ai_generating && nextDish.ai_generated_img === dish.ai_generated_img && nextDish.foto_url === dish.foto_url) return dish;
          changed = true;
          sectionChanged = true;
          return nextDish;
        });
        return sectionChanged ? { ...section, dishes } : section;
      });
      return changed ? next : prev;
    });
  }, []);

  // --- WebSocket effect ---
  useEffect(() => {
    if (!menuId) return;
    let disposed = false;
    let socket: WebSocket | null = null;

    const parseEventKind = (rawType: string): "started" | "completed" | "failed" | null => {
      const type = rawType.trim().toLowerCase();
      if (!type) return null;
      if (type === "started" || type === "ai_image_started") return "started";
      if (type === "completed" || type === "ai_image_completed") return "completed";
      if (type === "failed" || type === "ai_image_failed") return "failed";
      return null;
    };

    const applyMessageTracker = (payload: unknown) => {
      const rows = trackerFromWSPayload(payload);
      if (rows.length > 0) applyAITrackerSnapshot(rows);
      const previewPatch = trackerMenuPreviewFromWSPayload(payload);
      if (previewPatch) applyMenuPreviewAIState(previewPatch);
    };

    const applyBeverageOptions = (payload: Record<string, unknown>) => {
      const next = extractBeverageOptionsFromPayload(payload);
      setBeverageOptions(next);
      // Named observation point: frontend state updated from a backend frame.
      console.log(`[checkpoint] beverage_options_applied count=${next.length}`);
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      menuAIWSAttemptsRef.current += 1;
      const attempt = menuAIWSAttemptsRef.current;
      const backoffMs = Math.min(12000, 700 * (2 ** Math.max(0, attempt - 1)));
      const jitterMs = Math.round(Math.random() * 280);
      if (menuAIWSRetryRef.current) window.clearTimeout(menuAIWSRetryRef.current);
      menuAIWSRetryRef.current = window.setTimeout(() => {
        if (disposed) return;
        connect();
      }, backoffMs + jitterMs);
    };

    const connect = () => {
      if (disposed) return;
      const wsURL = buildGroupMenuAIWSURL(menuId);
      try {
        socket = new WebSocket(wsURL);
      } catch {
        scheduleReconnect();
        return;
      }
      menuAIWSSocketRef.current = socket;

      socket.addEventListener("open", () => {
        if (disposed) { socket?.close(); return; }
        menuAIWSAttemptsRef.current = 0;
        if (menuAIWSRetryRef.current) window.clearTimeout(menuAIWSRetryRef.current);
        try { socket?.send(JSON.stringify({ type: "weekday_refresh", menu_id: menuId })); } catch { /* ignore */ }
      });

      socket.addEventListener("message", (event: MessageEvent) => {
        if (disposed) return;
        let payload: Record<string, unknown> | null = null;
        try { payload = JSON.parse(String(event.data ?? "")) as Record<string, unknown>; } catch { return; }
        const type = String(payload.type ?? "").trim().toLowerCase();
        // Coordination id: menu_weekday_availability_v1 (WS frame -> grid state)
        const weekdayPatch = extractMenuWeekdaysFromPayload(payload);
        if (weekdayPatch) {
          setMenuWeekdays((prev) => ({ ...prev, ...weekdayPatch }));
          setMenuWeekdayBusy(false);
          if (type === "weekday_saved") setSaveState("saved");
          if (type === "weekday_error") setSaveState("error");
          if (type === "menu_weekdays" || type === "weekday_saved" || type === "weekday_error") return;
        }
        if (type === "weekday_error") {
          setMenuWeekdayBusy(false);
          setSaveState("error");
          return;
        }
        if (type === "beverage_options" || type === "beverage_error") {
          applyBeverageOptions(payload);
          // menu_config_save_toast_v1: ack of a beverage mutation sent from this tab.
          if (beverageSavePendingRef.current) {
            beverageSavePendingRef.current = false;
            setSaveState(type === "beverage_error" ? "error" : "saved");
          }
          return;
        }
        // Coordination id: special_menu_sections_image_state_v1 (background
        // task state -> section media: skeleton / final image / default).
        if (type === "special_section_image_started" || type === "special_section_image_ready" || type === "special_section_image_error") {
          const sectionId = Number(payload.section_id ?? 0);
          if (type === "special_section_image_error") {
            pushToast({ kind: "error", title: "Error", message: String(payload.message ?? "No se pudo subir la imagen") });
          }
          if (sectionId) {
            setSpecialMenuSections((prev) => prev.map((sec) => {
              if (sec.id !== sectionId) return sec;
              if (type === "special_section_image_ready") {
                return { ...sec, image_state: "ready", image_url: String(payload.image_url ?? sec.image_url) };
              }
              if (type === "special_section_image_error") {
                return { ...sec, image_state: "empty" };
              }
              return { ...sec, image_state: "uploading" };
            }));
          }
          console.log(`[checkpoint] special_section_image_ws_frame type=${type} section_id=${sectionId}`);
          return;
        }
        if (type === "sync" || type === "ai_update" || type === "tracker_update"
          || type === "hello" || type === "snapshot"
          || type === "preview_image_completed" || type === "preview_image_failed") {
          applyMessageTracker(payload);
          if (Array.isArray(payload.beverage_options)) applyBeverageOptions(payload);
        }
      });

      socket.addEventListener("close", () => {
        if (disposed) return;
        menuAIWSSocketRef.current = null;
        scheduleReconnect();
      });

      socket.addEventListener("error", () => {
        if (disposed) return;
        menuAIWSSocketRef.current = null;
        scheduleReconnect();
      });
    };

    connect();
    return () => {
      disposed = true;
      menuAIWSSocketRef.current = null;
      socket?.close();
      if (menuAIWSRetryRef.current) window.clearTimeout(menuAIWSRetryRef.current);
    };
  }, [menuId, applyAITrackerSnapshot, applyMenuPreviewAIState]);

  // --- Preview Theme ---
  const normalizePreviewThemeId = useCallback((rawThemeId?: string | null): string => {
    const raw = String(rawThemeId || "").trim().toLowerCase();
    if (!raw) return "villa-carmen";
    const alias = raw.replace(/[_\s]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
    const compact = alias.replace(/-/g, "");
    if (alias === "preact-copy" || alias === "preactcopy") return "villa-carmen";
    if (alias === "villa-carmen" || compact === "villacarmen" || compact === "villacaren") return "villa-carmen";
    return alias || "villa-carmen";
  }, []);

  const previewThemeId = useMemo(() => {
    if (!previewThemeConfig) return "villa-carmen";
    const fromOverride = previewThemeConfig.overrides[menuType || DEFAULT_MENU_TYPE];
    return normalizePreviewThemeId(fromOverride || previewThemeConfig.default_theme_id || "villa-carmen");
  }, [menuType, normalizePreviewThemeId, previewThemeConfig]);

  const previewThemeLabel = useMemo(() => {
    if (!previewThemeConfig) return "Plantilla no disponible";
    const options = Array.isArray(previewThemeConfig.themes) ? previewThemeConfig.themes : [];
    const match = options.find((theme) => theme.id === previewThemeId);
    return match?.name || previewThemeId;
  }, [previewThemeConfig, previewThemeId]);

  const previewNeedsUpgrade = useMemo(() => {
    if (isSpecial) return false;
    if (!previewThemeConfig) return false;
    return previewThemeConfig.assigned === false;
  }, [isSpecial, previewThemeConfig]);

  const previewUrl = "/menu-preview/index.html";

  const previewMenuPayload = useMemo(
    () =>
      buildPreviewMenuPayload({
        menuId,
        title,
        menuType,
        price,
        active,
        subtitles,
        showDishImages,
        showSectionTabs,
        showMenuPreviewImage,
        menuPreviewImageUrl,
        menuPreviewAIRequested,
        menuPreviewAIGenerating,
        beverageType,
        beveragePrice,
        beverageHasSupplement,
        beverageSupplementPrice,
        beverageOptions,
        includedCoffee,
        minPartySize,
        mainLimit,
        mainLimitNum,
        comments,
        importantInfo,
        // Coordination id: special_menu_sections_v1 - special menus carry image
        // sections only, so the standalone hero never reaches the preview.
        specialMenuImage: null,
        specialMenuSections,
        specialDate: menuSpecialDate,
        specialCta,
        menuAITracker,
        sections,
        normalizeSectionAnnotations,
        menuAIDishesById,
        toNumOrNull,
      }),
    [
      active,
      beverageHasSupplement,
      beverageOptions,
      beveragePrice,
      beverageSupplementPrice,
      beverageType,
      comments,
      importantInfo,
      includedCoffee,
      mainLimit,
      mainLimitNum,
      menuAIDishesById,
      menuAITracker,
      menuId,
      menuType,
      minPartySize,
      price,
      sections,
      showDishImages,
      showSectionTabs,
      showMenuPreviewImage,
      menuPreviewImageUrl,
      menuPreviewAIRequested,
      menuPreviewAIGenerating,
      specialMenuSections,
      menuSpecialDate,
      specialCta,
      subtitles,
      title,
    ],
  );


  // --- preview theme fetch ---
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPreviewThemeLoading(true);
      try {
        const res = await api.settings.getWebsiteMenuTemplates();
        if (cancelled || !res.success) return;
        const overrides = (res.overrides as Record<string, string>) || {};
        const assigned = typeof res.assigned === "boolean" ? res.assigned : (Boolean((res.default_theme_id || "").trim()) || Object.keys(overrides).length > 0);
        setPreviewThemeConfig({
          assigned,
          default_theme_id: res.default_theme_id || "villa-carmen",
          overrides,
          themes: Array.isArray(res.themes) ? res.themes : [],
        });
      } catch {
        if (!cancelled) setPreviewThemeConfig(null);
      } finally {
        if (!cancelled) setPreviewThemeLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [api]);

  // Preview updates are sent by CrearPage, which adds hydrated slider data to
  // the payload before posting. Keeping one owner prevents duplicate iframe renders.

  // --- createDraftAndContinue ---
  const createDraftAndContinue = useCallback(async () => {
    setBusy(true);
    try {
      const created = await api.menus.gruposV2.createDraft({ menu_type: menuType });
      if (!created.success) throw new Error(created.message || "No se pudo crear borrador");
      createdDraftRef.current = created.menu_id;
      const loaded = await api.menus.gruposV2.get(created.menu_id);
      if (!loaded.success) throw new Error(loaded.message || "No se pudo cargar borrador");
      const mapped = mapApiMenu(loaded.menu);
      const mappedIsALaCarte = isALaCarteMenuType(mapped.menuType);
      setMenuId(created.menu_id);
      setIsDraft(true);
      setTitle(mapped.title);
      setPrice(mapped.price || "0");
      setActive(mapped.active);
      setSubtitles(mapped.subtitles.length ? mapped.subtitles : [""]);
      setShowDishImages(mapped.showDishImages);
      setShowSectionTabs(mapped.showSectionTabs);
      setShowMenuPreviewImage(mapped.showMenuPreviewImage);
      setMenuPreviewImageUrl(mapped.menuPreviewImageUrl);
      setMenuPreviewAIRequested(mapped.menuPreviewAIRequested);
      setMenuPreviewAIGenerating(mapped.menuPreviewAIGenerating);
      setSections(mapped.sections);
      setMenuAITracker(buildMenuAITracker(loaded.menu, mapped.sections));
      setIncludedCoffee(mapped.settings.included_coffee);
      setBeverageType(mapped.settings.beverage.type);
      setBeveragePrice(mapped.settings.beverage.price_per_person == null ? "" : String(mapped.settings.beverage.price_per_person));
      setBeverageHasSupplement(mapped.settings.beverage.has_supplement);
      setBeverageSupplementPrice(mapped.settings.beverage.supplement_price == null ? "" : String(mapped.settings.beverage.supplement_price));
      setMinPartySize(String(mapped.settings.min_party_size));
      setMainLimit(mapped.settings.main_dishes_limit);
      setMainLimitNum(String(mapped.settings.main_dishes_limit_number));
      setComments(mapped.settings.comments.length ? mapped.settings.comments : [""]);
      setImportantInfo(mapped.settings.important_info.length ? mapped.settings.important_info : [""]);
      const mappedBasicsPayload = buildBasicsPayload({
        title: mapped.title, price: mapped.price || "0", active: mapped.active, menuType: mapped.menuType,
        subtitles: mapped.subtitles.length ? mapped.subtitles : [""], showDishImages: mapped.showDishImages, showSectionTabs: mapped.showSectionTabs,
        showMenuPreviewImage: mapped.showMenuPreviewImage,
        includedCoffee: mapped.settings.included_coffee,
        beverageType: mapped.settings.beverage.type,
        beveragePrice: mapped.settings.beverage.price_per_person == null ? "" : String(mapped.settings.beverage.price_per_person),
        beverageHasSupplement: mapped.settings.beverage.has_supplement,
        beverageSupplementPrice: mapped.settings.beverage.supplement_price == null ? "" : String(mapped.settings.beverage.supplement_price),
        comments: mapped.settings.comments.length ? mapped.settings.comments : [""],
        importantInfo: mapped.settings.important_info.length ? mapped.settings.important_info : [""],
        minPartySize: String(mapped.settings.min_party_size),
        mainLimit: mapped.settings.main_dishes_limit,
        mainLimitNum: String(mapped.settings.main_dishes_limit_number),
      });
      lastSavedBasicsRef.current = JSON.stringify(mappedBasicsPayload);
      inFlightBasicsRef.current = null;
      lastSavedSectionsRef.current = getSectionsFingerprint(mapped.sections);
      lastSavedSectionsStructureRef.current = getSectionsStructureFingerprint(mapped.sections);
      lastSavedSectionDishesRef.current = getSectionsDishFingerprintMap(mapped.sections);
      lastSavedSectionAnnotationsRef.current = getSectionsAnnotationsFingerprintMap(mapped.sections);
      lastSavedSectionDishSyncRef.current = getSectionsDishSyncStateMap(mapped.sections, mappedIsALaCarte);
      inFlightSectionsRef.current = null;
      inFlightSectionAnnotationsRef.current = {};
      syncRequestSeqRef.current = 0;
      setSaveState("idle");
      // Coordination id: menu_add_modal_cancel_v1 - the add-menu modal never
      // hijacks the page URL; only the standalone wizard page does.
      if (!embedded) {
        window.history.replaceState({}, "", `/app/comida/menus/crear?menuId=${created.menu_id}`);
      }
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear borrador");
    } finally {
      setBusy(false);
    }
  }, [api, embedded, menuType]);

  // Coordination id: menu_add_modal_cancel_v1 - closing the wizard before the
  // editor discards the draft it created, so a cancelled creation never leaves
  // a menu behind and the operator stays where they were.
  useEffect(() => () => {
    const draftId = createdDraftRef.current;
    if (!draftId || wizardFinishedRef.current) return;
    void api.menus.gruposV2.delete(draftId).catch(() => undefined);
  }, [api]);

  // --- addSection ---
  // Coordination id: menu_section_kind_presets_v1 - the "Añadir seccion" modal
  // passes the chosen preset, so Entrantes/Principal/Arroz/Postres land with
  // their title already filled and "Personalizada" lands blank.
  const addSection = useCallback((selection?: AddSectionSelection) => {
    const kind = selection?.kind || "custom";
    const seededTitle = (selection?.title ?? "").trim();
    // New sections start with display_title seeded from the backoffice title so
    // the public heading is never blank. subtitle and tab_label stay empty
    // until the operator fills them in the settings tab.
    const title = seededTitle || "Nueva sección";
    const dessertSource = normalizeDessertSource(kind, selection?.dessertSource);
    const clientId = uid("section");
    console.log("[checkpoint] menu_section_added", `kind=${kind}`, `dessert_source=${dessertSource}`);
    setSections((prev) => [
      ...prev,
      {
        clientId,
        title,
        displayTitle: title,
        subtitle: "",
        tabLabel: "",
        kind,
        dessertSource,
        position: prev.length,
        annotations: [""],
        dishes: [],
        expanded: true,
      } as EditorSection,
    ]);
    // A custom postres section is seeded once from the general carta, then stays
    // independent: no confirmation, no shared rows. A general mirror instead waits
    // for the server dish list, handled by syncSectionsAndDishes.
    if (kind === "postres" && dessertSource === DESSERT_SOURCE_CUSTOM) {
      void seedCustomDessertSection(clientId);
    }
  }, [seedCustomDessertSection]);

  // --- setSectionDessertSource ---
  // Coordination id: dessert_section_source_v1 - flips a saved dessert section
  // between the general carta mirror (read only) and its own editable list.
  // Unsaved sections only need the local flag; the next save persists it.
  const setSectionDessertSource = useCallback(async (sectionClientId: string, source: DessertSource) => {
    const target = sectionsRef.current.find((sec) => sec.clientId === sectionClientId);
    if (!target) return;
    const next = normalizeDessertSource(target.kind, source);
    if (next === target.dessertSource) return;

    if (!menuId || !target.id) {
      setSections((prev) => prev.map((sec) => (sec.clientId === sectionClientId ? { ...sec, dessertSource: next } : sec)));
      return;
    }

    console.log("[checkpoint] dessert_section_source_request_sent", `section=${target.id}`, `to=${next}`);
    try {
      const res = await api.menus.gruposV2.patchSectionDessertSource(menuId, target.id, next);
      if (!res.success) {
        pushToast({ kind: "error", title: "Error", message: res.message || "No se pudo cambiar la carta de postres" });
        return;
      }
      const returned = (res as { sections?: GroupMenuV2Section[] }).sections;
      if (returned && returned.length > 0) {
        // The endpoint returns the reloaded sections, so the read-only mirror (or
        // the freshly seeded custom copy) shows up without a second round trip.
        setSections((prev) => {
          const prevByID = new Map(prev.filter((sec) => sec.id).map((sec) => [sec.id as number, sec]));
          return returned.map((sec) => {
            const mapped = mapApiSection(sec, sec.id ? prevByID.get(sec.id) : undefined);
            return { ...mapped, dishesLoaded: true, expanded: mapped.clientId === sectionClientId ? true : mapped.expanded };
          });
        });
      } else {
        setSections((prev) => prev.map((sec) => (sec.clientId === sectionClientId ? { ...sec, dessertSource: next } : sec)));
      }
      console.log("[checkpoint] dessert_section_source_applied", `section=${target.id}`, `to=${next}`);
      pushToast({
        kind: "success",
        title: "Carta de postres actualizada",
        message: next === "general" ? "Sincronizada con la carta general de postres" : "Ahora es personalizable",
      });
    } catch (err) {
      pushToast({ kind: "error", title: "Error", message: err instanceof Error ? err.message : "No se pudo cambiar la carta de postres" });
    }
  }, [api, menuId, pushToast]);

  // --- removeSection ---
  const removeSection = useCallback((clientId: string) => {
    setSections((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((s) => s.clientId !== clientId).map((s, i) => ({ ...s, position: i }));
    });
  }, []);

  // --- updateSection ---
  const updateSection = useCallback((clientId: string, patch: Partial<EditorSection>) => {
    setSections((prev) => {
      let changed = false;
      const next = prev.map((sec) => {
        if (sec.clientId !== clientId) return sec;
        for (const [k, v] of Object.entries(patch) as Array<[keyof EditorSection, EditorSection[keyof EditorSection]]>) {
          if (!Object.is(sec[k], v)) { changed = true; return { ...sec, ...patch }; }
        }
        return sec;
      });
      return changed ? next : prev;
    });
  }, []);

  // --- fetchSectionDishes ---
  const fetchSectionDishes = useCallback(
    async (clientId: string) => {
      const section = sections.find((s) => s.clientId === clientId);
      if (!section || !section.id || !menuId) return;
      const cacheKey = String(section.id);
      if (sectionLoadedDishes.has(cacheKey)) return;
      if (sectionLoadingState[clientId] === "loading") return;
      setSectionLoadingState((prev) => ({ ...prev, [clientId]: "loading" }));
      try {
        // Coordination id: menu-section-dishes-fetch-v1. A structure autosave can
        // replace the persisted section rows while this request is in flight, which
        // leaves the captured id pointing at a row the backend has already removed.
        // Read the id back from the live ref at call time and retry once against the
        // refreshed id, so a stale capture is corrected instead of surfaced.
        const liveSection = sectionsRef.current.find((s) => s.clientId === clientId);
        const requestedSectionId = liveSection?.id || section.id;
        let res = await api.menus.gruposV2.getSectionDishes(menuId, requestedSectionId);
        if (!res.success) {
          const retrySection = sectionsRef.current.find((s) => s.clientId === clientId);
          const retrySectionId = retrySection?.id;
          if (retrySectionId && retrySectionId !== requestedSectionId) {
            res = await api.menus.gruposV2.getSectionDishes(menuId, retrySectionId);
          }
        }
        if (res.success && res.dishes) {
          // Coordination id: comida_autosave_blank_v1 - a refetch may only hydrate
          // rows the editor is not writing: while this section still holds text the
          // operator typed or cleared since the last save, adopting the server rows
          // would roll that text back to the previous value. The debounced autosave
          // owns those rows and reconciles them once it lands.
          const liveSection = sectionsRef.current.find((row) => row.clientId === clientId);
          const savedDishesFingerprint = lastSavedSectionDishesRef.current[clientId];
          const sectionDishesUnsaved = !!liveSection
            && savedDishesFingerprint !== undefined
            && getSectionDishesFingerprint(liveSection) !== savedDishesFingerprint;
          if (sectionDishesUnsaved) {
            setSectionLoadedDishes((prev) => {
              const next = new Set(prev).add(cacheKey);
              const settledSection = sectionsRef.current.find((row) => row.clientId === clientId);
              if (settledSection?.id) next.add(String(settledSection.id));
              return next;
            });
            setSectionLoadingState((prev) => ({ ...prev, [clientId]: null }));
            return;
          }
          setSections((prev) => prev.map((sec) => {
            if (sec.clientId !== clientId) return sec;
            return {
              ...sec,
              dishes: sec.dishes.map((existingDish) => {
                const updated = res.dishes.find((d: GroupMenuV2Section["dishes"][number]) => d.id === existingDish.id);
                return updated ? mapApiDish(updated, existingDish) : existingDish;
              }),
            };
          }));
          setSectionLoadedDishes((prev) => {
            const next = new Set(prev).add(cacheKey);
            const settledSection = sectionsRef.current.find((s) => s.clientId === clientId);
            if (settledSection?.id) next.add(String(settledSection.id));
            return next;
          });
          setSectionLoadingState((prev) => ({ ...prev, [clientId]: null }));
        } else {
          setSectionLoadingState((prev) => ({ ...prev, [clientId]: "error" }));
          pushToast({ kind: "error", title: "Error", message: res.success ? "No se pudieron cargar los platos" : (res.message || "No se pudieron cargar los platos") });
        }
      } catch (err) {
        setSectionLoadingState((prev) => ({ ...prev, [clientId]: "error" }));
        pushToast({ kind: "error", title: "Error", message: err instanceof Error ? err.message : "Error al cargar platos" });
      }
    },
    [api, menuId, pushToast, sections, sectionLoadedDishes, sectionLoadingState],
  );

  // --- handleSectionToggle ---
  const handleSectionToggle = useCallback(
    (clientId: string, willExpand: boolean) => {
      if (willExpand) {
        const section = sections.find((s) => s.clientId === clientId);
        if (section?.id && menuId) {
          const cacheKey = String(section.id);
          if (!sectionLoadedDishes.has(cacheKey)) fetchSectionDishes(clientId);
        }
      }
      updateSection(clientId, { expanded: willExpand });
    },
    [sections, menuId, sectionLoadedDishes, fetchSectionDishes, updateSection],
  );

  // --- updateSectionAnnotation ---
  const updateSectionAnnotation = useCallback((sectionClientId: string, annotationIdx: number, value: string) => {
    setSections((prev) => {
      let changed = false;
      const next = prev.map((sec) => {
        if (sec.clientId !== sectionClientId) return sec;
        if (annotationIdx < 0 || annotationIdx >= sec.annotations.length) return sec;
        if (sec.annotations[annotationIdx] === value) return sec;
        const annotations = [...sec.annotations];
        annotations[annotationIdx] = value;
        changed = true;
        return { ...sec, annotations };
      });
      return changed ? next : prev;
    });
  }, []);

  // --- addSectionAnnotation ---
  const addSectionAnnotation = useCallback((sectionClientId: string) => {
    setSections((prev) => prev.map((sec) => {
      if (sec.clientId !== sectionClientId) return sec;
      return { ...sec, annotations: [...sec.annotations, ""] };
    }));
  }, []);

  // --- removeSectionAnnotation ---
  const removeSectionAnnotation = useCallback((sectionClientId: string, annotationIdx: number) => {
    setSections((prev) => prev.map((sec) => {
      if (sec.clientId !== sectionClientId) return sec;
      if (sec.annotations.length <= 1) return sec;
      if (annotationIdx < 0 || annotationIdx >= sec.annotations.length) return sec;
      const annotations = sec.annotations.filter((_, idx) => idx !== annotationIdx);
      return { ...sec, annotations: annotations.length > 0 ? annotations : [""] };
    }));
  }, []);

  // Coordination id: menu-section-description-enabled-v1. The section switch is
  // asymmetric on purpose. Switching it OFF cascades to every dish and clears the
  // description text, exactly as the per-dish switch does. Switching it ON only
  // enables the capability: it never turns dish descriptions on, so a dish that was
  // left off stays off and the operator opts each dish in from the per-dish switch.
  // Because the switch reads as on whenever a single dish description is on, enabling
  // one dish flips it back with no extra state to keep in sync.
  const setSectionDescriptionsEnabled = useCallback((sectionClientId: string, enabled: boolean) => {
    if (enabled) return;
    noteDessertChange(sectionClientId);
    setSections((prev) => {
      let changed = false;
      const next = prev.map((sec) => {
        if (sec.clientId !== sectionClientId) return sec;
        let sectionChanged = false;
        const dishes = sec.dishes.map((dish) => {
          if (!dish.description_enabled) return dish;
          sectionChanged = true;
          return { ...dish, description_enabled: false, description: "" };
        });
        if (!sectionChanged) return sec;
        changed = true;
        return { ...sec, dishes };
      });
      return changed ? next : prev;
    });
  }, [noteDessertChange]);

  // --- moveSection ---
  const moveSection = useCallback((from: number, to: number) => {
    if (from === to) return;
    setSections((prev) => {
      if (from < 0 || from >= prev.length || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return withSectionPositions(next);
    });
  }, []);

  // --- reorderSections ---
  const reorderSections = useCallback((orderedClientIds: string[]) => {
    setSections((prev) => {
      if (orderedClientIds.length === prev.length && prev.every((section, idx) => section.clientId === orderedClientIds[idx])) return prev;
      return withSectionPositions(orderByClientId(prev, orderedClientIds));
    });
  }, []);

  // --- addDish ---
  const addDish = useCallback((sectionClientId: string, fromCatalog?: DishCatalogItem) => {
    noteDessertChange(sectionClientId);
    setSections((prev) => prev.map((sec) => {
      if (sec.clientId !== sectionClientId) return sec;
      const dish: EditorDish = {
        clientId: uid("dish"),
        id: undefined,
        // comida_items IDs are not menu_dishes_catalog IDs; persist a snapshot instead.
        catalog_dish_id: undefined,
        title: fromCatalog?.title || "Nuevo plato",
        description: fromCatalog?.description || "",
        description_enabled: (fromCatalog?.description || "").trim().length > 0,
        allergens: fromCatalog?.allergens || [],
        supplement_enabled: fromCatalog?.default_supplement_enabled || false,
        supplement_price: fromCatalog?.default_supplement_price ?? null,
        price: isALaCarte ? 0 : null,
        active: true,
        position: sec.dishes.length,
        foto_url: fromCatalog?.foto_url || fromCatalog?.image_url,
        ai_requested: false,
        ai_generating: false,
        ai_generated_img: null,
      };
      return { ...sec, dishes: [...sec.dishes, dish] };
    }));
  }, [isALaCarte, noteDessertChange]);

  // --- updateDish ---
  const updateDish = useCallback((sectionClientId: string, dishClientId: string, patch: Partial<EditorDish>) => {
    // Image/ai-only patches already reached the owning section; they must not open
    // the general-carta confirmation.
    const patchKeys = Object.keys(patch);
    const imageOnly = patchKeys.length > 0 && patchKeys.every((key) => IMAGE_ONLY_DISH_PATCH_KEYS.has(key));
    if (!imageOnly) noteDessertChange(sectionClientId);
    setSections((prev) => {
      let changed = false;
      const next = prev.map((sec) => {
        if (sec.clientId !== sectionClientId) return sec;
        let dishChanged = false;
        const dishes = sec.dishes.map((dish) => {
          if (dish.clientId !== dishClientId) return dish;
          for (const [k, v] of Object.entries(patch) as Array<[keyof EditorDish, EditorDish[keyof EditorDish]]>) {
            if (!Object.is(dish[k], v)) { dishChanged = true; return { ...dish, ...patch }; }
          }
          return dish;
        });
        if (!dishChanged) return sec;
        changed = true;
        return { ...sec, dishes };
      });
      return changed ? next : prev;
    });
  }, [noteDessertChange]);

  // --- removeDish ---
  const removeDish = useCallback((sectionClientId: string, dishClientId: string) => {
    noteDessertChange(sectionClientId);
    setSections((prev) => prev.map((sec) => {
      if (sec.clientId !== sectionClientId) return sec;
      return { ...sec, dishes: sec.dishes.filter((dish) => dish.clientId !== dishClientId).map((dish, idx) => ({ ...dish, position: idx })) };
    }));
  }, [noteDessertChange]);

  // --- reorderDishes ---
  const reorderDishes = useCallback((sectionClientId: string, orderedClientIds: string[]) => {
    noteDessertChange(sectionClientId);
    setSections((prev) => prev.map((sec) => {
      if (sec.clientId !== sectionClientId) return sec;
      if (orderedClientIds.length === sec.dishes.length && sec.dishes.every((dish, idx) => dish.clientId === orderedClientIds[idx])) return sec;
      return { ...sec, dishes: withDishPositions(orderByClientId(sec.dishes, orderedClientIds)) };
    }));
  }, [noteDessertChange]);

  // --- handleSearch ---
  const handleSearch = useCallback(
    (sectionClientId: string, term: string) => {
      setSearchTerms((prev) => ({ ...prev, [sectionClientId]: term }));
      const existing = searchTimerRef.current[sectionClientId];
      if (existing) window.clearTimeout(existing);
      if (term.trim().length < 2) { setSearchResults((prev) => ({ ...prev, [sectionClientId]: [] })); return; }
      searchTimerRef.current[sectionClientId] = window.setTimeout(() => {
        void (async () => {
          const res = await api.menus.dishesCatalog.search(term.trim(), 8);
          if (!res.success) return;
          setSearchResults((prev) => ({ ...prev, [sectionClientId]: res.items }));
        })();
      }, 240);
    },
    [api],
  );

  // --- pickDishImage ---
  const pickDishImage = useCallback((sectionClientId: string, dishClientId: string) => {
    setDishImageTarget({ sectionClientId, dishClientId });
    const input = dishImageInputRef.current;
    if (!input) return;
    input.value = "";
    input.click();
  }, []);

  // --- onDishImageFileSelected ---
  const onDishImageFileSelected = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.currentTarget.value = "";
      if (!file || !dishImageTarget) return;
      if (!isSupportedDishImageFile(file)) { pushToast({ kind: "error", title: "Error", message: "Formato no soportado. Usa JPG, PNG, WEBP o GIF." }); return; }
      if (file.size > MAX_DISH_IMAGE_INPUT_BYTES) { pushToast({ kind: "error", title: "Error", message: "La imagen excede 15MB." }); return; }
      const nextTarget = { ...dishImageTarget };
      setDishImageAdvisorBusy(true);
      closeDishImageCropper({ keepTarget: true });
      closeDishImageAdvisor({ keepTarget: true });
      void (async () => {
        try {
          const preprocessed = await preprocessDishImageToWebp(file, DISH_IMAGE_AI_MAX_KB);
          const objectUrl = URL.createObjectURL(preprocessed);
          setDishImageAdvisorDraft((prev) => {
            if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
            return { sectionClientId: nextTarget.sectionClientId, dishClientId: nextTarget.dishClientId, file: preprocessed, objectUrl };
          });
        } catch (error) {
          pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo procesar la imagen" });
          setDishImageTarget(null);
        } finally {
          setDishImageAdvisorBusy(false);
        }
      })();
    },
    [dishImageTarget, pushToast],
  );

  // --- resolvePersistedDishTarget ---
  const resolvePersistedDishTarget = useCallback(
    async (target: { sectionClientId: string; dishClientId: string }): Promise<{ section: PersistedEditorSection; dish: PersistedEditorDish }> => {
      let latestSections = sectionsRef.current;
      let section = latestSections.find((row) => row.clientId === target.sectionClientId);
      let dish = section?.dishes.find((row) => row.clientId === target.dishClientId);
      if (!section || !dish) throw new Error("No se encontro el plato seleccionado");
      if (!section.id || !dish.id) {
        const synced = await syncSectionsAndDishes({ sectionsSnapshot: latestSections, fingerprint: getSectionsFingerprint(latestSections), force: true });
        if (Array.isArray(synced)) latestSections = synced;
        section = latestSections.find((row) => row.clientId === target.sectionClientId);
        dish = section?.dishes.find((row) => row.clientId === target.dishClientId);
      }
      if (!section?.id || !dish?.id) throw new Error("Guarda el plato antes de subir la imagen");
      return { section: section as PersistedEditorSection, dish: dish as PersistedEditorDish };
    },
    [syncSectionsAndDishes],
  );

  // --- onDishImageAdvisorImprove ---
  const onDishImageAdvisorImprove = useCallback(async () => {
    if (!dishImageAdvisorDraft || !menuId) return;
    const draft = dishImageAdvisorDraft;
    setDishImageAdvisorBusy(true);
    let targetDishId: number | null = null;
    try {
      const { section, dish } = await resolvePersistedDishTarget({ sectionClientId: draft.sectionClientId, dishClientId: draft.dishClientId });
      targetDishId = dish.id;
      applyDishAIState(dish.id, { ai_requested: true, ai_generating: true });
      const writeTarget = await resolveDishWriteTarget(section);
      const res = await api.menus.gruposV2.uploadSectionDishImageAI(writeTarget.menuId, writeTarget.sectionId, dish.id, draft.file);
      if (!res.success) throw new Error(res.message || "No se pudo iniciar la mejora con IA");
      closeDishImageAdvisor();
      requestMenuAITrackerSync();
      pushToast({ kind: "success", title: "Mejora iniciada", message: "La imagen se esta procesando con IA en segundo plano." });
    } catch (error) {
      if (targetDishId) applyDishAIState(targetDishId, { ai_generating: false });
      pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo iniciar la mejora con IA" });
    } finally {
      setDishImageAdvisorBusy(false);
    }
  }, [api, applyDishAIState, dishImageAdvisorDraft, menuId, pushToast, resolveDishWriteTarget, resolvePersistedDishTarget]);

  // --- onDishImageCropConfirm ---
  const onDishImageCropConfirm = useCallback(
    async (crop: DishImageCropConfirm) => {
      if (!dishImageCropDraft || !menuId) return;
      setDishImageBusy(true);
      try {
        const webpFile = await cropSquareImageToWebp(dishImageCropDraft.file, { ...crop, outputSizePx: 1024, maxSizeKB: 150 });
        const { section, dish } = await resolvePersistedDishTarget({ sectionClientId: dishImageCropDraft.sectionClientId, dishClientId: dishImageCropDraft.dishClientId });
        const writeTarget = await resolveDishWriteTarget(section);
        const res = await api.menus.gruposV2.uploadSectionDishImage(writeTarget.menuId, writeTarget.sectionId, dish.id, webpFile);
        if (!res.success) throw new Error(res.message || "No se pudo subir la imagen");
        updateDish(dishImageCropDraft.sectionClientId, dishImageCropDraft.dishClientId, { foto_url: res.dish?.foto_url || res.dish?.image_url || undefined });
        closeDishImageCropper();
        pushToast({ kind: "success", title: "Imagen actualizada", message: `Imagen optimizada (${Math.max(1, Math.round(webpFile.size / 1024))}KB)` });
      } catch (error) {
        pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo actualizar la imagen" });
      } finally {
        setDishImageBusy(false);
      }
    },
    [api, dishImageCropDraft, menuId, pushToast, resolveDishWriteTarget, resolvePersistedDishTarget, updateDish],
  );

  // --- onPublish ---
  const onPublish = useCallback(async () => {
    if (!menuId) return;
    setBusy(true);
    try {
      await patchBasics({ payload: basicsPayload, fingerprint: basicsFingerprint, force: true });
      await syncSectionsAndDishes({ sectionsSnapshot: sections, fingerprint: sectionsFingerprint, force: true });
      const res = await api.menus.gruposV2.publish(menuId);
      if (!res.success) throw new Error(res.message || "No se pudo publicar");
      setIsDraft(false);
      pushToast({ kind: "success", title: "Menu publicado", message: "El menu se ha publicado correctamente" });
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo publicar" });
    } finally {
      setBusy(false);
    }
  }, [api, basicsFingerprint, basicsPayload, menuId, patchBasics, pushToast, sections, sectionsFingerprint, syncSectionsAndDishes]);

  // --- special menu sections (CRUD + reorder + image upload) ---
  // Coordination id: special_menu_sections_v1
  const setSectionBusy = useCallback((sectionId: number, busy: boolean) => {
    setSpecialMenuSectionBusy((prev) => {
      const next = { ...prev };
      if (busy) next[sectionId] = true;
      else delete next[sectionId];
      return next;
    });
  }, []);

  const addSpecialMenuSection = useCallback(async () => {
    if (!menuId) {
      pushToast({ kind: "error", title: "Error", message: "Guarda primero el menú para añadir secciones." });
      return;
    }
    setSaveState("saving");
    try {
      const res = await api.menus.gruposV2.createSpecialSection(menuId, { title: "" });
      if (!res.success) throw new Error(res.message || "No se pudo crear la sección");
      const created = res.section;
      setSpecialMenuSections((prev) => [...prev, created].sort((a, b) => a.position - b.position));
      setSaveState("saved");
      console.log("[checkpoint] special_menu_section_added", `section=${created.id}`);
    } catch (e) {
      setSaveState("error");
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo crear la sección" });
    }
  }, [api, menuId, pushToast]);

  const updateSpecialMenuSectionTitle = useCallback(async (sectionId: number, title: string) => {
    setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, title } : sec)));
    if (!menuId) return;
    setSectionBusy(sectionId, true);
    try {
      const res = await api.menus.gruposV2.patchSpecialSection(menuId, sectionId, { title });
      if (!res.success) throw new Error(res.message || "No se pudo actualizar el titulo");
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo actualizar el titulo" });
    } finally {
      setSectionBusy(sectionId, false);
    }
  }, [api, menuId, pushToast, setSectionBusy]);

  const deleteSpecialMenuSection = useCallback(async (sectionId: number) => {
    if (!menuId) return;
    setSectionBusy(sectionId, true);
    try {
      const res = await api.menus.gruposV2.deleteSpecialSection(menuId, sectionId);
      if (!res.success) throw new Error(res.message || "No se pudo eliminar la sección");
      setSpecialMenuSections((prev) => prev.filter((sec) => sec.id !== sectionId));
      console.log("[checkpoint] special_menu_section_removed", `section=${sectionId}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo eliminar la sección" });
    } finally {
      setSectionBusy(sectionId, false);
    }
  }, [api, menuId, pushToast, setSectionBusy]);

  const reorderSpecialMenuSections = useCallback(async (ids: number[]) => {
    setSpecialMenuSections((prev) => {
      const byId = new Map(prev.map((sec) => [sec.id, sec]));
      return ids.map((id, idx) => {
        const existing = byId.get(id);
        if (!existing) return null;
        return { ...existing, position: idx };
      }).filter((sec): sec is SpecialMenuSection => sec != null);
    });
    if (!menuId) return;
    try {
      const res = await api.menus.gruposV2.reorderSpecialSections(menuId, ids);
      if (!res.success) throw new Error(res.message || "No se pudo reordenar");
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo reordenar" });
    }
  }, [api, menuId, pushToast]);

  // Coordination id: special_menu_sections_image_state_v1 - uploads travel the
  // group-menus-v2 socket ("socket method") and the server processes them in a
  // background task, so closing the page never loses an upload. The row state
  // (empty/uploading/ready) lives in the DB and drives skeleton / image / default.
  const uploadSpecialMenuSectionImage = useCallback(async (sectionId: number, file: File) => {
    if (!menuId) return;
    if (!isSupportedDishImageFile(file)) {
      pushToast({ kind: "error", title: "Error", message: "Formato no soportado. Usa JPG, PNG, WEBP o GIF." });
      return;
    }
    if (file.size > MAX_DISH_IMAGE_INPUT_BYTES) {
      pushToast({ kind: "error", title: "Error", message: "La imagen excede 15MB." });
      return;
    }
    const ws = menuAIWSSocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      pushToast({ kind: "error", title: "Error", message: "Conexion no disponible. Intentalo de nuevo." });
      return;
    }
    try {
      // Coordination id: special_menu_sections_image_state_v1 - images under
      // 5MB are uploaded untouched; only bigger ones get re-encoded down to 5MB.
      const prepared = await imageUnderBytes(file, 5 * 1024 * 1024);
      const data = arrayBufferToBase64(await prepared.arrayBuffer());
      let correlationId = "";
      try { correlationId = window.sessionStorage.getItem("vcCorrelationId") || ""; } catch { correlationId = ""; }
      setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, image_state: "uploading" } : sec)));
      ws.send(JSON.stringify({
        type: "special_section_image_upload",
        menu_id: menuId,
        section_id: sectionId,
        filename: prepared.name,
        content_type: prepared.type,
        data,
        correlation_id: correlationId,
      }));
      // Named observation point: upload handed to the server-side background task.
      console.log(`[checkpoint] special_section_image_ws_sent menu_id=${menuId} section_id=${sectionId}`);
    } catch (e) {
      setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, image_state: "empty" } : sec)));
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo subir la imagen" });
    }
  }, [menuId, pushToast]);

  const clearSpecialMenuSectionImage = useCallback(async (sectionId: number) => {
    if (!menuId) return;
    setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, image_url: "", image_state: "empty" } : sec)));
    setSectionBusy(sectionId, true);
    try {
      const res = await api.menus.gruposV2.deleteSpecialSectionImage(menuId, sectionId);
      if (!res.success) throw new Error(res.message || "No se pudo quitar la imagen");
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo quitar la imagen" });
    } finally {
      setSectionBusy(sectionId, false);
    }
  }, [api, menuId, pushToast, setSectionBusy]);

  // --- special menu visibility (placement + active) ---
  // Coordination id: special_menu_visibility_v1
  const setMenuWebPlacement = useCallback(async (value: string) => {
    const next = normalizeWebPlacement(value);
    setMenuWebPlacementState(next);
    if (!menuId) return;
    setMenuVisibilityBusy(true);
    try {
      const res = await api.menus.gruposV2.setSpecialMenuVisibility(menuId, { web_placement: next });
      if (!res.success) throw new Error(res.message || "No se pudo guardar el posicionamiento");
      console.log("[checkpoint] special_menu_placement_persisted", `placement=${next}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar el posicionamiento" });
    } finally {
      setMenuVisibilityBusy(false);
    }
  }, [api, menuId, pushToast]);

  const setMenuPublicActive = useCallback(async (value: boolean) => {
    setMenuPublicActiveState(value);
    if (!menuId) return;
    setMenuVisibilityBusy(true);
    try {
      const res = await api.menus.gruposV2.setSpecialMenuVisibility(menuId, { menu_public_active: value });
      if (!res.success) throw new Error(res.message || "No se pudo guardar la visibilidad");
      console.log("[checkpoint] special_menu_active_persisted", `active=${value}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar la visibilidad" });
    } finally {
      setMenuVisibilityBusy(false);
    }
  }, [api, menuId, pushToast]);

  // Coordination id: special_menu_price_date_v1 - special days the menu can
  // be linked to; loaded once for special menus only.
  useEffect(() => {
    if (!isSpecial) return;
    let cancelled = false;
    void api.config.listSpecialDates().then((res) => {
      if (!cancelled && res.success) setSpecialDateOptions(res.special_dates);
    }).catch(() => console.warn("[special_menu_price_date_v1] special dates unavailable"));
    return () => { cancelled = true; };
  }, [api, isSpecial]);

  const setMenuSpecialDate = useCallback(async (specialDateId: number) => {
    const option = specialDateOptions.find((entry) => entry.id === specialDateId) ?? null;
    setMenuSpecialDateState(option ? { id: option.id, date: option.date, title: option.title, is_active: option.is_active, prereserva_enabled: option.prereserva_enabled } : null);
    if (!menuId) return;
    setMenuVisibilityBusy(true);
    setSaveState("saving");
    try {
      const res = await api.menus.gruposV2.setSpecialMenuVisibility(menuId, { special_date_id: option ? option.id : 0 });
      if (!res.success) throw new Error(res.message || "No se pudo guardar la fecha especial");
      setSaveState("saved");
      console.log("[checkpoint] special_menu_date_persisted", `special_date_id=${option?.id ?? 0}`);
    } catch (e) {
      setSaveState("error");
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar la fecha especial" });
    } finally {
      setMenuVisibilityBusy(false);
    }
  }, [api, menuId, pushToast, specialDateOptions]);

  // Coordination id: special_menu_principales_v1 - toggle + per-section
  // dishes. The section list is the single source of truth: add/remove
  // replace that section's principales with the server's answer.
  const setSpecialPrincipalesEnabled = useCallback(async (enabled: boolean) => {
    setSpecialPrincipalesEnabledState(enabled);
    // Coordination id: special_menu_group_booking_v1 - being a group menu
    // does not need principals, so the group-menu toggle stays as it is.
    // Only the mandatory main course cannot survive without them: guests
    // would be forced to pick from an empty list.
    if (!enabled) {
      setSpecialPrincipalesRequiredState(false);
    }
    if (!menuId) return;
    setSpecialPrincipalesBusy(true);
    setSaveState("saving");
    try {
      const res = await api.menus.gruposV2.setSpecialPrincipalesEnabled(menuId, enabled);
      if (!res.success) throw new Error(res.message || "No se pudo guardar");
      setSaveState("saved");
      console.log("[checkpoint] special_menu_principales_toggled", `enabled=${enabled}`);
    } catch (e) {
      setSaveState("error");
      setSpecialPrincipalesEnabledState(!enabled);
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar" });
    } finally {
      setSpecialPrincipalesBusy(false);
    }
  }, [api, menuId, pushToast]);

  const searchSpecialPrincipal = useCallback((sectionId: number, term: string) => {
    setSpecialPrincipalesSearchTerms((prev) => ({ ...prev, [sectionId]: term }));
    const existing = specialPrincipalesTimerRef.current[sectionId];
    if (existing) window.clearTimeout(existing);
    if (term.trim().length < 2) { setSpecialPrincipalesSearchResults((prev) => ({ ...prev, [sectionId]: [] })); return; }
    specialPrincipalesTimerRef.current[sectionId] = window.setTimeout(() => {
      void api.menus.dishesCatalog.search(term.trim(), 8).then((res) => {
        if (res.success) setSpecialPrincipalesSearchResults((prev) => ({ ...prev, [sectionId]: res.items }));
      });
    }, 240);
  }, [api]);

  const applySectionPrincipales = useCallback((sectionId: number, principales: SpecialMenuSection["principales"]) => {
    setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, principales } : sec)));
  }, []);

  const addSpecialPrincipal = useCallback(async (sectionId: number, dishId: number) => {
    if (!menuId) return;
    setSpecialPrincipalesBusy(true);
    try {
      const res = await api.menus.gruposV2.addSpecialSectionPrincipal(menuId, sectionId, dishId);
      if (!res.success) throw new Error(res.message || "No se pudo añadir el plato");
      applySectionPrincipales(sectionId, res.principales);
      setSpecialPrincipalesSearchTerms((prev) => ({ ...prev, [sectionId]: "" }));
      setSpecialPrincipalesSearchResults((prev) => ({ ...prev, [sectionId]: [] }));
      console.log("[checkpoint] special_section_principal_added", `section=${sectionId}`, `dish=${dishId}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo añadir el plato" });
    } finally {
      setSpecialPrincipalesBusy(false);
    }
  }, [api, applySectionPrincipales, menuId, pushToast]);

  const removeSpecialPrincipal = useCallback(async (sectionId: number, dishId: number) => {
    if (!menuId) return;
    setSpecialPrincipalesBusy(true);
    try {
      const res = await api.menus.gruposV2.removeSpecialSectionPrincipal(menuId, sectionId, dishId);
      if (!res.success) throw new Error(res.message || "No se pudo eliminar el plato");
      applySectionPrincipales(sectionId, res.principales);
      console.log("[checkpoint] special_section_principal_removed", `section=${sectionId}`, `dish=${dishId}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo eliminar el plato" });
    } finally {
      setSpecialPrincipalesBusy(false);
    }
  }, [api, applySectionPrincipales, menuId, pushToast]);

  // Coordination id: special_menu_group_booking_v1 - one request for both
  // toggles, optimistic like the rest: state first, revert + toast on failure.
  // The backend forces group_menu_enabled when principales are required, so we
  // mirror its answer instead of second-guessing it here.
  const setSpecialGroupBooking = useCallback(async (patch: { groupMenuEnabled: boolean; principalesRequired: boolean }) => {
    const previous = { groupMenuEnabled: specialGroupMenuEnabled, principalesRequired: specialPrincipalesRequired };
    const next = { ...previous, ...patch };
    setSpecialGroupMenuEnabledState(next.groupMenuEnabled);
    setSpecialPrincipalesRequiredState(next.principalesRequired);
    if (!menuId) return;
    setSpecialGroupBookingBusy(true);
    setSaveState("saving");
    try {
      const res = await api.menus.gruposV2.setSpecialGroupBooking(menuId, {
        group_menu_enabled: next.groupMenuEnabled,
        principales_required: next.principalesRequired,
      });
      if (!res.success) throw new Error(res.message || "No se pudo guardar");
      setSpecialGroupMenuEnabledState(res.group_menu_enabled);
      setSpecialPrincipalesRequiredState(res.principales_required);
      setSaveState("saved");
      console.log("[checkpoint] special_menu_group_booking_saved", `group_menu_enabled=${res.group_menu_enabled}`, `principales_required=${res.principales_required}`);
    } catch (e) {
      setSaveState("error");
      setSpecialGroupMenuEnabledState(previous.groupMenuEnabled);
      setSpecialPrincipalesRequiredState(previous.principalesRequired);
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar" });
    } finally {
      setSpecialGroupBookingBusy(false);
    }
  }, [api, menuId, pushToast, specialGroupMenuEnabled, specialPrincipalesRequired]);

  // Coordination id: special_menu_cta_v1 - active menus the button can open.
  useEffect(() => {
    if (!isSpecial) return;
    let cancelled = false;
    void api.menus.gruposV2.list(false).then((res) => {
      if (!cancelled && res.success) setCtaMenuOptions(res.menus.filter((m) => m.active && m.id !== menuId));
    }).catch(() => console.warn("[special_menu_cta_v1] menus unavailable"));
    return () => { cancelled = true; };
  }, [api, isSpecial, menuId]);

  // Optimistic local update (instant preview) + debounced PUT; the response
  // carries the backend-resolved href on the tenant website.
  const specialCtaSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const specialCtaRef = useRef(specialCta);
  specialCtaRef.current = specialCta;
  const updateSpecialCta = useCallback((patch: Partial<SpecialMenuCtaConfig>) => {
    const prev = specialCtaRef.current;
    const next = { ...prev, ...patch };
    if ((patch.enabled || patch.action === "whatsapp") && !prev.whatsapp_phone && prev.default_whatsapp_phone) next.whatsapp_phone = prev.default_whatsapp_phone;
    specialCtaRef.current = next;
    setSpecialCta(next);
    if (specialCtaSaveTimer.current) clearTimeout(specialCtaSaveTimer.current);
    if (!menuId) return;
    specialCtaSaveTimer.current = setTimeout(() => {
      setSpecialCtaBusy(true);
      setSaveState("saving");
      const { enabled, label, action, menu_id, whatsapp_phone, whatsapp_message, special_date_id } = next;
      void api.menus.gruposV2.putSpecialMenuCta(menuId, { enabled, label, action, menu_id, whatsapp_phone, whatsapp_message, special_date_id })
        .then((res) => {
          if (!res.success) throw new Error(res.message || "No se pudo guardar el botón reservar");
          const { href, opens_new_tab, website_base_url, target_date } = res.special_cta;
          setSpecialCta((cur) => ({ ...cur, href, opens_new_tab, website_base_url, target_date }));
          setSaveState("saved");
          console.log("[checkpoint] special_menu_cta_persisted", `action=${action}`, `enabled=${enabled}`);
        })
        .catch((e) => {
          setSaveState("error");
          pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar el boton reservar" });
        })
        .finally(() => setSpecialCtaBusy(false));
    }, 600);
  }, [api, menuId, pushToast]);

  const updateSpecialMenuSectionPrice = useCallback(async (sectionId: number, raw: string) => {
    const text = raw.trim().replace(",", ".");
    const price = text === "" ? null : Number(text);
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      pushToast({ kind: "error", title: "Precio", message: "Introduce un precio valido" });
      return;
    }
    setSpecialMenuSections((prev) => prev.map((sec) => (sec.id === sectionId ? { ...sec, price } : sec)));
    if (!menuId) return;
    setSectionBusy(sectionId, true);
    try {
      const res = await api.menus.gruposV2.patchSpecialSection(menuId, sectionId, { price });
      if (!res.success) throw new Error(res.message || "No se pudo guardar el precio");
      console.log("[checkpoint] special_section_price_persisted", `section=${sectionId}`);
    } catch (e) {
      pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo guardar el precio" });
    } finally {
      setSectionBusy(sectionId, false);
    }
  }, [api, menuId, pushToast, setSectionBusy]);

  // --- openMenuPreviewImagePicker ---
  const openMenuPreviewImagePicker = useCallback(() => {
    const input = menuPreviewImageInputRef.current;
    if (!input) return;
    input.value = "";
    input.click();
  }, []);

  // --- onMenuPreviewImageFileSelected ---
  const onMenuPreviewImageFileSelected = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.currentTarget.value = "";
      if (!file) return;
      if (!menuId) { pushToast({ kind: "error", title: "Error", message: "Guarda primero el menú para subir imagen." }); return; }
      if (!isSupportedDishImageFile(file)) { pushToast({ kind: "error", title: "Error", message: "Formato no soportado. Usa JPG, PNG, WEBP o GIF." }); return; }
      if (file.size > MAX_DISH_IMAGE_INPUT_BYTES) { pushToast({ kind: "error", title: "Error", message: "La imagen excede 15MB." }); return; }
      setShowMenuPreviewImage(true);
      setMenuPreviewImageBusy(true);
      closeMenuPreviewImageCropper();
      closeMenuPreviewImageAdvisor();
      setMenuPreviewImageAdvisorBusy(true);
      void (async () => {
        try {
          const preprocessed = await preprocessDishImageToWebp(file, DISH_IMAGE_AI_MAX_KB);
          const objectUrl = URL.createObjectURL(preprocessed);
          setMenuPreviewImageAdvisorDraft((prev) => {
            if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
            return { file: preprocessed, objectUrl };
          });
        } catch (error) {
          pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo procesar la imagen" });
        } finally {
          setMenuPreviewImageAdvisorBusy(false);
          setMenuPreviewImageBusy(false);
        }
      })();
    },
    [menuId, pushToast],
  );

  // --- onMenuPreviewImageAdvisorImprove ---
  const onMenuPreviewImageAdvisorImprove = useCallback(async () => {
    if (!menuPreviewImageAdvisorDraft || !menuId) return;
    setMenuPreviewImageAdvisorBusy(true);
    setMenuPreviewImageBusy(true);
    setSaveState("saving");
    applyMenuPreviewAIState({ show_menu_preview_image: true, ai_requested: true, ai_generating: true });
    try {
      const res = await api.menus.gruposV2.uploadMenuPreviewImageAI(menuId, menuPreviewImageAdvisorDraft.file);
      if (!res.success) throw new Error(res.message || "No se pudo iniciar la mejora con IA");
      closeMenuPreviewImageAdvisor();
      requestMenuAITrackerSync();
      setSaveState("saved");
      pushToast({ kind: "success", title: "Mejora iniciada", message: "La imagen preview se esta procesando con IA en segundo plano." });
    } catch (error) {
      applyMenuPreviewAIState({ ai_generating: false });
      setSaveState("error");
      pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo iniciar la mejora con IA" });
    } finally {
      setMenuPreviewImageAdvisorBusy(false);
      setMenuPreviewImageBusy(false);
    }
  }, [api, applyMenuPreviewAIState, menuId, menuPreviewImageAdvisorDraft, pushToast]);

  // --- onMenuPreviewImageCropConfirm ---
  const onMenuPreviewImageCropConfirm = useCallback(
    async (crop: DishImageCropConfirm) => {
      if (!menuPreviewImageCropDraft || !menuId) return;
      setMenuPreviewImageCropBusy(true);
      setMenuPreviewImageBusy(true);
      setSaveState("saving");
      try {
        const webpFile = await cropSquareImageToWebp(menuPreviewImageCropDraft.file, { ...crop, outputSizePx: 1024, maxSizeKB: 150 });
        const res = await api.menus.gruposV2.uploadMenuPreviewImage(menuId, webpFile);
        if (!res.success) throw new Error(res.message || "No se pudo subir la imagen");
        applyMenuPreviewAIState({ show_menu_preview_image: true, menu_preview_image_url: res.imageUrl || "", ai_requested: false, ai_generating: false, ai_generated_img: res.imageUrl || null });
        closeMenuPreviewImageCropper();
        setSaveState("saved");
        pushToast({ kind: "success", title: "Imagen actualizada", message: `Imagen optimizada (${Math.max(1, Math.round(webpFile.size / 1024))}KB)` });
      } catch (error) {
        setSaveState("error");
        pushToast({ kind: "error", title: "Error", message: error instanceof Error ? error.message : "No se pudo actualizar la imagen" });
      } finally {
        setMenuPreviewImageCropBusy(false);
        setMenuPreviewImageBusy(false);
      }
    },
    [api, applyMenuPreviewAIState, menuId, menuPreviewImageCropDraft, pushToast],
  );

  // --- moveDishImageAdvisorToCrop ---
  const moveDishImageAdvisorToCrop = useCallback(() => {
    setDishImageAdvisorDraft((advisorDraft) => {
      if (!advisorDraft) return null;
      setDishImageCropDraft((prevCrop) => {
        if (prevCrop?.objectUrl && prevCrop.objectUrl !== advisorDraft.objectUrl) URL.revokeObjectURL(prevCrop.objectUrl);
        return advisorDraft;
      });
      return null;
    });
    setDishImageAdvisorBusy(false);
  }, []);

  // --- moveMenuPreviewImageAdvisorToCrop ---
  const moveMenuPreviewImageAdvisorToCrop = useCallback(() => {
    setMenuPreviewImageAdvisorDraft((advisorDraft) => {
      if (!advisorDraft) return null;
      setMenuPreviewImageCropDraft((prevCrop) => {
        if (prevCrop?.objectUrl && prevCrop.objectUrl !== advisorDraft.objectUrl) URL.revokeObjectURL(prevCrop.objectUrl);
        return advisorDraft;
      });
      return null;
    });
    setMenuPreviewImageAdvisorBusy(false);
  }, []);

  // --- requestMenuAITrackerSync ---
  const requestMenuAITrackerSync = useCallback(() => {
    const ws = menuAIWSSocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !menuId) return;
    try { ws.send(JSON.stringify({ type: "sync", menuId })); } catch { /* ignore */ }
  }, [menuId]);

  // --- Beverage options: WS-only mutations (no REST) ---
  const sendBeverageMessage = useCallback((message: Record<string, unknown>) => {
    const ws = menuAIWSSocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !menuId) {
      pushToast({ kind: "error", title: "Error", message: "Conexion no disponible. Intentalo de nuevo." });
      return;
    }
    beverageWSMenuIdRef.current = menuId;
    let correlationId = "";
    try { correlationId = window.sessionStorage.getItem("vcCorrelationId") || ""; } catch { correlationId = ""; }
    try { ws.send(JSON.stringify({ ...message, menu_id: menuId, correlation_id: correlationId })); } catch { /* ignore */ }
    // Named observation point: frontend sent a websocket mutation.
    console.log(`[checkpoint] beverage_ws_sent type=${String(message.type ?? "")} menu_id=${menuId}`);
  }, [menuId, pushToast]);

  // --- Menu weekly availability: WS-only mutations (no REST) ---
  // Coordination id: menu_weekday_availability_v1 (grid tap -> weekday_set -> DB).
  const setMenuWeekday = useCallback((weekday: WeekdayKey | string, available: boolean) => {
    const key = String(weekday || "").trim().toLowerCase();
    if (!key) return;
    const ws = menuAIWSSocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !menuId) {
      pushToast({ kind: "error", title: "Error", message: "Conexion no disponible. Intentalo de nuevo." });
      return;
    }
    setMenuWeekdays((prev) => ({ ...prev, [key]: available }));
    setMenuWeekdayBusy(true);
    let correlationId = "";
    try { correlationId = window.sessionStorage.getItem("vcCorrelationId") || ""; } catch { correlationId = ""; }
    try {
      setSaveState("saving");
      ws.send(JSON.stringify({ type: "weekday_set", menu_id: menuId, weekday: key, available, correlation_id: correlationId }));
    } catch { /* ignore */ }
    // Named observation point: frontend sent a websocket mutation.
    console.log(`[checkpoint] weekday_ws_sent menu_id=${menuId} weekday=${key} available=${available}`);
    // Safety net: never leave the grid disabled if the ack frame is lost.
    window.setTimeout(() => setMenuWeekdayBusy(false), 3000);
  }, [menuId, pushToast]);

  // --- Editor/preview split: WS-only mutation (no REST) ---
  // Coordination id: menu_editor_preview_open_v1 (toggle -> editor_preview_set ->
  // user_preferences(user_id, restaurant_id) -> session REST on next load).
  const setDesktopPreviewOpen = (open: boolean) => {
    setDesktopPreviewOpenState(open);
    const ws = menuAIWSSocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      pushToast({ kind: "error", title: "Error", message: "Conexion no disponible. Intentalo de nuevo." });
      return;
    }
    let correlationId = "";
    try { correlationId = window.sessionStorage.getItem("vcCorrelationId") || ""; } catch { correlationId = ""; }
    try {
      ws.send(JSON.stringify({ type: "editor_preview_set", menu_id: menuId, open, correlation_id: correlationId }));
    } catch { /* ignore */ }
    // Named observation point: frontend sent a websocket mutation.
    console.log(`[checkpoint] editor_preview_ws_sent menu_id=${menuId ?? 0} open=${open}`);
  };

  const refreshBeverageOptions = useCallback(() => {
    setBeverageModalOpen(true);
    sendBeverageMessage({ type: "beverage_refresh" });
  }, [sendBeverageMessage]);

  const setBeverageOptionSelected = useCallback((optionId: number, selected: boolean) => {
    setBeverageOptions((prev) => prev.map((option) => (option.id === optionId ? { ...option, selected } : option)));
    beverageSavePendingRef.current = true;
    setSaveState("saving");
    sendBeverageMessage({ type: "beverage_set", option_id: optionId, selected });
  }, [sendBeverageMessage]);

  const createBeverageOption = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    beverageSavePendingRef.current = true;
    setSaveState("saving");
    sendBeverageMessage({ type: "beverage_create", name: trimmed });
  }, [sendBeverageMessage]);

  const requestBeverageOptionDelete = useCallback((option: BeverageDeleteTarget) => {
    setBeverageDeleteTarget(option);
  }, []);

  const confirmBeverageOptionDelete = useCallback(() => {
    if (!beverageDeleteTarget) return;
    beverageSavePendingRef.current = true;
    setSaveState("saving");
    sendBeverageMessage({ type: "beverage_delete", option_id: beverageDeleteTarget.id });
    setBeverageDeleteTarget(null);
  }, [beverageDeleteTarget, sendBeverageMessage]);

  const cancelBeverageOptionDelete = useCallback(() => {
    setBeverageDeleteTarget(null);
  }, []);

  const closeBeverageModal = useCallback(() => {
    setBeverageModalOpen(false);
  }, []);

  // --- closeDishImageAdvisor ---
  const closeDishImageAdvisor = useCallback((opts?: { keepTarget?: boolean }) => {
    setDishImageAdvisorDraft((prev) => { if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl); return null; });
    setDishImageAdvisorBusy(false);
    if (!opts?.keepTarget) setDishImageTarget(null);
  }, []);

  // --- closeDishImageCropper ---
  const closeDishImageCropper = useCallback((opts?: { keepTarget?: boolean }) => {
    setDishImageCropDraft((prev) => { if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl); return null; });
    setDishImageBusy(false);
    if (!opts?.keepTarget) setDishImageTarget(null);
  }, []);

  // --- closeMenuPreviewImageAdvisor ---
  const closeMenuPreviewImageAdvisor = useCallback(() => {
    setMenuPreviewImageAdvisorDraft((prev) => { if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl); return null; });
    setMenuPreviewImageAdvisorBusy(false);
  }, []);

  // --- closeMenuPreviewImageCropper ---
  const closeMenuPreviewImageCropper = useCallback(() => {
    setMenuPreviewImageCropDraft((prev) => { if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl); return null; });
    setMenuPreviewImageCropBusy(false);
  }, []);

  // --- toggleSameDayBooking ---
  const toggleSameDayBooking = useCallback(
    async (sectionClientId: string, dishClientId: string, blocked: boolean) => {
      const snapshot = sectionsRef.current;
      let targetDishId: number | undefined;
      let targetSection: EditorSection | undefined;
      for (const sec of snapshot) {
        for (const d of sec.dishes) {
          if (d.clientId === dishClientId) { targetDishId = d.id; targetSection = sec; break; }
        }
        if (targetDishId) break;
      }
      if (!menuId || !targetDishId || !targetSection) return;
      const writeTarget = await resolveDishWriteTarget(targetSection).catch(() => null);
      if (!writeTarget) return;

      setSections((prev) => {
        let changed = false;
        const next = prev.map((sec) => {
          if (sec.clientId !== sectionClientId) return sec;
          const dishes = sec.dishes.map((d) => {
            if (d.clientId !== dishClientId) return d;
            changed = true;
            return { ...d, same_day_booking_blocked: blocked };
          });
          return changed ? { ...sec, dishes } : sec;
        });
        return changed ? next : prev;
      });

      try {
        if (blocked) {
          const res = await api.menus.gruposV2.setSameDayBookingBlocked(writeTarget.menuId, targetDishId);
          if (!res.success) throw new Error(res.message || "No se pudo bloquear la reserva mismo dia");
          sameDayBookingBlockedRef.current = new Set(sameDayBookingBlockedRef.current).add(targetDishId);
        } else {
          const res = await api.menus.gruposV2.setSameDayBookingAllowed(writeTarget.menuId, targetDishId);
          if (!res.success) throw new Error(res.message || "No se pudo desbloquear la reserva mismo dia");
          const next = new Set(sameDayBookingBlockedRef.current);
          next.delete(targetDishId);
          sameDayBookingBlockedRef.current = next;
        }
      } catch (e) {
        setSections((prev) => {
          const next = prev.map((sec) => {
            if (sec.clientId !== sectionClientId) return sec;
            const dishes = sec.dishes.map((d) => {
              if (d.clientId !== dishClientId) return d;
              return { ...d, same_day_booking_blocked: sameDayBookingBlockedRef.current.has(d.id ?? 0) };
            });
            return { ...sec, dishes };
          });
          return next;
        });
        pushToast({ kind: "error", title: "Error", message: e instanceof Error ? e.message : "No se pudo actualizar la reserva mismo dia" });
      }
    },
    [api, menuId, pushToast, resolveDishWriteTarget],
  );

  // --- Hydration effect ---
  useEffect(() => {
    if (!data.menu) {
      lastSavedBasicsRef.current = "";
      inFlightBasicsRef.current = null;
      lastSavedSectionsRef.current = "";
      lastSavedSectionsStructureRef.current = "";
      lastSavedSectionDishesRef.current = {};
      lastSavedSectionAnnotationsRef.current = {};
      lastSavedSectionDishSyncRef.current = {};
      inFlightSectionsRef.current = null;
      inFlightSectionAnnotationsRef.current = {};
      syncRequestSeqRef.current = 0;
      setMenuAITracker({ dishes: [] });
      setMenuPreviewImageUrl("");
      setMenuPreviewAIRequested(false);
      setMenuPreviewAIGenerating(false);
      setHydrated(true);
      return;
    }
    const mapped = mapApiMenu(data.menu, sections);
    const mappedIsALaCarte = isALaCarteMenuType(mapped.menuType);
    setTitle(mapped.title);
    setPrice(mapped.price);
    setActive(mapped.active);
    setMenuType(mapped.menuType);
    setSubtitles(mapped.subtitles.length ? mapped.subtitles : [""]);
    setShowDishImages(mapped.showDishImages);
    setShowSectionTabs(mapped.showSectionTabs);
    setShowMenuPreviewImage(mapped.showMenuPreviewImage);
    setMenuPreviewImageUrl(mapped.menuPreviewImageUrl);
    setMenuPreviewAIRequested(mapped.menuPreviewAIRequested);
    setMenuPreviewAIGenerating(mapped.menuPreviewAIGenerating);
    setSpecialMenuSections(data.menu?.special_menu_sections ? [...data.menu.special_menu_sections].sort((a, b) => a.position - b.position) : []);
    setSpecialPrincipalesEnabledState(!!data.menu?.special_principales_enabled);
    setSpecialGroupMenuEnabledState(!!data.menu?.special_group_menu_enabled);
    setSpecialPrincipalesRequiredState(!!data.menu?.special_principales_required);
    setSpecialMenuSectionBusy({});
    setSections(mapped.sections);
    setMenuAITracker(buildMenuAITracker(data.menu, mapped.sections));
    setIncludedCoffee(mapped.settings.included_coffee);
    setBeverageType(mapped.settings.beverage.type);
    setBeveragePrice(mapped.settings.beverage.price_per_person == null ? "" : String(mapped.settings.beverage.price_per_person));
    setBeverageHasSupplement(mapped.settings.beverage.has_supplement);
    setBeverageSupplementPrice(mapped.settings.beverage.supplement_price == null ? "" : String(mapped.settings.beverage.supplement_price));
    setMinPartySize(String(mapped.settings.min_party_size));
    setMainLimit(mapped.settings.main_dishes_limit);
    setMainLimitNum(String(mapped.settings.main_dishes_limit_number));
    setComments(mapped.settings.comments.length ? mapped.settings.comments : [""]);
    setImportantInfo(mapped.settings.important_info.length ? mapped.settings.important_info : [""]);
    const mappedBasicsPayload = buildBasicsPayload({
      title: mapped.title, price: mapped.price, active: mapped.active, menuType: mapped.menuType,
      subtitles: mapped.subtitles.length ? mapped.subtitles : [""], showDishImages: mapped.showDishImages, showSectionTabs: mapped.showSectionTabs,
      showMenuPreviewImage: mapped.showMenuPreviewImage,
      includedCoffee: mapped.settings.included_coffee,
      beverageType: mapped.settings.beverage.type,
      beveragePrice: mapped.settings.beverage.price_per_person == null ? "" : String(mapped.settings.beverage.price_per_person),
      beverageHasSupplement: mapped.settings.beverage.has_supplement,
      beverageSupplementPrice: mapped.settings.beverage.supplement_price == null ? "" : String(mapped.settings.beverage.supplement_price),
      comments: mapped.settings.comments.length ? mapped.settings.comments : [""],
      importantInfo: mapped.settings.important_info.length ? mapped.settings.important_info : [""],
      minPartySize: String(mapped.settings.min_party_size),
      mainLimit: mapped.settings.main_dishes_limit,
      mainLimitNum: String(mapped.settings.main_dishes_limit_number),
    });
    lastSavedBasicsRef.current = JSON.stringify(mappedBasicsPayload);
    lastSavedSectionsRef.current = getSectionsFingerprint(mapped.sections);
    lastSavedSectionsStructureRef.current = getSectionsStructureFingerprint(mapped.sections);
    lastSavedSectionDishesRef.current = getSectionsDishFingerprintMap(mapped.sections);
    lastSavedSectionAnnotationsRef.current = getSectionsAnnotationsFingerprintMap(mapped.sections);
    lastSavedSectionDishSyncRef.current = getSectionsDishSyncStateMap(mapped.sections, mappedIsALaCarte);
    inFlightBasicsRef.current = null;
    inFlightSectionsRef.current = null;
    inFlightSectionAnnotationsRef.current = {};
    syncRequestSeqRef.current = 0;
    setHydrated(true);

    const loadedMenuId = data.menu?.id;
    if (loadedMenuId) {
      void (async () => {
        try {
          const res = await api.menus.gruposV2.getSameDayBooking(loadedMenuId);
          if (res.success && Array.isArray(res.dish_ids)) {
            const blockedSet = new Set<number>(res.dish_ids);
            sameDayBookingBlockedRef.current = blockedSet;
            setSections((prev) => {
              let changed = false;
              const next = prev.map((sec) => {
                const dishes = sec.dishes.map((d) => {
                  const blocked = d.id ? blockedSet.has(d.id) : false;
                  if (d.same_day_booking_blocked === blocked) return d;
                  changed = true;
                  return { ...d, same_day_booking_blocked: blocked };
                });
                return changed ? { ...sec, dishes } : sec;
              });
              return changed ? next : prev;
            });
          }
        } catch { /* ignore */ }
      })();
    }
  }, []);

  // --- Preview dock timer effect ---
  useEffect(() => {
    if (previewDockTimerRef.current) window.clearTimeout(previewDockTimerRef.current);
    if (desktopPreviewOpen) { setDesktopPreviewDocked(true); return; }
    setDesktopPreviewDocked(true);
    previewDockTimerRef.current = window.setTimeout(() => { setDesktopPreviewDocked(false); previewDockTimerRef.current = null; }, 600);
    return () => { if (previewDockTimerRef.current) { window.clearTimeout(previewDockTimerRef.current); previewDockTimerRef.current = null; } };
  }, [desktopPreviewOpen]);

  // --- renderMenuPreviewUploadArea ---
  const renderMenuPreviewUploadArea = () => {
    if (!showMenuPreviewImage) return null;
    const statusMessage = menuPreviewAIGenerating ? "Generando imagen con IA..." : menuPreviewImageBusy || menuPreviewImageAdvisorBusy || menuPreviewImageCropBusy ? "Procesando imagen..." : "JPG, PNG, WEBP o GIF. Se optimiza a WebP de hasta 150KB.";
    const uploadLabel = menuPreviewImageBusy || menuPreviewImageAdvisorBusy || menuPreviewImageCropBusy ? "Procesando..." : "Subir imagen";
    const menuPreviewUploadDisabled = !menuId || menuPreviewImageBusy || menuPreviewImageAdvisorBusy || menuPreviewImageCropBusy || menuPreviewAIGenerating;

    // Compact single-cell picker matching the "Slider de imagenes" section, so
    // both image controls in this panel look and behave the same way.
    return (
      <div className="bo-field bo-field--full" data-slot="useMenuEditor-field--full">
        <div className="bo-label" data-slot="useMenuEditor-label">Foto preview del menu</div>
        <div className="bo-sliderGrid bo-sliderGrid--preview" data-slot="useMenuEditor-menuPreviewGrid">
          {menuPreviewAIGenerating ? (
            <div className="bo-sliderCell bo-sliderPendingCell" role="status" aria-live="polite" data-testid="menu-preview-ai-skeleton">
              <Sparkles size={16} aria-hidden="true" />
              <span data-slot="useMenuEditor-span">Generando...</span>
            </div>
          ) : menuPreviewImageUrl ? (
            <div className="bo-sliderCell" data-slot="useMenuEditor-menuPreviewCell">
              <img className="bo-sliderThumb" src={menuPreviewImageUrl} alt="Foto preview del menu" />
              <button
                className="bo-sliderDelete"
                type="button"
                disabled={menuPreviewUploadDisabled}
                onClick={() => setMenuPreviewImageUrl("")}
                aria-label="Eliminar foto preview"
                data-testid="menu-editor-delete-preview-image-btn"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ) : (
            <button
              className="bo-sliderCell bo-sliderAddCell"
              type="button"
              disabled={menuPreviewUploadDisabled}
              onClick={openMenuPreviewImagePicker}
              aria-label={uploadLabel}
              data-testid="menu-editor-upload-preview-image-btn"
            >
              <Upload size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="bo-menuPreviewStatus bo-mutedText" data-slot="useMenuEditor-mutedText">{statusMessage}</div>
      </div>
    );
  };

  return {
    // State
    error, initialSlider, menuId, isDraft, step, menuType, title, price, subtitles, active, showDishImages, showSectionTabs,
    showMenuPreviewImage, menuPreviewImageUrl, menuPreviewAIRequested, menuPreviewAIGenerating,
    sections, includedCoffee, beverageType, beveragePrice, beverageHasSupplement, beverageSupplementPrice,
    beverageOptions, menuWeekdays, menuWeekdayBusy, beverageModalOpen, beverageDeleteTarget,
    minPartySize, mainLimit, mainLimitNum, comments, importantInfo, menuPreviewImageBusy,
    saveState, reportSaveState: setSaveState, busy, hydrated, mobileTab, desktopPreviewOpen, desktopPreviewDocked,
    previewThemeConfig, previewThemeLoading, allergenModal, searchTerms, searchResults,
    sectionLoadingState, menuAITracker, dishImageTarget, dishImageAdvisorDraft, dishImageAdvisorBusy,
    dishImageCropDraft, dishImageBusy, menuPreviewImageAdvisorDraft, menuPreviewImageAdvisorBusy,
    menuPreviewImageCropDraft, menuPreviewImageCropBusy,
    // Derived
    isALaCarte, isSpecial, hasSecondaryBasicsField, basicsDraft, basicsPayload, basicsFingerprint,
    sectionsFingerprint, shouldReduceMotion, sectionOrder, menuAIDishesById,
    dishImageAdvisorPreviewKB, menuPreviewImageAdvisorPreviewKB, loadingSectionTitles,
    previewThemeId, previewThemeLabel, previewNeedsUpgrade, previewMenuPayload, previewUrl,
    // Refs
    previewFrameRef, dishImageInputRef, menuPreviewImageInputRef,
    // Setters
    setMenuId, setIsDraft, setStep, setMenuType, setTitle, setPrice, setSubtitles, setActive,
    setShowDishImages, setShowSectionTabs, setShowMenuPreviewImage, setMenuPreviewImageUrl, setMenuPreviewAIRequested,
    setMenuPreviewAIGenerating, setSections, setIncludedCoffee, setBeverageType, setBeveragePrice,
    refreshBeverageOptions, setBeverageOptionSelected, setMenuWeekday, createBeverageOption,
    requestBeverageOptionDelete, confirmBeverageOptionDelete, cancelBeverageOptionDelete, closeBeverageModal,
    setBeverageHasSupplement, setBeverageSupplementPrice, setMinPartySize, setMainLimit, setMainLimitNum,
    setComments, setImportantInfo, setSaveState, setBusy, setHydrated, setMobileTab,
    setDesktopPreviewOpen, setDesktopPreviewDocked, setAllergenModal, setMenuAITracker,
    setDishImageTarget, setDishImageAdvisorDraft, setDishImageAdvisorBusy, setDishImageCropDraft,
    setDishImageBusy, setMenuPreviewImageAdvisorDraft, setMenuPreviewImageAdvisorBusy,
    setMenuPreviewImageCropDraft, setMenuPreviewImageCropBusy, setSearchTerms, setSearchResults,
    setSectionLoadingState, setSectionLoadedDishes, setMenuPreviewImageBusy,
    // Actions
    patchBasics, syncSectionsAndDishes, applyDishAIState, applyMenuPreviewAIState,
    applyAITrackerSnapshot, createDraftAndContinue, addSection, setSectionDessertSource, removeSection, updateSection,
    fetchSectionDishes, handleSectionToggle, updateSectionAnnotation, addSectionAnnotation,
    removeSectionAnnotation, setSectionDescriptionsEnabled, moveSection, reorderSections, addDish, updateDish, removeDish,
    reorderDishes, handleSearch, pickDishImage, onDishImageFileSelected, onDishImageAdvisorImprove,
    onDishImageCropConfirm, onPublish,
    openMenuPreviewImagePicker, onMenuPreviewImageFileSelected, onMenuPreviewImageAdvisorImprove,
    onMenuPreviewImageCropConfirm, resolvePersistedDishTarget, moveDishImageAdvisorToCrop,
    moveMenuPreviewImageAdvisorToCrop, requestMenuAITrackerSync, closeDishImageAdvisor,
    closeDishImageCropper, closeMenuPreviewImageAdvisor, closeMenuPreviewImageCropper,
    toggleSameDayBooking,
    dessertSyncConfirm, confirmDessertSync, cancelDessertSync,
    // Coordination id: special_menu_sections_v1
    specialMenuSections, specialMenuSectionBusy,
    addSpecialMenuSection, updateSpecialMenuSectionTitle, deleteSpecialMenuSection,
    reorderSpecialMenuSections, uploadSpecialMenuSectionImage, clearSpecialMenuSectionImage,
    // Coordination id: special_menu_visibility_v1
    menuWebPlacement, menuPublicActive, menuVisibilityBusy,
    setMenuWebPlacement, setMenuPublicActive,
    // Coordination id: special_menu_price_date_v1
    updateSpecialMenuSectionPrice, menuSpecialDate, setMenuSpecialDate, specialDateOptions,
    // Coordination id: special_menu_cta_v1
    specialCta, specialCtaBusy, updateSpecialCta, ctaMenuOptions,
    // Coordination id: special_menu_principales_v1
    specialPrincipalesEnabled, specialPrincipalesBusy, specialPrincipalesSearchTerms, specialPrincipalesSearchResults,
    setSpecialPrincipalesEnabled, searchSpecialPrincipal, addSpecialPrincipal, removeSpecialPrincipal,
    // Coordination id: special_menu_group_booking_v1
    specialGroupMenuEnabled, specialPrincipalesRequired, specialGroupBookingBusy, setSpecialGroupBooking,
    // Render helpers
    renderMenuPreviewUploadArea,
  };
}
