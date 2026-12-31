import React, { useCallback, useRef, useState } from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { cn } from "../shadcn/utils";
import { FIELD } from "../lib/toneClasses";

export type ImageUploadBunnyProps = {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  /** Sube el fichero a BunnyCDN y devuelve la URL pública. Sin él, solo se edita la URL. */
  onUpload?: (file: File) => Promise<string>;
  aspect?: string;
  className?: string;
  testId?: string;
};

/** BO/ImageUploadBunny: preview 1200×630 + reemplazar/eliminar + URL CDN. */
export function ImageUploadBunny({ label = "Imagen OG / portada (1200×630)", value, onChange, onUpload, aspect = "1200 / 630", className, testId }: ImageUploadBunnyProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = useCallback(() => inputRef.current?.click(), []);
  const clear = useCallback(() => onChange(""), [onChange]);
  const onFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !onUpload) return;
      setBusy(true);
      setError(null);
      try {
        onChange(await onUpload(file));
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo subir la imagen");
      } finally {
        setBusy(false);
      }
    },
    [onChange, onUpload],
  );
  const onUrl = useCallback((e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value), [onChange]);

  return (
    <div className={cn("flex flex-col gap-1.5", className)} data-ui="image-upload-bunny" data-testid={testId}>
      <span className="text-xs text-bo-muted" data-slot="iub-label">
        {label}
      </span>
      <div
        className="relative w-full overflow-hidden rounded-[14px] border border-solid border-bo-border bg-gradient-to-br from-bo-surface-2 to-bo-surface-3"
        style={{ aspectRatio: aspect }}
        data-slot="iub-frame"
      >
        {value ? (
          <img src={value} alt="" className="h-full w-full object-cover" loading="lazy" data-slot="iub-img" />
        ) : (
          <button
            type="button"
            onClick={pick}
            disabled={!onUpload}
            className="grid h-full w-full cursor-pointer place-items-center border-0 bg-transparent text-bo-muted disabled:cursor-default"
            data-slot="iub-empty"
          >
            <span className="flex flex-col items-center gap-1 text-xs" data-slot="iub-empty-inner">
              <ImagePlus size={22} strokeWidth={1.8} aria-hidden="true" />
              {onUpload ? "Subir imagen" : "Pega la URL de la imagen"}
            </span>
          </button>
        )}
        {busy ? (
          <div className="absolute inset-0 grid place-items-center bg-black/40" data-slot="iub-busy">
            <Loader2 className="animate-spin text-white" size={22} aria-hidden="true" />
          </div>
        ) : null}
        {value ? (
          <div className="absolute bottom-2 right-2 flex gap-1.5" data-slot="iub-actions">
            {onUpload ? (
              <button type="button" onClick={pick} aria-label="Reemplazar imagen" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-black/60 text-white" data-slot="iub-replace">
                <RefreshCw size={14} aria-hidden="true" />
              </button>
            ) : null}
            <button type="button" onClick={clear} aria-label="Eliminar imagen" className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border-0 bg-black/60 text-white" data-slot="iub-delete">
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={onFile} data-slot="iub-file" />
      <input type="url" value={value} onChange={onUrl} placeholder="https://…b-cdn.net/…" className={cn(FIELD, "h-8 font-mono text-[11px]")} aria-label="URL de la imagen" data-slot="iub-url" />
      {error ? (
        <span role="alert" className="text-xs text-bo-danger" data-slot="iub-error">
          {error}
        </span>
      ) : null}
    </div>
  );
}
