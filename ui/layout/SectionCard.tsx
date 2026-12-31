import React from "react";
import { cn } from "../shadcn/utils";

export type SectionCardProps = {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
  testId?: string;
};

/** Panel de sección (radio 18, padding 16-18) usado por editor y fichas. */
export function SectionCard({ title, subtitle, actions, children, className, id, testId }: SectionCardProps) {
  return (
    <section id={id} className={cn("rounded-[18px] border border-solid border-bo-border bg-bo-surface p-4 sm:p-[18px]", className)} data-ui="section-card" data-testid={testId}>
      {title || actions ? (
        <header className="mb-3 flex items-start justify-between gap-3" data-slot="section-card-header">
          <div className="min-w-0" data-slot="section-card-titles">
            {title ? (
              <h2 className="m-0 text-[15px] font-bold text-bo-fg" data-slot="section-card-title">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="m-0 mt-0.5 text-xs text-bo-muted" data-slot="section-card-subtitle">
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="shrink-0" data-slot="section-card-actions">
              {actions}
            </div>
          ) : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
