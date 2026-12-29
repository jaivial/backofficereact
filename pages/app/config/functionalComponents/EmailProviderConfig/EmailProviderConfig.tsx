import React, { useState } from "react";
import { ArrowLeft, CheckCheck, ChevronRight, CircleCheck, Ellipsis, Eye, EyeOff, Inbox, Send } from "lucide-react";
import { Select } from "../../../../../ui/inputs/Select";
import { useEmailProviderConfig, type MailDraft } from "./hooks/useEmailProviderConfig";
import "./EmailProviderConfig.css";

const providers = [{ value: "smtp", label: "SMTP e IMAP" }, { value: "gmail", label: "Google · Gmail" }];
const security = [{ value: "ssl", label: "SSL/TLS" }, { value: "tls", label: "STARTTLS" }];

type FieldProps = {
  id: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password" | "number";
  retained?: boolean;
};

function MailField({ id, label, value, onChange, type = "text", retained }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const secret = type === "password";
  const port = type === "number";
  const Icon = visible ? Eye : EyeOff;
  return (
    <div className="mail-field" data-testid={`${id}-field`}>
      <label htmlFor={id} data-testid={`${id}-label`}>{label}</label>
      <div className="mail-control" data-testid={`${id}-control`}>
        <input id={id} className="bo-input" type={secret && visible ? "text" : type}
          value={port && !value ? "" : value} onChange={(e) => onChange(e.target.value)}
          placeholder={retained ? "••••••••••••••••" : undefined}
          autoComplete={secret ? "new-password" : "off"} autoCapitalize="none" spellCheck={false}
          min={port ? 1 : undefined} max={port ? 65535 : undefined} maxLength={secret ? 4096 : 255}
          required={!retained} data-testid={id} />
        {secret && (
          <button type="button" className="mail-icon" aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`}
            aria-pressed={visible} onClick={() => setVisible((v) => !v)} data-testid={`${id}-reveal`}>
            <Icon size={17} aria-hidden="true" data-testid={`${id}-reveal-icon`} />
          </button>
        )}
      </div>
    </div>
  );
}

function MailSelect({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<typeof Select>) {
  return (
    <div className="mail-field" data-testid={`${id}-field`}>
      <span data-testid={`${id}-label`}>{label}</span>
      <Select {...props} ariaLabel={props.ariaLabel ?? label} data-testid={id} />
    </div>
  );
}

function MailServer({ protocol, draft, update, busy }: {
  protocol: "smtp" | "imap"; draft: MailDraft; update: (patch: Partial<MailDraft>) => void; busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const smtp = protocol === "smtp";
  const id = `email-${protocol}`;
  const Icon = smtp ? Send : Inbox;
  const name = protocol.toUpperCase();
  const hostKey = `${protocol}Host` as const;
  const portKey = `${protocol}Port` as const;
  const host = draft[hostKey];
  const port = draft[portKey];
  const encryption = smtp ? draft.smtpEncryption : "ssl";
  return (
    <section className="mail-server" data-expanded={expanded} data-testid={`${id}-section`}>
      <h3 data-testid={`${id}-title`}>
        <Icon size={17} aria-hidden="true" data-testid={`${id}-icon`} />
        {smtp ? "Envío" : "Recepción"} · {name}
        <button className="mail-server-toggle" type="button" onClick={() => setExpanded(!expanded)}
          aria-label={`Editar servidor ${name}`} aria-expanded={expanded} aria-controls={`${id}-settings`} data-testid={`${id}-toggle`}>
          {port || "—"} · {encryption === "tls" ? "STARTTLS" : "SSL/TLS"}
          <ChevronRight size={16} aria-hidden="true" data-testid={`${id}-arrow`} />
        </button>
      </h3>
      <p className="mail-server-summary" data-testid={`${id}-summary`}>{host || "Sin configurar"}</p>
      <div className="mail-grid mail-server-grid" id={`${id}-settings`} data-testid={`${id}-settings`}>
        <MailField id={`${id}-host`} label={`Servidor ${name}`} value={host}
          onChange={(v) => update({ [hostKey]: v })} />
        <MailField id={`${id}-port`} label="Puerto" value={port} type="number"
          onChange={(v) => update({ [portKey]: Number(v) })} />
        <MailSelect id={`${id}-encryption`} label="Seguridad" ariaLabel={`Seguridad ${name}`}
          options={smtp ? security : security.slice(0, 1)} value={encryption} disabled={!smtp || busy}
          onChange={(v) => update({ smtpEncryption: v === "ssl" ? "ssl" : "tls" })} />
      </div>
    </section>
  );
}

export default function EmailProviderConfig({ restaurantId, onBack }: { restaurantId: number; onBack: () => void }) {
  const { draft, saved, update, operation, verified, submit, cancel, retry, error } = useEmailProviderConfig(restaurantId);
  if (!draft || !saved) return (
    <div className="mail-account" role="status" data-testid="email-config-loading">
      {error || "Cargando la cuenta de correo…"}
      {error && <button type="button" className="bo-btn" onClick={retry} data-testid="email-config-retry">Reintentar</button>}
    </div>
  );

  const busy = operation !== null;
  const gmail = draft.provider === "gmail";
  const sameImap = draft.imapHost.trim().toLowerCase() === saved.imapHost && draft.imapPort === saved.imapPort;
  const retainSmtp = saved.hasSmtpPassword && draft.smtpHost.trim().toLowerCase() === saved.smtpHost &&
    draft.smtpPort === saved.smtpPort && draft.smtpEncryption === saved.smtpEncryption && draft.smtpUsername.trim() === saved.smtpUsername &&
    (!draft.imapUseSmtp || (saved.imapUseSmtp && sameImap));
  const retainImap = saved.hasImapPassword && sameImap && draft.imapUsername.trim() === saved.imapUsername;
  const retainGoogle = saved.hasGmailAppPassword && draft.gmailFromEmail.trim() === saved.gmailFromEmail;
  const checkpoint = operation ?? (error ? "error" : verified ? "mail_connection_verified" : "loaded");

  return (
    <form className="mail-account" noValidate onSubmit={(event) => { event.preventDefault(); void submit("save"); }}
      data-testid="email-account" data-coordination-id="webmail_provider_v1" data-checkpoint={checkpoint} aria-busy={busy}>
      <header className="mail-heading" data-testid="email-heading">
        <button type="button" className="mail-icon mail-back" disabled={busy} onClick={onBack} aria-label="Volver a configuración" data-testid="email-back">
          <ArrowLeft size={18} aria-hidden="true" data-testid="email-back-icon" />
        </button>
        <h2 data-testid="email-title">Cuenta de correo</h2>
        {verified && <span className="mail-connected" data-testid="email-status">
          <CircleCheck size={17} aria-hidden="true" data-testid="email-status-icon" /> Conectada
        </span>}
        <details className="mail-more" data-testid="email-more">
          <summary className="mail-icon" aria-label="Más opciones" data-testid="email-more-toggle">
            <Ellipsis size={18} aria-hidden="true" data-testid="email-more-icon" />
          </summary>
          <button type="button" disabled={busy} onClick={(event) => { cancel(); event.currentTarget.closest("details")?.removeAttribute("open"); }}
            data-testid="email-cancel-mobile">Cancelar cambios</button>
        </details>
      </header>
      <fieldset disabled={busy} data-testid="email-fields">
        <div className="mail-grid" data-testid="email-account-fields">
          <MailSelect id="email-provider-select" label="Proveedor" options={providers} disabled={busy} value={draft.provider}
            onChange={(v) => update({ provider: v === "gmail" ? "gmail" : "smtp" })} />
          {gmail ? (
            <MailField id="email-gmail-from" label="Cuenta de Google" type="email" value={draft.gmailFromEmail}
              onChange={(gmailFromEmail) => update({ gmailFromEmail })} />
          ) : (
            <>
              <MailField id="email-smtp-from" label="Dirección de correo" type="email" value={draft.smtpFromEmail}
                onChange={(smtpFromEmail) => update({ smtpFromEmail })} />
              <MailField id="email-smtp-username" label="Usuario SMTP" value={draft.smtpUsername}
                onChange={(smtpUsername) => update({ smtpUsername })} />
              <MailField id="email-smtp-password" label="Contraseña" type="password" value={draft.smtpPassword}
                retained={retainSmtp} onChange={(smtpPassword) => update({ smtpPassword })} />
            </>
          )}
        </div>
        {gmail ? (
          <section className="mail-google" data-testid="email-gmail-settings">
            <h3 data-testid="email-gmail-guide-title">Cómo conectar Gmail</h3>
            <p data-testid="email-gmail-guide">Activa la verificación en dos pasos en tu cuenta de Google. Crea una{" "}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" data-testid="email-gmail-link">contraseña de aplicación</a>{" "}
              de 16 caracteres y úsala aquí en lugar de tu contraseña habitual.</p>
            <div className="mail-grid" data-testid="email-google-secret-row">
              <MailField id="email-gmail-app-password" label="Contraseña de aplicación" type="password" retained={retainGoogle}
                value={draft.gmailAppPassword} onChange={(gmailAppPassword) => update({ gmailAppPassword })} />
            </div>
          </section>
        ) : (
          <div className="mail-servers" data-testid="email-servers">
            <MailServer protocol="smtp" draft={draft} update={update} busy={busy} />
            <MailServer protocol="imap" draft={draft} update={update} busy={busy} />
            <label className="mail-shared" data-testid="email-shared-label">
              <input type="checkbox" checked={draft.imapUseSmtp} data-testid="email-shared-credentials"
                onChange={(e) => update({ imapUseSmtp: e.target.checked, imapPassword: "" })} />
              Usar el mismo usuario y contraseña para recibir correo
            </label>
            {!draft.imapUseSmtp && (
              <div className="mail-grid" data-testid="email-imap-credentials">
                <MailField id="email-imap-username" label="Usuario IMAP" value={draft.imapUsername}
                  onChange={(imapUsername) => update({ imapUsername })} />
                <MailField id="email-imap-password" type="password" label="Contraseña IMAP" retained={retainImap}
                  value={draft.imapPassword} onChange={(imapPassword) => update({ imapPassword })} />
              </div>
            )}
          </div>
        )}
      </fieldset>
      <div role="status" aria-live="polite" className="mail-feedback" data-error={!!error} data-testid="email-connection-feedback">
        {error || (verified && <><CheckCheck size={17} aria-hidden="true" data-testid="email-verified-icon" />Conexión verificada: envío y recepción disponibles.</>)}
      </div>
      <footer className="mail-actions" data-testid="email-actions">
        <button type="button" disabled={busy} onClick={() => void submit("check")} data-testid="email-check-button">
          {operation === "check" ? "Probando…" : "Probar conexión"}
        </button>
        <button type="button" className="mail-cancel" disabled={busy} onClick={cancel} data-testid="email-cancel-button">Cancelar</button>
        <button type="submit" disabled={busy} data-testid="email-save-button">{operation === "save" ? "Guardando…" : "Guardar cambios"}</button>
      </footer>
    </form>
  );
}
