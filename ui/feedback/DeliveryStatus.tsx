import React from "react";
import { Clock, FileText, Mail, MessageCircle, RotateCw, XCircle, Check, Eye } from "lucide-react";
import { cn } from "../shadcn/utils";
import { TONE_PILL, type UITone } from "../lib/toneClasses";

export type DeliveryChannelKey = "email" | "whatsapp" | "pdf";
export type DeliveryStateKey = "pending" | "sent" | "failed" | "retrying" | "read";

const TONE: Record<DeliveryStateKey, UITone> = { pending: "neutral", sent: "success", read: "info", failed: "danger", retrying: "warning" };
const LABEL: Record<DeliveryChannelKey, string> = { email: "Email", whatsapp: "WhatsApp", pdf: "PDF" };
const STATE_LABEL: Record<DeliveryStateKey, string> = { pending: "pendiente", sent: "enviado", read: "leído", failed: "fallido", retrying: "reintentando" };

function ChannelIcon({ channel }: { channel: DeliveryChannelKey }) {
  if (channel === "email") return <Mail size={12} aria-hidden="true" />;
  if (channel === "pdf") return <FileText size={12} aria-hidden="true" />;
  return <MessageCircle size={12} aria-hidden="true" />;
}

function StateIcon({ state }: { state: DeliveryStateKey }) {
  if (state === "sent") return <Check size={12} aria-hidden="true" />;
  if (state === "read") return <Eye size={12} aria-hidden="true" />;
  if (state === "failed") return <XCircle size={12} aria-hidden="true" />;
  if (state === "retrying") return <RotateCw size={12} aria-hidden="true" />;
  return <Clock size={12} aria-hidden="true" />;
}

export type DeliveryStatusProps = {
  channel: DeliveryChannelKey;
  state: DeliveryStateKey;
  className?: string;
};

/** BO/DeliveryStatus: chip canal + estado (email/WhatsApp/PDF). */
export function DeliveryStatus({ channel, state, className }: DeliveryStatusProps) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium", TONE_PILL[TONE[state]], className)}
      title={`${LABEL[channel]}: ${STATE_LABEL[state]}`}
      aria-label={`${LABEL[channel]}: ${STATE_LABEL[state]}`}
      data-ui="delivery-status"
      data-channel={channel}
      data-state={state}
    >
      <ChannelIcon channel={channel} />
      <span data-slot="delivery-status-label">{LABEL[channel]}</span>
      <StateIcon state={state} />
    </span>
  );
}
