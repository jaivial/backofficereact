export type UITone = "success" | "warning" | "danger" | "neutral" | "accent" | "info";

/** Pastilla (fondo translúcido + texto) por tono, solo tokens bo.css. */
export const TONE_PILL: Record<UITone, string> = {
  success: "bg-bo-success-bg text-bo-success",
  warning: "bg-bo-warning-bg text-bo-warning",
  danger: "bg-[color-mix(in_srgb,var(--bo-danger)_16%,transparent)] text-bo-danger",
  neutral: "bg-[var(--bo-muted-bg)] text-bo-muted",
  accent: "bg-bo-accent-alpha text-bo-accent",
  info: "bg-[color-mix(in_srgb,var(--bo-color-info)_16%,transparent)] text-[var(--bo-color-info)]",
};

/** Panel con borde coloreado por tono (alertas, resultados). */
export const TONE_PANEL: Record<UITone, string> = {
  success: "border-[color-mix(in_srgb,var(--bo-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--bo-success)_8%,var(--bo-surface))]",
  warning: "border-[color-mix(in_srgb,var(--bo-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--bo-warning)_8%,var(--bo-surface))]",
  danger: "border-[color-mix(in_srgb,var(--bo-danger)_45%,transparent)] bg-[color-mix(in_srgb,var(--bo-danger)_8%,var(--bo-surface))]",
  neutral: "border-bo-border bg-bo-surface",
  accent: "border-[color-mix(in_srgb,var(--bo-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--bo-accent)_8%,var(--bo-surface))]",
  info: "border-[color-mix(in_srgb,var(--bo-color-info)_45%,transparent)] bg-[color-mix(in_srgb,var(--bo-color-info)_8%,var(--bo-surface))]",
};

export const TONE_TEXT: Record<UITone, string> = {
  success: "text-bo-success",
  warning: "text-bo-warning",
  danger: "text-bo-danger",
  neutral: "text-bo-muted",
  accent: "text-bo-accent",
  info: "text-[var(--bo-color-info)]",
};

export const BTN = {
  base: "inline-flex items-center justify-center gap-2 rounded-xl px-4 h-10 text-sm font-semibold border-0 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-bo-accent",
  primary: "bg-bo-accent text-bo-fg-inverted hover:brightness-105",
  secondary: "bg-bo-surface-2 text-bo-fg border border-solid border-bo-border-2 hover:bg-[var(--bo-surface-hover)]",
  ghost: "bg-transparent text-bo-fg hover:bg-[var(--bo-surface-hover)]",
  danger: "bg-bo-danger text-white hover:brightness-110",
} as const;

export const FIELD =
  "w-full h-10 rounded-[10px] border border-solid border-bo-border-2 bg-bo-surface-3 px-3 text-sm text-bo-fg placeholder:text-bo-faint focus:outline-none focus:ring-2 focus:ring-bo-accent";
