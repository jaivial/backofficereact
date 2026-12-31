export type MdAction = "bold" | "italic" | "ul" | "ol" | "link";

export const MD_ACTIONS: { key: MdAction; label: string; aria: string }[] = [
  { key: "bold", label: "B", aria: "Negrita" },
  { key: "italic", label: "I", aria: "Cursiva" },
  { key: "ul", label: "• Lista", aria: "Lista" },
  { key: "ol", label: "1. Lista", aria: "Lista numerada" },
  { key: "link", label: "Enlace", aria: "Enlace" },
];

export function applyMarkdown(text: string, start: number, end: number, action: MdAction): { value: string; cursor: number } {
  const sel = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);
  const wrap = (l: string, r: string, ph: string) => {
    const inner = sel || ph;
    return { value: before + l + inner + r + after, cursor: start + l.length + inner.length + r.length };
  };
  if (action === "bold") return wrap("**", "**", "texto");
  if (action === "italic") return wrap("_", "_", "texto");
  if (action === "link") return wrap("[", "](https://)", "enlace");
  const lines = (sel || "elemento").split("\n");
  const prefixed = lines.map((l, i) => (action === "ul" ? `- ${l}` : `${i + 1}. ${l}`)).join("\n");
  const lead = before && !before.endsWith("\n") ? "\n" : "";
  return { value: before + lead + prefixed + after, cursor: start + lead.length + prefixed.length };
}
