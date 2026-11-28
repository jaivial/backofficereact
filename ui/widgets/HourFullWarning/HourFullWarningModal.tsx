import React from "react";
import { AlertTriangle, Clock3 } from "lucide-react";

import { Modal } from "../../overlays/Modal";
import type { HourFullCheck } from "./hourFullWarning";

// Coordination id: hour_full_warning_v1

export function HourFullWarningModal({
  check,
  onPick,
  onContinue,
  onCancel,
}: {
  check: HourFullCheck | null;
  onPick: (hour: string) => void;
  onContinue: () => void;
  onCancel: () => void;
}) {
  const open = Boolean(check);
  const allFull = Boolean(check && check.suggestions.length === 0);
  return (
    <Modal open={open} title="Aviso de hora completa" onClose={onCancel} size="sm" hideClose className="bo-hourFullModal" testId="hour-full-modal">
      <div className="bo-modalHead" data-slot="hourFull-head" data-testid="hour-full-modal-head">
        <div className="bo-modalTitle bo-hourFullTitle" data-slot="hourFull-title" data-testid="hour-full-modal-title">
          <AlertTriangle size={18} aria-hidden="true" data-testid="hour-full-modal-title-icon" /> Aviso de hora completa
        </div>
      </div>
      {check ? (
        <div className="bo-modalBody bo-hourFullBody" data-slot="hourFull-body" data-testid="hour-full-modal-body">
          {allFull ? (
            <p className="bo-hourFullText" data-slot="hourFull-allFull" data-testid="hour-full-modal-all-full">
              Todas las horas están con aforo máximo, le recomendamos abrir más plazas o añadir franjas horarias.
            </p>
          ) : (
            <>
              <p className="bo-hourFullText" data-slot="hourFull-text" data-testid="hour-full-modal-text">
                El rango de hora seleccionado en torno a las <strong data-slot="hourFull-hour">{check.nearestHour}</strong> ya está completo con un{" "}
                <strong data-slot="hourFull-pct">{check.percentage}%</strong> de aforo. Le recomendamos que seleccione otras franjas horarias disponibles:
              </p>
              <div className="bo-hourFullSuggestions" role="group" aria-label="Horas disponibles" data-slot="hourFull-suggestions" data-testid="hour-full-modal-suggestions">
                {check.suggestions.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    className="bo-btn bo-btn--sm bo-hourFullSuggestion"
                    onClick={() => onPick(hour)}
                    data-testid={`hour-full-modal-suggestion-${hour.replace(':', '')}`}
                  >
                    <Clock3 size={14} aria-hidden="true" /> {hour}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}
      <div className="bo-modalActions bo-hourFullActions" data-slot="hourFull-actions" data-testid="hour-full-modal-actions">
        <button type="button" className="bo-btn bo-btn--ghost" onClick={onCancel} data-testid="hour-full-modal-cancel">
          Cancelar
        </button>
        <button type="button" className="bo-btn bo-btn--primary" onClick={onContinue} data-testid="hour-full-modal-continue">
          {allFull ? "Continuar con mi selección" : "Continuar igualmente con mi selección"}
        </button>
      </div>
    </Modal>
  );
}

