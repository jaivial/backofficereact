export type RecentScan = { token: string; code?: string; label: string; result: string; at: string };

const KEY = "bo.giftcards.recentScans";
const MAX = 10;

export function readRecentScans(): RecentScan[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecentScan(scan: RecentScan): void {
  if (typeof window === "undefined") return;
  const next = [scan, ...readRecentScans().filter((s) => s.token !== scan.token)].slice(0, MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}
