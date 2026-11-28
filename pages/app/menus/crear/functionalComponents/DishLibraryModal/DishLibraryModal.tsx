import React, { useEffect, useMemo, useRef, useState } from "react";
import { Library, Plus, Search } from "lucide-react";

import { createClient } from "../../../../../../api/client";
import type { DishCatalogItem } from "../../../../../../api/types";
import { LoadingSpinner } from "../../../../../../ui/feedback/LoadingSpinner";
import { Modal } from "../../../../../../ui/overlays/Modal";

// Coordination id: menu_dish_library_v1
// "Añadir desde biblioteca": searches every dish of the restaurant (comida
// platos + dishes already used in any menu) and adds the picked one, with its
// data already filled, to the section that opened the modal.

const MIN_TERM = 2;

// Library rows often store the title again as description: show it only when it adds something.
function extraDescription(item: DishCatalogItem): string {
  const norm = (v: string) => v.trim().replace(/[.\s]+$/, "").toLowerCase();
  const desc = String(item.description || "");
  return desc.trim() && norm(desc) !== norm(item.title) ? desc : "";
}

export function DishLibraryModal({
  open,
  sectionLabel,
  sectionClientId,
  onClose,
  onPick,
}: {
  open: boolean;
  sectionLabel: string;
  sectionClientId: string;
  onClose: () => void;
  onPick: (item: DishCatalogItem) => void;
}) {
  const api = useMemo(() => createClient({ baseUrl: "" }), []);
  const [term, setTerm] = useState("");
  const [items, setItems] = useState<DishCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const reqRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    setTerm("");
    setItems([]);
    setFailed(false);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = term.trim();
    if (q.length < MIN_TERM) {
      setItems([]);
      setLoading(false);
      return;
    }
    const reqId = ++reqRef.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void api.menus.dishesCatalog
        .search(q, 30, "library")
        .then((res) => {
          if (reqId !== reqRef.current) return;
          setFailed(!res.success);
          setItems(res.success ? res.items : []);
        })
        .catch(() => {
          if (reqId !== reqRef.current) return;
          setFailed(true);
          setItems([]);
        })
        .finally(() => {
          if (reqId === reqRef.current) setLoading(false);
        });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [api, open, term]);

  const q = term.trim();
  const tid = `menu-dish-library-${sectionClientId}`;

  return (
    <Modal open={open} title="Añadir desde biblioteca" onClose={onClose} size="md" className="bo-dishLibraryModal" testId={tid}>
      <div className="bo-modalHead" data-slot="dishLibrary-head" data-testid={`${tid}-head`}>
        <div className="bo-modalTitle" data-slot="dishLibrary-title" data-testid={`${tid}-title`}>
          <Library size={18} aria-hidden="true" /> Añadir desde biblioteca
        </div>
      </div>
      <div className="bo-modalBody bo-dishLibraryBody" data-slot="dishLibrary-body" data-testid={`${tid}-body`}>
        <p className="bo-mutedText" data-slot="dishLibrary-help" data-testid={`${tid}-help`}>
          Busca entre todos los platos del restaurante y añádelo a «{sectionLabel}» con sus datos ya rellenos.
        </p>
        <div className="bo-dishSearchWrap bo-dishLibrarySearch" data-slot="dishLibrary-searchWrap" data-testid={`${tid}-search-wrap`}>
          <Search size={14} aria-hidden="true" />
          <input
            ref={inputRef}
            className="bo-input bo-dishSearch"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Buscar plato en la biblioteca..."
            aria-label="Buscar plato en la biblioteca"
            data-testid={`${tid}-search`}
          />
        </div>
        <div className="bo-dishLibraryResults" role="listbox" aria-label="Platos de la biblioteca" data-slot="dishLibrary-results" data-testid={`${tid}-results`}>
          {q.length < MIN_TERM ? (
            <div className="bo-dishesEmpty" data-slot="dishLibrary-hint" data-testid={`${tid}-hint`}>Escribe al menos {MIN_TERM} letras para buscar.</div>
          ) : loading && items.length === 0 ? (
            <LoadingSpinner centered size="sm" label="Buscando platos..." />
          ) : failed ? (
            <div className="bo-dishesEmpty" role="alert" data-slot="dishLibrary-error" data-testid={`${tid}-error`}>No se pudo buscar en la biblioteca. Inténtalo de nuevo.</div>
          ) : items.length === 0 ? (
            <div className="bo-dishesEmpty" role="status" data-slot="dishLibrary-empty" data-testid={`${tid}-empty`}>No hay platos que coincidan con «{q}».</div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={false}
                className="bo-dishLibraryItem"
                onClick={() => onPick(item)}
                data-testid={`${tid}-item-${item.id}`}
              >
                {item.foto_url || item.image_url ? (
                  <img className="bo-dishLibraryThumb" src={item.foto_url || item.image_url} alt="" loading="lazy" data-slot="dishLibrary-thumb" />
                ) : (
                  <span className="bo-dishLibraryThumb is-empty" aria-hidden="true" data-slot="dishLibrary-thumb" />
                )}
                <span className="bo-dishLibraryItemText" data-slot="dishLibrary-itemText">
                  <span className="bo-dishLibraryItemTitle" data-slot="dishLibrary-itemTitle">{item.title}</span>
                  {extraDescription(item) ? <span className="bo-dishLibraryItemDesc" data-slot="dishLibrary-itemDesc">{extraDescription(item)}</span> : null}
                </span>
                <span className="bo-dishLibraryItemAdd" data-slot="dishLibrary-itemAdd"><Plus size={14} aria-hidden="true" /> Añadir</span>
              </button>
            ))
          )}
        </div>
      </div>
      <div className="bo-modalActions" data-slot="dishLibrary-actions" data-testid={`${tid}-actions`}>
        <button type="button" className="bo-btn bo-btn--ghost" onClick={onClose} data-testid={`${tid}-cancel`}>Cerrar</button>
      </div>
    </Modal>
  );
}

