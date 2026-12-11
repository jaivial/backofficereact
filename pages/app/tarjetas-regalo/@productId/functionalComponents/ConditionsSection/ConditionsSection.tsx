import React, { useCallback, useRef } from "react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { applyMarkdown, MD_ACTIONS, type MdAction } from "./utils/markdown";

type Props = Pick<ProductEditor, "form" | "update">;

export function ConditionsSection({ form, update }: Props) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const run = useCallback(
    (action: MdAction) => {
      const el = ref.current;
      if (!el) return;
      const { value, cursor } = applyMarkdown(form.conditionsMd, el.selectionStart, el.selectionEnd, action);
      update("conditionsMd", value);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(cursor, cursor);
      });
    },
    [form.conditionsMd, update],
  );
  return (
    <SectionCard id="condiciones" title="Condiciones de uso" subtitle="Texto mostrado en la web, en el PDF y en el email. Markdown básico." testId="editor-conditions">
      <div className="overflow-hidden rounded-[12px] border border-solid border-bo-border-2 bg-bo-surface-3" data-slot="conditions-editor">
        <div className="flex gap-1 border-0 border-b border-solid border-bo-border px-2 py-1.5" role="toolbar" aria-label="Formato" data-slot="conditions-toolbar">
          {MD_ACTIONS.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => run(a.key)}
              aria-label={a.aria}
              className="h-7 cursor-pointer rounded-md border-0 bg-transparent px-2 text-xs font-semibold text-bo-muted hover:bg-[var(--bo-surface-hover)] hover:text-bo-fg"
              data-slot="conditions-tool"
            >
              {a.label}
            </button>
          ))}
        </div>
        <textarea
          ref={ref}
          rows={6}
          value={form.conditionsMd}
          onChange={(e) => update("conditionsMd", e.target.value)}
          aria-label="Condiciones de uso"
          className="block w-full resize-y border-0 bg-transparent p-3 font-mono text-[13px] leading-relaxed text-bo-fg focus:outline-none"
          data-slot="conditions-textarea"
        />
      </div>
    </SectionCard>
  );
}
