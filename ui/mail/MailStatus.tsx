import React from "react";
import { CircleAlert, LoaderCircle, MailOpen } from "lucide-react";
import { Button } from "../actions/Button";

export const mailSettings = "/app/config?tab=correo";

export function MailStatus({
  error,
  retry,
  settings,
  title,
  children,
  scope = "mailbox",
}: {
  children?: React.ReactNode;
  error?: Error | null;
  retry?: () => void;
  settings?: boolean;
  title?: string;
  scope?: string;
}) {
  const Icon = error ? CircleAlert : title ? MailOpen : LoaderCircle;
  return (
    <section className="wm-status" role="status" data-testid={`mail-${scope}-status`}>
      <Icon aria-hidden size={24} className={!error && !title ? "wm-spin" : undefined} />
      <strong data-testid={`mail-${scope}-message`}>{error?.message || title || "Sincronizando el buzón…"}</strong>
      {children}
      {error && retry && (
        <Button data-testid={`mail-${scope}-retry`} onClick={retry}>
          Reintentar
        </Button>
      )}
      {settings && error && (
        <a data-testid={`mail-${scope}-setup`} href={mailSettings}>
          Configurar correo
        </a>
      )}
    </section>
  );
}
