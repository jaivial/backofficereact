import { useCallback, useEffect, useMemo, useState } from "react";
import type { GiftCardsApi } from "../../../../../api/modules/giftCards";
import type { Holiday, SelectableMenu } from "../../../../../api/gift-cards-types";
import { slugify, todayMadrid } from "../../../../../lib/gift-cards/format";
import { emptyForm, formFromProduct, formToInput, validateForm, type FormErrors, type ProductForm } from "../lib/productForm";

export function useProductEditor(api: GiftCardsApi, productId: number | null, basePath: string) {
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [menus, setMenus] = useState<SelectableMenu[]>([]);
  const [menusLoaded, setMenusLoaded] = useState(true);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const year = Number(todayMadrid().slice(0, 4));
      const [prod, menuRes, h1, h2] = await Promise.all([
        productId ? api.products.get(productId) : Promise.resolve(null),
        api.menus.list(),
        api.holidays.list(year),
        api.holidays.list(year + 1),
      ]);
      if (cancelled) return;
      if (prod && !prod.success) setError(prod.message);
      if (prod && prod.success) setForm(formFromProduct(prod.product));
      const own = prod && prod.success ? prod.product.menus ?? [] : [];
      const list = menuRes.success ? menuRes.menus ?? [] : [];
      setMenusLoaded(list.length > 0);
      setMenus(Array.from(new Map([...own, ...list].map((m) => [m.id, m] as const)).values()));
      const all = [...(h1.success ? h1.holidays ?? [] : []), ...(h2.success ? h2.holidays ?? [] : [])];
      setHolidays(Array.from(new Map(all.map((h) => [`${h.date}-${h.scope}`, h] as const)).values()));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [api, productId]);

  const update = useCallback(<K extends keyof ProductForm>(key: K, value: ProductForm[K]) => {
    setDirty(true);
    setNotice(null);
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "name" && !f.slugTouched) next.slug = slugify(String(value));
      if (key === "slug") next.slugTouched = true;
      if (key === "allowDateSelection" && !value) next.requireDateSelection = false;
      return next;
    });
  }, []);

  const errors: FormErrors = useMemo(() => validateForm(form), [form]);
  const hasErrors = useMemo(() => Object.keys(errors).length > 0, [errors]);

  const save = useCallback(async () => {
    setShowErrors(true);
    if (hasErrors) {
      setError("Revisa los campos marcados.");
      return;
    }
    setSaving(true);
    setError(null);
    const input = formToInput(form);
    const res = productId ? await api.products.update(productId, input) : await api.products.create(input);
    setSaving(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setDirty(false);
    setNotice("Cambios guardados.");
    if (!productId && res.product?.id) window.location.assign(`${basePath}/tarjetas-regalo/${res.product.id}`);
    else if (res.product) setForm(formFromProduct(res.product));
  }, [api, basePath, form, hasErrors, productId]);

  const archive = useCallback(async () => {
    if (!productId) return;
    if (!window.confirm("¿Archivar esta tarjeta? Dejará de venderse; las tarjetas ya vendidas siguen siendo válidas.")) return;
    setSaving(true);
    const res = await api.products.remove(productId);
    setSaving(false);
    if (!res.success) setError(res.message);
    else window.location.assign(`${basePath}/tarjetas-regalo`);
  }, [api, basePath, productId]);

  const uploadProductImage = useCallback(
    async (file: File) => {
      const res = await api.upload(file, "product");
      if (!res.success) throw new Error(res.message);
      return res.url;
    },
    [api],
  );
  const uploadOgImage = useCallback(
    async (file: File) => {
      const res = await api.upload(file, "og");
      if (!res.success) throw new Error(res.message);
      return res.url;
    },
    [api],
  );

  return { form, update, uploadProductImage, uploadOgImage, menus, menusLoaded, holidays, loading, saving, dirty, error, notice, errors: showErrors ? errors : {}, save, archive };
}

export type ProductEditor = ReturnType<typeof useProductEditor>;
