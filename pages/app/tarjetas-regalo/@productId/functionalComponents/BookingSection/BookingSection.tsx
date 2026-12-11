import React, { useMemo } from "react";
import type { ProductEditor } from "../../hooks/useProductEditor";
import { todayMadrid } from "../../../../../../lib/gift-cards/format";
import { SectionCard } from "../../../../../../ui/layout/SectionCard";
import { ToggleRow } from "../../../../../../ui/inputs/ToggleRow";
import { HolidayExceptionsPicker, type HolidayItem } from "../../../../../../ui/inputs/HolidayExceptionsPicker";

type Props = Pick<ProductEditor, "form" | "update" | "holidays">;

/** Reserva (modos de fecha) + Festivos y fechas importantes. */
export function BookingSection({ form, update, holidays }: Props) {
  const items: HolidayItem[] = useMemo(() => holidays.map((h) => ({ date: h.date.slice(0, 10), name: h.name, scope: h.scope })), [holidays]);
  const initialMonth = useMemo(() => {
    const today = todayMadrid();
    const upcoming = items.map((i) => i.date).filter((d) => d >= today).sort()[0];
    return (upcoming ?? today).slice(0, 7);
  }, [items]);
  return (
    <>
      <SectionCard id="reserva" title="Reserva" subtitle="Cómo se gestiona la fecha en el proceso de compra." testId="editor-booking">
        <div className="flex flex-col gap-2" data-slot="booking-toggles">
          <ToggleRow
            label="Permitir elegir el día de la reserva al comprar"
            description="El comprador puede escoger fecha y hora (sujeto a aforo y calendario del restaurante)."
            checked={form.allowDateSelection}
            onChange={(v) => update("allowDateSelection", v)}
            testId="toggle-allow-date"
          />
          <ToggleRow
            label="Obligar a elegir fecha"
            description="Si se activa, no se puede pagar sin fecha. Requiere la opción anterior."
            checked={form.requireDateSelection}
            disabled={!form.allowDateSelection}
            onChange={(v) => update("requireDateSelection", v)}
            testId="toggle-require-date"
          />
        </div>
      </SectionCard>
      <SectionCard
        id="festivos"
        title="Festivos y fechas importantes"
        subtitle="Festivos ES + Comunitat Valenciana + locales. Prevalece siempre el calendario de cierres y aforo del restaurante."
        testId="editor-holidays"
      >
        <ToggleRow
          label="Permitir canjear en festivos"
          description="Desactivado: la tarjeta no es válida en festivos salvo las fechas habilitadas abajo."
          checked={form.allowHolidays}
          onChange={(v) => update("allowHolidays", v)}
          testId="toggle-allow-holidays"
        >
          {!form.allowHolidays ? (
            <HolidayExceptionsPicker holidays={items} value={form.holidayExceptions} onChange={(v) => update("holidayExceptions", v)} initialMonth={initialMonth} />
          ) : null}
        </ToggleRow>
      </SectionCard>
    </>
  );
}
