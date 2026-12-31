export type EditorTab = "general" | "condiciones" | "reserva" | "menus" | "seo";

export const EDITOR_TABS: { key: EditorTab; label: string; anchor: string }[] = [
  { key: "general", label: "General", anchor: "general" },
  { key: "condiciones", label: "Condiciones", anchor: "condiciones" },
  { key: "reserva", label: "Reserva y festivos", anchor: "reserva" },
  { key: "menus", label: "Menús", anchor: "menus" },
  { key: "seo", label: "SEO", anchor: "seo" },
];
