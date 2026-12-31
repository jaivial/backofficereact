import React, { useMemo } from "react";
import { cn } from "../shadcn/utils";

export type SerpPreviewProps = {
  siteName: string;
  url: string;
  title: string;
  description: string;
  titleMax?: number;
  descriptionMax?: number;
  className?: string;
};

function truncate(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()} …` : s;
}

/** BO/SerpPreview: vista previa del resultado en Google (siempre fondo claro, como Google). */
export function SerpPreview({ siteName, url, title, description, titleMax = 60, descriptionMax = 160, className }: SerpPreviewProps) {
  const crumbs = useMemo(() => {
    try {
      const u = new URL(url);
      return [u.origin, ...u.pathname.split("/").filter(Boolean)].join(" › ");
    } catch {
      return url;
    }
  }, [url]);
  const shownTitle = useMemo(() => truncate(title || "(sin título)", titleMax), [title, titleMax]);
  const shownDesc = useMemo(() => truncate(description, descriptionMax), [description, descriptionMax]);
  const initials = useMemo(() => siteName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), [siteName]);

  return (
    <div className={cn("rounded-[12px] bg-white p-3.5 font-sans", className)} data-ui="serp-preview">
      <div className="flex items-center gap-2" data-slot="serp-site">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#f1f3f4] text-[9px] font-bold text-[#202124]" aria-hidden="true" data-slot="serp-favicon">
          {initials}
        </span>
        <div className="min-w-0" data-slot="serp-site-text">
          <div className="truncate text-xs text-[#202124]" data-slot="serp-site-name">
            {siteName}
          </div>
          <div className="truncate text-[11px] text-[#4d5156]" data-slot="serp-crumbs">
            {crumbs}
          </div>
        </div>
      </div>
      <div className="mt-1.5 text-lg leading-snug text-[#1a0dab]" data-slot="serp-title">
        {shownTitle}
      </div>
      <p className="m-0 mt-1 text-[13px] leading-snug text-[#4d5156]" data-slot="serp-description">
        {shownDesc}
      </p>
    </div>
  );
}
