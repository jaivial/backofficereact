import React from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { cn } from "../shadcn/utils";
import { BTN, TONE_PANEL } from "../lib/toneClasses";

export function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={cn("flex items-center gap-3 rounded-[14px] border border-solid p-3 text-sm text-bo-fg", TONE_PANEL.danger)} data-ui="inline-error">
      <AlertTriangle size={16} className="text-bo-danger" aria-hidden="true" />
      <span className="flex-1" data-slot="inline-error-text">
        {message}
      </span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={cn(BTN.base, BTN.ghost, "h-8")} data-slot="inline-error-retry">
          <RotateCw size={14} aria-hidden="true" /> Reintentar
        </button>
      ) : null}
    </div>
  );
}
