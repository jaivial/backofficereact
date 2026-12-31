import React, { useCallback, useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "../shadcn/utils";

export type DisclosureAccordionProps = {
  title: React.ReactNode;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  testId?: string;
};

/** BO/Accordion (Tailwind): cabecera con icono + chevron, colapsado por defecto. */
export function DisclosureAccordion({ title, icon, defaultOpen = false, children, className, testId }: DisclosureAccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const contentId = useId();
  return (
    <div className={cn("rounded-[14px] border border-solid border-bo-border bg-bo-surface", className)} data-ui="disclosure-accordion" data-testid={testId}>
      <button
        type="button"
        className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-4 py-3 text-left text-sm font-semibold text-bo-fg"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={toggle}
        data-slot="accordion-trigger"
      >
        {icon ? (
          <span className="text-bo-muted" aria-hidden="true" data-slot="accordion-icon">
            {icon}
          </span>
        ) : null}
        <span className="flex-1" data-slot="accordion-title">
          {title}
        </span>
        <ChevronRight size={16} strokeWidth={1.8} className={cn("text-bo-muted transition-transform motion-reduce:transition-none", open && "rotate-90")} aria-hidden="true" />
      </button>
      {open ? (
        <div id={contentId} className="border-0 border-t border-solid border-bo-border px-4 py-3" data-slot="accordion-content">
          {children}
        </div>
      ) : null}
    </div>
  );
}
