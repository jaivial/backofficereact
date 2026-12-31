import React from "react";
import { CalendarDays, Clock, Gift, Users, UtensilsCrossed, CircleCheck } from "lucide-react";
import { cn } from "../shadcn/utils";
import { QrCodeSvg } from "./QrCodeSvg";

/* Colores de marca del voucher público (GC/Voucher): no son tokens BO, es la pieza imprimible. */
const VOUCHER_BG = "#142520";
const VOUCHER_GOLD = "#b08d57";

export type GiftVoucherPreviewProps = {
  title: string;
  people: number;
  menus: string[];
  booking?: string | null;
  expires?: string | null;
  code?: string | null;
  dedication?: string | null;
  qrImageUrl?: string | null;
  /** Contenido del QR (qrUrl): si no hay imagen en CDN se genera en cliente. */
  qrValue?: string | null;
  index?: string | null;
  usedLabel?: string | null;
  className?: string;
};

/** GC/Voucher en el backoffice (preview editor, lector y ficha). */
export function GiftVoucherPreview({ title, people, menus, booking, expires, code, dedication, qrImageUrl, qrValue, index, usedLabel, className }: GiftVoucherPreviewProps) {
  return (
    <div className={cn("relative overflow-hidden rounded-[26px] p-5 text-white", className)} style={{ background: VOUCHER_BG }} data-ui="gift-voucher-preview">
      <span className="pointer-events-none absolute -right-16 -top-16 h-[200px] w-[200px] rounded-full" style={{ background: VOUCHER_GOLD, opacity: 0.18 }} aria-hidden="true" data-slot="voucher-deco" />
      <div className="relative flex items-center justify-between text-[11px] font-medium tracking-[0.12em]" data-slot="voucher-eyebrow-row">
        <span className="inline-flex items-center gap-1.5" style={{ color: VOUCHER_GOLD }} data-slot="voucher-eyebrow">
          <Gift size={12} aria-hidden="true" /> TARJETA REGALO
        </span>
        {index ? (
          <span className="font-mono text-white/60" data-slot="voucher-index">
            {index}
          </span>
        ) : null}
      </div>
      <h3 className="relative m-0 mt-2 text-[28px] font-medium leading-tight" style={{ fontFamily: "var(--bo-font-serif)" }} data-slot="voucher-title">
        {title || "Nueva tarjeta"}
      </h3>
      <ul className="relative m-0 mt-2 flex list-none flex-col gap-1 p-0 text-[13px] text-white/85" data-slot="voucher-facts">
        <li className="flex items-center gap-2" data-slot="voucher-people">
          <Users size={13} aria-hidden="true" /> {people} {people === 1 ? "persona" : "personas"}
        </li>
        {menus.length ? (
          <li className="flex items-center gap-2" data-slot="voucher-menus">
            <UtensilsCrossed size={13} aria-hidden="true" /> {menus.join(" · ")}
          </li>
        ) : null}
        {booking ? (
          <li className="flex items-center gap-2" data-slot="voucher-booking">
            <CalendarDays size={13} aria-hidden="true" /> Reserva: {booking}
          </li>
        ) : null}
        {expires ? (
          <li className="flex items-center gap-2" data-slot="voucher-expires">
            <Clock size={13} aria-hidden="true" /> Válida hasta {expires}
          </li>
        ) : null}
      </ul>
      {code ? (
        <span className="relative mt-3 inline-block rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[13px]" data-slot="voucher-code">
          {code}
        </span>
      ) : null}
      {dedication ? (
        <p className="relative m-0 mt-3 text-sm italic text-white/75" style={{ fontFamily: "var(--bo-font-serif)" }} data-slot="voucher-dedication">
          {dedication}
        </p>
      ) : null}
      <div className="relative mt-4 flex flex-col items-center rounded-[18px] bg-white p-4" data-slot="voucher-qr-wrap">
        <div className={cn("relative grid aspect-square w-[160px] place-items-center", usedLabel && "opacity-30")} data-slot="voucher-qr">
          {qrValue ? (
            <QrCodeSvg value={qrValue} className="h-full w-full" title="Código QR de la tarjeta" />
          ) : qrImageUrl ? (
            <img src={qrImageUrl} alt="Código QR de la tarjeta" className="h-full w-full object-contain" loading="lazy" data-slot="voucher-qr-img" />
          ) : (
            <span
              className="grid h-full w-full place-items-center rounded-md border-2 border-dashed border-black/25 text-center text-[11px] text-black/50"
              data-slot="voucher-qr-placeholder"
            >
              El QR se genera al comprar
            </span>
          )}
        </div>
        {usedLabel ? (
          <span
            className="absolute left-1/2 top-[42%] inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-solid border-black bg-white px-3 py-1.5 font-mono text-sm font-semibold text-black"
            data-slot="voucher-used-stamp"
          >
            <CircleCheck size={14} aria-hidden="true" /> {usedLabel}
          </span>
        ) : null}
        <span className="mt-2 text-[11px] text-black/70" data-slot="voucher-qr-hint">
          {usedLabel ? "QR no válido" : "Muestra este QR en el restaurante"}
        </span>
      </div>
    </div>
  );
}
