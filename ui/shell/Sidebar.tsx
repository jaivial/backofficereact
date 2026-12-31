import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, CalendarDays, ClipboardCheck, Ellipsis, FileText, Home, Link, Mail, Mails, Megaphone, Settings, ShieldUser, UtensilsCrossed, BarChart3, Receipt, Globe, CookingPot, Boxes, MonitorSmartphone, Server, QrCode as QrCodeIcon, Gift, ScanQrCode } from "lucide-react";
import { navigate } from "vike/client/router";

import { sidebarItemsForRole, type SidebarItemKey } from "../../lib/navigation";
import { hasAppCapability } from "../../lib/app-version";
import { cn } from "../shadcn/utils";
import { NavLink } from "../nav/NavLink";
import { splitMobileNavigation } from "./mobileNavigation";

function iconForItem(key: SidebarItemKey, size = 18, strokeWidth = 1.8) {
  switch (key) {
    case "reservas":
      return <CalendarDays size={size} strokeWidth={strokeWidth} />;
    case "menus":
      return <UtensilsCrossed size={size} strokeWidth={strokeWidth} />;
    case "comida":
      return <CookingPot size={size} strokeWidth={strokeWidth} />;
    case "stock":
      return <Boxes size={size} strokeWidth={strokeWidth} data-ui="sidebar-stock-icon" />;
    case "pos":
      return <MonitorSmartphone size={size} strokeWidth={strokeWidth} data-ui="sidebar-pos-icon" />;
    case "miembros":
      return <ShieldUser size={size} strokeWidth={strokeWidth} />;
    case "ajustes":
      return <Link size={size} strokeWidth={strokeWidth} />;
    case "website":
      return <Globe size={size} strokeWidth={strokeWidth} />;
    case "fichaje":
      return <ClipboardCheck size={size} strokeWidth={strokeWidth} />;
    case "horarios":
      return <CalendarClock size={size} strokeWidth={strokeWidth} />;
    case "facturas":
      return <FileText size={size} strokeWidth={strokeWidth} />;
    case "reportes":
      return <BarChart3 size={size} strokeWidth={strokeWidth} />;
    case "estadisticas":
      return <BarChart3 size={size} strokeWidth={strokeWidth} data-ui="sidebar-estadisticas-icon" />;
    case "estado_cuenta":
      return <Receipt size={size} strokeWidth={strokeWidth} />;
    case "plataforma":
      return <Server size={size} strokeWidth={strokeWidth} data-ui="sidebar-plataforma-icon" />;
    case "correo":
      return <Mail size={size} strokeWidth={strokeWidth} data-testid="sidebar-correo-icon" />;
    case "campanas":
      return <Mails size={size} strokeWidth={strokeWidth} data-ui="sidebar-campanas-icon" />;
    case "anuncios":
      return <Megaphone size={size} strokeWidth={strokeWidth} data-ui="sidebar-anuncios-icon" />;
    case "qr":
      return <QrCodeIcon size={size} strokeWidth={strokeWidth} data-ui="sidebar-qr-icon" />;
    case "tarjetas_regalo":
      return <Gift size={size} strokeWidth={strokeWidth} data-ui="sidebar-tarjetas-regalo-icon" />;
    case "lector_qr":
      return <ScanQrCode size={size} strokeWidth={strokeWidth} data-ui="sidebar-lector-qr-icon" />;
    default:
      return <Settings size={size} strokeWidth={strokeWidth} />;
  }
}

export function Sidebar({
  pathname,
  role,
  sectionAccess,
  roleImportance,
  appVersion,
  className,
}: {
  pathname: string;
  role: string;
  sectionAccess?: string[];
  roleImportance?: number;
  appVersion?: string;
  className?: string;
}) {
  const iconProps = { size: 18, strokeWidth: 1.8 } as const;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMoreRef = useRef<HTMLDivElement | null>(null);
  const items = useMemo(() => sidebarItemsForRole(role, sectionAccess, roleImportance, appVersion), [role, roleImportance, sectionAccess, appVersion]);
  const homeActive = pathname === "/app" || pathname === "/app/" || pathname === "/app/backoffice" || pathname.startsWith("/app/backoffice/");
  const mobileItems = useMemo(() => [
    { key: "home", href: "/app/backoffice", label: "Home" },
    ...items,
  ], [items]);
  const mobileNavV001 = hasAppCapability(appVersion, "mobileNavOrder");
  const { primary: mobilePrimary, overflow: mobileOverflow } = useMemo(() => {
    if (mobileNavV001) return splitMobileNavigation(mobileItems, 4);
    const legacyKeys = new Set(["home", "reservas", "stock", "pos"]);
    return {
      primary: mobileItems.filter((item) => legacyKeys.has(item.key)),
      overflow: mobileItems.filter((item) => !legacyKeys.has(item.key)),
    };
  }, [mobileItems, mobileNavV001]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onDocPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!mobileMoreRef.current?.contains(target)) setMobileMenuOpen(false);
    };
    const onDocKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onDocKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocPointerDown);
      document.removeEventListener("keydown", onDocKeyDown);
    };
  }, [mobileMenuOpen]);

  return (
    <aside className={cn("bo-sidebar", className)} aria-label="Sidebar" data-testid="sidebar" data-ui="sidebar">
      <a
        className="bo-brand"
        href="/app/backoffice"
        aria-label="Ir al inicio de Backoffice APP"
        data-testid="sidebar-logo"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          void navigate("/app/backoffice");
        }}
      >
        <img className="bo-logo-img" src="https://herorestaurantmedia.b-cdn.net/icon/ChatGPT_Image_Jul_15__2026__05_39_27_PM-removebg-preview.png" alt="Backoffice APP" />
      </a>

      <nav className="bo-nav bo-navDesktop" aria-label="Navigation" data-testid="sidebar-nav-desktop" data-slot="sidebar-nav-desktop">
        {items.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <NavLink key={item.key} href={item.href} active={isActive} label={item.label}>
              {iconForItem(item.key, iconProps.size, iconProps.strokeWidth)}
            </NavLink>
          );
        })}
      </nav>

      <nav className="bo-nav bo-navMobile" aria-label="Navigation mobile" data-testid="sidebar-nav-mobile" data-slot="sidebar-nav-mobile">
        <div className="bo-navMobileMain" data-slot="sidebar-nav-main">
          {mobilePrimary.map((item) => {
            const isHome = item.key === "home";
            const isActive = isHome ? homeActive : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <NavLink key={`mobile-${item.key}`} href={item.href} active={isActive} label={item.label}>
                {isHome ? <Home size={iconProps.size} strokeWidth={iconProps.strokeWidth} /> : iconForItem(item.key as SidebarItemKey, iconProps.size, iconProps.strokeWidth)}
              </NavLink>
            );
          })}
          <div className="bo-navMobileMoreWrap" ref={mobileMoreRef} data-slot="sidebar-nav-more-wrap">
            <button
              type="button"
              className={cn("bo-navBtn", "bo-navBtn--glass", "bo-navBtn--mobileMore", mobileMenuOpen && "is-active")}
              aria-label="Mas secciones"
              aria-expanded={mobileMenuOpen}
              aria-controls="bo-nav-mobile-overflow"
              onClick={() => setMobileMenuOpen((open) => !open)}
              data-testid="sidebar-more-btn"
            >
              <Ellipsis size={iconProps.size} strokeWidth={iconProps.strokeWidth} />
            </button>
            <div id="bo-nav-mobile-overflow" className={cn("bo-navMobileOverflow", mobileMenuOpen && "is-open")} data-slot="sidebar-nav-more-dropdown">
              <div className="bo-navMobileOverflowList" data-slot="sidebar-nav-more-list">
                {mobileOverflow.map((item) => {
                  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <NavLink key={`mobile-overflow-${item.key}`} href={item.href} active={isActive} label={item.label} onClick={() => setMobileMenuOpen(false)}>
                      {iconForItem(item.key as SidebarItemKey, iconProps.size, iconProps.strokeWidth)}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="bo-sidebarSpacer" aria-hidden="true" data-slot="sidebar-sidebarSpacer" />
    </aside>
  );
}
