import { canAccessComida, hasSectionAccess } from "./access-policy";
import { normalizeRole, normalizeSectionAccess, ROLE_SECTION_ACCESS, type BOSection } from "./rbac";

export type SidebarItemKey = BOSection;

export type SidebarItem = {
  key: SidebarItemKey;
  href: string;
  label: string;
};

const SIDEBAR_ITEMS: SidebarItem[] = [
  { key: "reservas", href: "/app/reservas", label: "Reservas" },
  { key: "comida", href: "/app/comida", label: "Carta" },
  { key: "stock", href: "/app/stock", label: "Stock" },
  { key: "pos", href: "/app/pos", label: "TPV" },
  { key: "miembros", href: "/app/miembros", label: "Miembros" },
  { key: "horarios", href: "/app/horarios", label: "Horarios" },
  { key: "fichaje", href: "/app/fichaje", label: "Fichaje" },
  { key: "facturas", href: "/app/facturas", label: "Facturas" },
  { key: "tarjetas_regalo", href: "/app/tarjetas-regalo", label: "Tarjetas regalo" },
  { key: "lector_qr", href: "/app/lector-qr", label: "Lector QR" },
  { key: "correo", href: "/app/correo", label: "Correo" },
  { key: "campanas", href: "/app/campanas", label: "Campañas" },
  { key: "anuncios", href: "/app/anuncios", label: "Anuncios" },
  { key: "qr", href: "/app/qr", label: "QR" },
  { key: "estadisticas", href: "/app/estadisticas", label: "Estadísticas" },
  { key: "plataforma", href: "/app/plataforma", label: "Plataforma" },
];

const SECTION_HOME: Record<BOSection, string> = {
  correo: "/app/correo",
  campanas: "/app/campanas",
  anuncios: "/app/anuncios",
  qr: "/app/qr",
  reservas: "/app/reservas",
  menus: "/app/comida/menus",
  comida: "/app/comida",
  stock: "/app/stock",
  pos: "/app/pos",
  ajustes: "/app/settings",
  website: "/app/site-builder",
  "site-builder": "/app/site-builder",
  miembros: "/app/miembros",
  horarios: "/app/horarios",
  fichaje: "/app/fichaje",
  facturas: "/app/facturas",
  reportes: "/app/reportes",
  estadisticas: "/app/estadisticas",
  estado_cuenta: "/app/estado-cuenta",
  plataforma: "/app/plataforma",
  tarjetas_regalo: "/app/tarjetas-regalo",
  lector_qr: "/app/lector-qr",
};

const SECTION_PRIORITY: BOSection[] = ["reservas", "menus", "comida", "pos", "stock", "miembros", "horarios", "fichaje", "facturas", "campanas", "anuncios", "qr", "estadisticas"];

export function sectionForPath(pathname: string): BOSection | null {
  if (!pathname.startsWith("/app")) return null;
  if (pathname === "/app" || pathname.startsWith("/app/dashboard")) return "reservas";
  if (pathname.startsWith("/app/reservas") || pathname.startsWith("/app/config") || pathname.startsWith("/app/comsit")) return "reservas";
  // Mobile-only routes (rbacPath maps /m/app/* to /app/*): the mobile menus hub
  // lives at /m/app/menus and its section is "menus" (desktop equivalent: /app/comida/menus).
  if (pathname.startsWith("/app/menus")) return "menus";
  if (pathname.startsWith("/app/comida/menus")) return "menus";
  if (pathname.startsWith("/app/comida")) return "comida";
  if (pathname.startsWith("/app/stock")) return "stock";
  if (pathname.startsWith("/app/pos")) return "pos";
  if (pathname.startsWith("/app/settings")) return "ajustes";
  if (pathname.startsWith("/app/website") || pathname.startsWith("/app/site-builder")) return "website";
  if (pathname === "/app/miembros/mi-horario" || pathname === "/app/mi-horario") return "horarios";
  if (pathname.startsWith("/app/miembros")) return "miembros";
  if (pathname.startsWith("/app/horarios")) return "horarios";
  if (pathname.startsWith("/app/fichaje")) return "fichaje";
  if (pathname.startsWith("/app/facturas")) return "facturas";
  if (pathname.startsWith("/app/reportes")) return "reportes";
  if (pathname.startsWith("/app/estadisticas")) return "estadisticas";
  if (pathname.startsWith("/app/estado-cuenta")) return "estado_cuenta";
  if (pathname.startsWith("/app/plataforma")) return "plataforma";
  if (pathname.startsWith("/app/correo")) return "correo";
  if (pathname.startsWith("/app/campanas")) return "campanas";
  if (pathname.startsWith("/app/anuncios")) return "anuncios";
  if (pathname.startsWith("/app/qr")) return "qr";
  if (pathname.startsWith("/app/tarjetas-regalo")) return "tarjetas_regalo";
  if (pathname.startsWith("/app/lector-qr")) return "lector_qr";
  return null;
}

export function firstAllowedPath(roleRaw: string | null | undefined, sectionAccessRaw?: string[] | null, roleImportanceRaw?: number | null, appVersionRaw?: unknown): string {
  const explicit = normalizeSectionAccess(sectionAccessRaw);
  const sections = explicit.length > 0 ? SECTION_PRIORITY.filter((section) => explicit.includes(section)) : ROLE_SECTION_ACCESS[normalizeRole(roleRaw)] ?? [];
  for (const section of sections) {
    if (hasSectionAccess(roleRaw, section, sectionAccessRaw, roleImportanceRaw, appVersionRaw)) {
      const candidate = SECTION_HOME[section];
      if (candidate) return candidate;
    }
  }
  return "/app/fichaje";
}

export function isPathAllowed(pathname: string, roleRaw: string | null | undefined, sectionAccessRaw?: string[] | null, roleImportanceRaw?: number | null, appVersionRaw?: unknown): boolean {
  if (pathname === "/app" || pathname === "/app/") return true;
  if (pathname === "/app/backoffice" || pathname.startsWith("/app/backoffice/")) return true;
  const section = sectionForPath(pathname);
  if (!section) return false;
  return section === "comida"
    ? canAccessComida(roleRaw, sectionAccessRaw, roleImportanceRaw, appVersionRaw)
    : hasSectionAccess(roleRaw, section, sectionAccessRaw, roleImportanceRaw, appVersionRaw);
}

export function sidebarItemsForRole(roleRaw: string | null | undefined, sectionAccessRaw?: string[] | null, roleImportanceRaw?: number | null, appVersionRaw?: unknown): SidebarItem[] {
  return SIDEBAR_ITEMS.filter((item) => item.key === "comida"
    ? canAccessComida(roleRaw, sectionAccessRaw, roleImportanceRaw, appVersionRaw)
    : hasSectionAccess(roleRaw, item.key, sectionAccessRaw, roleImportanceRaw, appVersionRaw));
}

/** /app/config tabs (`?content=`) that only the root role may open. */
export const ROOT_ONLY_CONFIG_CONTENT: readonly string[] = ["ia", "pipeline", "cdn", "stripe", "resenas"];

/** Whether the user may open /app/config?content=<content> (section ACL + root-only tabs). */
export function isConfigContentAllowed(content: string, roleRaw: string | null | undefined, sectionAccessRaw?: string[] | null, roleImportanceRaw?: number | null, appVersionRaw?: unknown): boolean {
  if (!isPathAllowed("/app/config", roleRaw, sectionAccessRaw, roleImportanceRaw, appVersionRaw)) return false;
  return !ROOT_ONLY_CONFIG_CONTENT.includes(content) || String(roleRaw ?? "").trim() === "root";
}
