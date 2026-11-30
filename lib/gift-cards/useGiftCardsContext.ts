import { useMemo } from "react";
import { usePageContext } from "vike-react/usePageContext";
import { createGiftCardsApi } from "../../api/modules/giftCards";

/** Cliente admin + basePath (/app o /m/app) según la ruta actual. */
export function useGiftCardsContext() {
  const pageContext = usePageContext();
  const pathname = pageContext.urlPathname ?? "/";
  const basePath = pathname.startsWith("/m/app") ? "/m/app" : "/app";
  const api = useMemo(() => createGiftCardsApi(), []);
  const role = String(pageContext.bo?.session?.user?.role ?? "").toLowerCase();
  const isAdmin = role === "admin" || role === "root" || role === "owner";
  const session = pageContext.bo?.session;
  const restaurantName = session?.restaurants?.find((r) => r.id === session.activeRestaurantId)?.name ?? "Restaurante";
  return {
    api,
    basePath,
    pathname,
    isAdmin,
    restaurantName,
    routeParams: (pageContext.routeParams ?? {}) as Record<string, string>,
    search: pageContext.urlParsed?.search ?? {},
  };
}
